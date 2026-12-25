import { Injectable } from '@angular/core';
import { NormalizedInput } from '../models';
import { normalizeText } from './normalizer';

@Injectable({ providedIn: 'root' })
export class NormalizerService {
  normalize(raw: string): NormalizedInput {
    return normalizeText(raw);
  }
}
