import { describe, it, expect } from 'vitest';
import { CAREER_FIELDS } from '../lib/careers';

describe('careers', () => {
  it('has 8 fields', () => {
    expect(CAREER_FIELDS.length).toBe(8);
  });
});