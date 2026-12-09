import type { Atlas, WordRef } from "./types";

export type VocabLevelId = "junior" | "senior" | "cet4" | "cet6" | "ielts";

export interface VocabLevel {
  id: VocabLevelId;
  name: string;
  short: string;
  cefrTag: string;
  desc: string;
  /** CEFR indices into atlas.cefr (0=A1, 1=A2, 2=B1, 3=B2, 4=C1, 5=C2). */
  cefrIndices: readonly number[];
  /** Primary color token key matching existing lv-* palette. */
  tone: "A2" | "B1" | "B2" | "C1" | "C2";
}

export const VOCAB_LEVELS: readonly VocabLevel[] = [
  {
    id: "junior",
    name: "初中词汇",
    short: "初中",
    cefrTag: "A1–A2",
    desc: "高频日常与基础核心词",
    cefrIndices: [0, 1],
    tone: "A2",
  },
  {
    id: "senior",
    name: "高中词汇",
    short: "高中",
    cefrTag: "B1",
    desc: "阅读写作进阶必备词",
    cefrIndices: [2],
    tone: "B1",
  },
  {
    id: "cet4",
    name: "四级词汇",
    short: "四级",
    cefrTag: "B2",
    desc: "大学英语四级核心词",
    cefrIndices: [3],
    tone: "B2",
  },
  {
    id: "cet6",
    name: "六级词汇",
    short: "六级",
    cefrTag: "C1",
    desc: "大学英语六级高阶词",
    cefrIndices: [4],
    tone: "C1",
  },
  {
    id: "ielts",
    name: "雅思词汇",
    short: "雅思",
    cefrTag: "全库",
    desc: "全量 7,298 词系统掌握",
    cefrIndices: [0, 1, 2, 3, 4, 5],
    tone: "C2",
  },
] as const;

const BY_ID = new Map<string, VocabLevel>(VOCAB_LEVELS.map((l) => [l.id, l]));

export function isVocabLevelId(v: unknown): v is VocabLevelId {
  return typeof v === "string" && BY_ID.has(v);
}

export function getVocabLevel(id: string | undefined | null): VocabLevel {
  return (id && BY_ID.get(id)) || VOCAB_LEVELS[4];
}

export function matchesVocabLevel(ref: Pick<WordRef, "cefr">, levelId: VocabLevelId): boolean {
  if (levelId === "ielts") return true;
  return getVocabLevel(levelId).cefrIndices.includes(ref.cefr);
}

export function wordsForVocabLevel(atlas: Atlas, levelId: VocabLevelId): WordRef[] {
  if (levelId === "ielts") return atlas.words;
  const set = new Set(getVocabLevel(levelId).cefrIndices);
  return atlas.words.filter((w) => set.has(w.cefr));
}

export function vocabLevelForCefr(cefrIndex: number): VocabLevel {
  if (cefrIndex <= 1) return VOCAB_LEVELS[0];
  if (cefrIndex === 2) return VOCAB_LEVELS[1];
  if (cefrIndex === 3) return VOCAB_LEVELS[2];
  if (cefrIndex === 4) return VOCAB_LEVELS[3];
  return VOCAB_LEVELS[4];
}
