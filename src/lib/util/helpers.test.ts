import { describe, expect, it } from 'vitest';
import { formatJSON } from './serde';

describe('formatJSON', () => {
  it('formats JSON with 2-space indentation', () => {
    expect(formatJSON({ theme: 'dark' })).toBe('{\n  "theme": "dark"\n}');
  });
});
