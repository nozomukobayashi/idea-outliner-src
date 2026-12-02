import { describe, expect, it } from 'vitest';
import { computeBlame, lineContent, type Revision } from './blame';

const rev = (editor: string, at: string, ...lines: string[]): Revision => ({ editor, at, body: `${lines.join('\n')}\n` });
const who = (b: ReturnType<typeof computeBlame>, id: string) => {
  const a = b.byId.get(id);
  return a ? `${a.editor}@${a.at}${a.approximate ? '~' : ''}` : undefined;
};

describe('computeBlame', () => {
  it('中身が変わった版の保存者を最終編集者にする', () => {
    const b = computeBlame(
      [
        rev('alice', 't1', '- a <!-- id:a -->', '- b <!-- id:b -->'),
        rev('bob', 't2', '- a2 <!-- id:a -->', '- b <!-- id:b -->'),
        rev('carol', 't3', '- a2 <!-- id:a -->', '- b <!-- id:b -->', '- c <!-- id:c -->'),
      ],
      false,
    );
    expect(who(b, 'a')).toBe('bob@t2');
    expect(who(b, 'b')).toBe('alice@t1');
    expect(who(b, 'c')).toBe('carol@t3');
  });

  it('並べ替えやインデントだけでは編集とみなさない', () => {
    const b = computeBlame(
      [rev('alice', 't1', '- a <!-- id:a -->', '- b <!-- id:b -->'), rev('bob', 't2', '- b <!-- id:b -->', '  - a <!-- id:a -->')],
      false,
    );
    expect(who(b, 'a')).toBe('alice@t1');
  });

  it('チェックの切り替えは編集とみなす', () => {
    const b = computeBlame([rev('alice', 't1', '- [ ] a <!-- id:a -->'), rev('bob', 't2', '- [x] a <!-- id:a -->')], false);
    expect(who(b, 'a')).toBe('bob@t2');
  });

  it('ID を書き込んだだけの版は、前の版の書き手を引き継ぐ（アプリでの初回保存）', () => {
    const b = computeBlame(
      [rev('alice', 't1', '- 手書き', '- もう一行'), rev('bob', 't2', '- 手書き <!-- id:x -->', '- もう一行 <!-- id:y -->', '- 追加 <!-- id:z -->')],
      false,
    );
    expect(who(b, 'x')).toBe('alice@t1');
    expect(who(b, 'y')).toBe('alice@t1');
    expect(who(b, 'z')).toBe('bob@t2');
  });

  it('ID のない行は中身で追いかける（GitHub での手編集）', () => {
    const b = computeBlame([rev('alice', 't1', '- x', '- y'), rev('bob', 't2', '- x', '- y2')], false);
    expect(b.byContent.get(lineContent({ text: 'x', checked: null }))?.[0]?.editor).toBe('alice');
    expect(b.byContent.get(lineContent({ text: 'y2', checked: null }))?.[0]?.editor).toBe('bob');
  });

  it('同じ中身の ID のない行は、出てきた順に対応づける', () => {
    const b = computeBlame([rev('alice', 't1', '- 同じ'), rev('bob', 't2', '- 同じ', '- 同じ')], false);
    expect(b.byContent.get(lineContent({ text: '同じ', checked: null }))?.map((a) => a.editor)).toEqual(['alice', 'bob']);
  });

  it('消えて戻った行は、戻した人の編集になる', () => {
    const b = computeBlame([rev('alice', 't1', '- a <!-- id:a -->'), rev('bob', 't2', ''), rev('carol', 't3', '- a <!-- id:a -->')], false);
    expect(who(b, 'a')).toBe('carol@t3');
  });

  it('履歴を取りきれていないとき、最古の版のままの行は推定にする', () => {
    const b = computeBlame([rev('alice', 't1', '- a <!-- id:a -->', '- b <!-- id:b -->'), rev('bob', 't2', '- a <!-- id:a -->', '- b2 <!-- id:b -->')], true);
    expect(who(b, 'a')).toBe('alice@t1~');
    expect(who(b, 'b')).toBe('bob@t2');
  });

  it('履歴がなければ空', () => {
    expect(computeBlame([], false).byId.size).toBe(0);
  });
});
