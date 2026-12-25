import { Injectable } from '@angular/core';
import { APP_CONFIG } from '../../config/app-config';
import { db } from '../../db/app-database';
import { LookupResult } from '../../models';

export interface CacheKeyParts {
  normalizedText: string;
  label: string;
  chosenSenseId?: string;
  provider: string;
  model: string;
  contextIds: string[];
  promptVersion: string;
}

export async function buildCacheKey(parts: CacheKeyParts): Promise<string> {
  const raw = [
    parts.normalizedText,
    parts.label,
    parts.chosenSenseId ?? '',
    parts.provider,
    parts.model,
    [...parts.contextIds].sort().join(','),
    parts.promptVersion,
  ].join('|');
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0;
  for (let index = 0; index < raw.length; index += 1) {
    hash = (hash * 31 + raw.charCodeAt(index)) | 0;
  }
  return `fallback-${Math.abs(hash).toString(36)}`;
}

@Injectable({ providedIn: 'root' })
export class LookupCacheService {
  async get(key: string): Promise<LookupResult | null> {
    const entry = await db.lookupCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      await db.lookupCache.delete(key);
      return null;
    }
    return { ...entry.result, usedCache: true };
  }

  async put(key: string, result: LookupResult): Promise<void> {
    const now = Date.now();
    await db.lookupCache.put({
      key,
      result: { ...result, usedCache: false },
      createdAt: now,
      expiresAt: now + APP_CONFIG.cacheTtlMs,
    });
  }

  async clear(): Promise<void> {
    await db.lookupCache.clear();
  }

  async prune(): Promise<number> {
    return db.lookupCache.where('expiresAt').below(Date.now()).delete();
  }
}
