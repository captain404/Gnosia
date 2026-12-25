import { Classification } from '../../models';
import { ClassificationRequest, SensePickRequest, SensePickResult } from './classifier.interface';

export interface ClassificationProviderAdapter {
  readonly name: string;
  classify(request: ClassificationRequest): Promise<Classification>;
  pickSense?(request: SensePickRequest): Promise<SensePickResult>;
}
