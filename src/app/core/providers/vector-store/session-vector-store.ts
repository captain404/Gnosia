import { Injectable, inject } from '@angular/core';
import { db } from '../../db/app-database';
import { MemoryVector } from '../../models';
import { APP_CONFIG } from '../../config/app-config';
import { TransformersEmbeddingProvider } from '../embeddings/transformers-embedding.provider';
import { SettingsService } from '../../services/settings.service';
import { cosineSimilarity, lexicalOverlap } from '../embeddings/similarity';

@Injectable({ providedIn: 'root' })
export class SessionVectorStore {
  private readonly embeddings = inject(TransformersEmbeddingProvider);
  private readonly settings = inject(SettingsService);

  async index(record: Omit<MemoryVector, 'embedding' | 'embeddingModel'>): Promise<void> {
    let embedding: number[] = [];
    let embeddingModel = 'lexical-fallback';
    if (this.settings.settings().embeddingsEnabled) {
      try {
        const [vector] = await this.embeddings.embed([record.text]);
        if (vector) {
          embedding = Array.from(vector);
          embeddingModel = APP_CONFIG.embedding.model;
        }
      } catch {
        // Store the text-only vector so lexical retrieval still works.
      }
    }
    try {
      await db.vectors.put({ ...record, embedding, embeddingModel });
    } catch {
      // History still works even if the vector store cannot be written.
    }
  }

  async retrieve(
    sessionId: string,
    query: string,
    excludeLookupId: string,
    signal?: AbortSignal,
  ): Promise<Array<{ lookupId: string; text: string; summary: string; score: number; createdAt: number }>> {
    const vectors = await db.vectors.where('sessionId').equals(sessionId).toArray();
    const queryNormalized = query.trim().toLowerCase();
    const candidates = vectors.filter((vector) =>
      vector.lookupId !== excludeLookupId && vector.text.trim().toLowerCase() !== queryNormalized,
    );
    if (candidates.length === 0) return [];

    let queryEmbedding: Float32Array | null = null;
    if (this.settings.settings().embeddingsEnabled) {
      try {
        [queryEmbedding] = await this.embeddings.embed([query], signal);
      } catch {
        queryEmbedding = null;
      }
    }

    return candidates
      .map((vector) => {
        const score = queryEmbedding && vector.embedding.length > 0
          ? cosineSimilarity(queryEmbedding, vector.embedding)
          : lexicalOverlap(query, `${vector.text} ${vector.summary}`);
        return {
          lookupId: vector.lookupId,
          text: vector.text,
          summary: vector.summary,
          score,
          createdAt: vector.createdAt,
        };
      })
      .filter((candidate) => candidate.score >= APP_CONFIG.thresholds.retrievalRelevance)
      .sort((a, b) => b.score - a.score)
      .slice(0, APP_CONFIG.tokenBudget.retrievedLookups);
  }

  async deleteForSession(sessionId: string): Promise<void> {
    await db.vectors.where('sessionId').equals(sessionId).delete();
  }

  async deleteForLookup(lookupId: string): Promise<void> {
    await db.vectors.where('lookupId').equals(lookupId).delete();
  }
}
