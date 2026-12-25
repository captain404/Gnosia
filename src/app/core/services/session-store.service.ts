import { Injectable, computed, inject, signal } from '@angular/core';
import { db } from '../db/app-database';
import { pruneExpiredData } from '../db/database-lifecycle';
import {
  LookupRequest, LookupResult, SavedEntry, SessionMeta, SessionTurn, StoredLookup,
} from '../models';
import { SessionVectorStore } from '../providers/vector-store/session-vector-store';

export interface SessionSummary {
  session: SessionMeta;
  latestText?: string;
  count: number;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function titleFor(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Untitled lookup';
  return clean.length > 52 ? `${clean.slice(0, 49)}...` : clean;
}

@Injectable({ providedIn: 'root' })
export class SessionStoreService {
  private readonly vectors = inject(SessionVectorStore);
  private readonly sessionIdSignal = signal<string | null>(null);
  private readonly summariesSignal = signal<SessionSummary[]>([]);
  private readonly recentTurnsSignal = signal<SessionTurn[]>([]);
  private readonly currentLookupsSignal = signal<StoredLookup[]>([]);
  private readonly savedSignal = signal<SavedEntry[]>([]);

  readonly sessionId = this.sessionIdSignal.asReadonly();
  readonly summaries = this.summariesSignal.asReadonly();
  readonly recentTurns = this.recentTurnsSignal.asReadonly();
  readonly currentLookups = this.currentLookupsSignal.asReadonly();
  readonly savedEntries = this.savedSignal.asReadonly();
  readonly hasHistory = computed(() => this.summariesSignal().length > 0);

  async init(): Promise<void> {
    await pruneExpiredData();
    await this.refresh();
    const last = this.summariesSignal()[0];
    if (!this.sessionIdSignal() && last) {
      await this.selectSession(last.session.id);
    }
    await this.refreshSaved();
  }

  async ensureSession(firstText: string): Promise<string> {
    const existing = this.sessionIdSignal();
    const now = Date.now();
    if (existing) {
      const session = await db.sessions.get(existing);
      if (session) {
        const count = await db.lookups.where('sessionId').equals(existing).count();
        if (count === 0) {
          await db.sessions.put({ ...session, title: titleFor(firstText), updatedAt: now });
        } else {
          await db.sessions.put({ ...session, updatedAt: now });
        }
        await this.refresh();
        return existing;
      }
    }
    const session: SessionMeta = {
      id: newId(),
      title: titleFor(firstText),
      createdAt: now,
      updatedAt: now,
    };
    await db.sessions.put(session);
    this.sessionIdSignal.set(session.id);
    this.recentTurnsSignal.set([]);
    this.currentLookupsSignal.set([]);
    await this.refresh();
    return session.id;
  }

  async startNewSession(): Promise<void> {
    this.sessionIdSignal.set(null);
    this.recentTurnsSignal.set([]);
    this.currentLookupsSignal.set([]);
  }

  async selectSession(id: string): Promise<void> {
    this.sessionIdSignal.set(id);
    const lookups = await db.lookups.where('sessionId').equals(id).sortBy('createdAt');
    this.currentLookupsSignal.set(lookups.reverse());
    this.recentTurnsSignal.set(this.toTurns(lookups.slice(-6)));
  }

  async record(request: LookupRequest, result: LookupResult): Promise<StoredLookup> {
    const stored: StoredLookup = {
      id: result.id,
      sessionId: request.sessionId,
      text: result.normalized.text,
      label: result.classification.label,
      result,
      createdAt: Date.now(),
      saved: false,
    };
    await db.lookups.put(stored);
    const session = await db.sessions.get(request.sessionId);
    if (session) {
      await db.sessions.put({ ...session, updatedAt: Date.now() });
    }
    await this.refresh();
    await this.refreshCurrent(request.sessionId);
    const summary = result.contextResult?.summary
      ?? result.entries[0]?.senses[0]?.gloss
      ?? result.normalized.text;
    void this.vectors.index({
      id: `vec-${result.id}`,
      sessionId: request.sessionId,
      lookupId: result.id,
      text: result.normalized.text,
      summary,
      createdAt: Date.now(),
    });
    return stored;
  }

