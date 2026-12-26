import { JOURNEY_STEPS } from './data/journey';

export const projectConfig = {
  language: 'en',
  direction: 'ltr',
  stepCount: JOURNEY_STEPS.length,
} as const;
