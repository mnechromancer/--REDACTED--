import { describe, expect, it } from 'vitest';
import { SOURCES } from '../credits.ts';

describe('credits', () => {
  it('gives every source a title, an author and its own page on the SCP Wiki', () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    for (const s of SOURCES) {
      expect(s.title.trim()).not.toBe('');
      expect(s.author.trim()).not.toBe('');
      expect(s.url).toMatch(/^https:\/\/scp-wiki\.wikidot\.com\/[a-z0-9-]+$/);
    }
  });
});
