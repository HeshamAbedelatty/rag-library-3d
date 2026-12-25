import { describe, expect, it } from 'vitest';
import { projectConfig } from '../src/projectConfig';

describe('project foundation', () => {
  it('uses English LTR and the six-stage walkthrough', () => {
    expect(projectConfig.language).toBe('en');
    expect(projectConfig.direction).toBe('ltr');
    expect(projectConfig.stageCount).toBe(6);
  });
});
