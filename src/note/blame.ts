/**
 * 行ごとの最終編集者（DESIGN.md §4.4）。UI から独立した純粋関数。
 * Discussion の編集履歴（各版の本文と保存した人）を古い順にたどり、行の中身が変わった版の保存者を記録する。
 */
import { noteItems, normalizeItemText, parseNote, type ItemEntry } from './format';

export interface Revision {
  body: string;
  editor: string | null;
  at: string;
}

export interface Attribution {
  editor: string | null;
  at: string;
  /** 履歴を取りきれていない最古の版からの推定（実際にはそれ以前に書かれた可能性がある） */
  approximate: boolean;
}

export interface Blame {
  /** 本文に書かれた ID ごと */
  byId: Map<string, Attribution>;
  /** ID のない行（手編集）。中身ごとに、出てきた順 */
  byContent: Map<string, Attribution[]>;
}

/** 行の中身（並べ替えやインデントは編集とみなさない） */
export const lineContent = (item: Pick<ItemEntry, 'text' | 'checked'>): string => `${item.checked === null ? '-' : item.checked ? 'x' : 'o'}|${normalizeItemText(item.text)}`;

/** revisions は古い順。truncated なら、最初の版より前の履歴がある */
export function computeBlame(revisions: readonly Revision[], truncated: boolean): Blame {
  let byId = new Map<string, { content: string; attr: Attribution }>();
  let byContent = new Map<string, Attribution[]>();

  revisions.forEach((rev, k) => {
    const own: Attribution = { editor: rev.editor, at: rev.at, approximate: truncated && k === 0 };
    const nextById = new Map<string, { content: string; attr: Attribution }>();
    const nextByContent = new Map<string, Attribution[]>();
    // ID のない行は、前の版の同じ中身の行と対応づける（取り出した分は使い切る）
    const pool = new Map([...byContent].map(([c, list]) => [c, [...list]]));

    for (const item of noteItems(parseNote(rev.body))) {
      const content = lineContent(item);
      const id = item.source?.id ?? null;
      const prev = id ? byId.get(id) : undefined;
      let attr: Attribution;
      if (prev) attr = prev.content === content ? prev.attr : own;
      else attr = pool.get(content)?.shift() ?? own; // ID が初めて書かれた行は、前の版の同じ中身の行を引き継ぐ

      if (id) nextById.set(id, { content, attr });
      else nextByContent.set(content, [...(nextByContent.get(content) ?? []), attr]);
    }
    byId = nextById;
    byContent = nextByContent;
  });

  return { byId: new Map([...byId].map(([id, v]) => [id, v.attr])), byContent };
}
