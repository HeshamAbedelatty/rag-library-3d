import { describe, expect, it } from 'vitest';
import { projectConfig } from '../src/projectConfig';
import { JOURNEY_STEPS } from '../src/data/journey';

describe('project foundation', () => {
  it('uses English LTR and the two-chapter, eight-step walkthrough', () => {
    expect(projectConfig.language).toBe('en');
    expect(projectConfig.direction).toBe('ltr');
    expect(projectConfig.stepCount).toBe(JOURNEY_STEPS.length);
    expect(projectConfig.stepCount).toBe(8);
  });
});
