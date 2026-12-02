import { describe, expect, it } from 'vitest';
import { formatRelative } from './datetime';

describe('formatRelative', () => {
  const now = new Date('2026-12-02T12:00:00Z');
  it.each([
    ['2026-12-02T11:59:40Z', 'たった今'],
    ['2026-12-02T11:55:00Z', '5分前'],
    ['2026-12-02T09:00:00Z', '3時間前'],
    ['2026-11-29T12:00:00Z', '3日前'],
  ])('%s → %s', (iso, expected) => {
    expect(formatRelative(iso, now)).toBe(expected);
  });

  it('30 日を超えたら日付', () => {
    expect(formatRelative('2026-09-01T00:00:00Z', now)).toMatch(/9\/1/);
  });

  it('不正な日時は空', () => {
    expect(formatRelative('x', now)).toBe('');
  });
});