  async getRecentTurnsFor(sessionId: string, limit = 6): Promise<SessionTurn[]> {
    const lookups = await db.lookups.where('sessionId').equals(sessionId).sortBy('createdAt');
    return this.toTurns(lookups.slice(-limit));
  }

  async retrieveRelated(sessionId: string, query: string, excludeLookupId: string, signal?: AbortSignal) {
    return this.vectors.retrieve(sessionId, query, excludeLookupId, signal);
  }

  async toggleSaved(result: LookupResult): Promise<boolean> {
    const existing = await db.savedEntries.get(result.id);
    if (existing) {
      await this.removeSaved(result.id);
      return false;
    }
    const lookup = await db.lookups.get(result.id);
    if (lookup) {
      await db.lookups.put({ ...lookup, saved: true });
    } else {
      await db.lookups.put({
        id: result.id,
        sessionId: result.sessionId,
        text: result.normalized.text,
        label: result.classification.label,
        result,
        createdAt: Date.now(),
        saved: true,
      });
    }
    await db.savedEntries.put({ id: result.id, savedAt: Date.now(), result });
    await this.refreshSaved();
    return true;
  }

  async removeSaved(id: string): Promise<void> {
    await db.savedEntries.delete(id);
    const lookup = await db.lookups.get(id);
    if (lookup) await db.lookups.put({ ...lookup, saved: false });
    await this.refreshSaved();
    await this.refresh();
  }

  async isSaved(id: string): Promise<boolean> {
    return (await db.savedEntries.get(id)) !== undefined;
  }

  async refreshSaved(): Promise<void> {
    const entries = await db.savedEntries.orderBy('savedAt').reverse().toArray();
    this.savedSignal.set(entries);
  }

  async refresh(): Promise<void> {
    const sessions = await db.sessions.orderBy('updatedAt').reverse().limit(40).toArray();
    const summaries: SessionSummary[] = [];
    for (const session of sessions) {
      const lookups = await db.lookups.where('sessionId').equals(session.id).sortBy('createdAt');
      if (lookups.length === 0) continue;
      summaries.push({
        session,
        latestText: lookups[lookups.length - 1]?.text,
        count: lookups.length,
      });
    }
    this.summariesSignal.set(summaries);
  }

  async clearCurrentSession(): Promise<void> {
    const id = this.sessionIdSignal();
    if (!id) return;
    await db.lookups.where('sessionId').equals(id).delete();
    await this.vectors.deleteForSession(id);
    await db.sessions.delete(id);
    this.sessionIdSignal.set(null);
    this.recentTurnsSignal.set([]);
    this.currentLookupsSignal.set([]);
    await this.refresh();
  }

  async deleteSession(id: string): Promise<void> {
    await db.lookups.where('sessionId').equals(id).delete();
    await this.vectors.deleteForSession(id);
    await db.sessions.delete(id);
    if (this.sessionIdSignal() === id) {
      this.sessionIdSignal.set(null);
      this.recentTurnsSignal.set([]);
      this.currentLookupsSignal.set([]);
    }
    await this.refresh();
  }

  async clearAllHistory(): Promise<void> {
    await db.lookups.clear();
    await db.vectors.clear();
    await db.sessions.clear();
    this.sessionIdSignal.set(null);
    this.recentTurnsSignal.set([]);
    this.currentLookupsSignal.set([]);
    this.summariesSignal.set([]);
  }

  private async refreshCurrent(sessionId: string): Promise<void> {
    const lookups = await db.lookups.where('sessionId').equals(sessionId).sortBy('createdAt');
    this.currentLookupsSignal.set(lookups.reverse());
    this.recentTurnsSignal.set(this.toTurns(lookups.slice(-6)));
  }

  private toTurns(lookups: StoredLookup[]): SessionTurn[] {
    const turns: SessionTurn[] = [];
    for (const lookup of lookups) {
      turns.push({
        id: `turn-user-${lookup.id}`,
        role: 'user',
        text: lookup.text,
        createdAt: lookup.createdAt,
      });
      const answer = lookup.result.contextResult?.summary
        ?? lookup.result.entries[0]?.senses[0]?.gloss
        ?? 'Lookup completed.';
      turns.push({
        id: `turn-assistant-${lookup.id}`,
        role: 'assistant',
        text: answer,
        createdAt: lookup.createdAt + 1,
      });
    }
    return turns.slice(-12);
  }
}
