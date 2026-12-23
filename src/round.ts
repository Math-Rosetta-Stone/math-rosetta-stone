import type { Game, Term } from "../shared/types.ts";

export function shuffle<T>(items: readonly T[], random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Compare typed answers without case, accents, spacing or punctuation.
export function normalize(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

// "Record (noun)" is answered as "record". "If/whether" accepts either half.
export function accepted(word: string) {
  const base = word.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  const answers = [base];
  if (base.includes("/") && !base.includes(" ")) answers.push(...base.split("/"));
  return answers.map(normalize).filter(Boolean);
}

export function isCorrect(word: string, typed: string) {
  const answer = normalize(typed);
  return answer !== "" && accepted(word).includes(answer);
}

// Edit distance where swapping two neighbouring letters counts as one edit.
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// Typos ("divsion") and the same word family ("divide" for "division").
function similar(answer: string, typed: string) {
  if (answer.length < 4 || typed.length < 4) return false;
  const allowed = answer.length >= 8 ? 2 : answer.length >= 5 ? 1 : 0;
  if (distance(answer, typed) <= allowed) return true;
  let prefix = 0;
  while (prefix < Math.min(answer.length, typed.length) && answer[prefix] === typed[prefix])
    prefix++;
  return prefix >= 4 && prefix >= 0.6 * Math.min(answer.length, typed.length);
}

export type Grade = "exact" | "close" | "wrong";

// `others` are the other terms in play. Typing one of them, or something nearer to one of
// them, is wrong even when it resembles the answer ("ellipse" is not "ellipsoid").
export function grade(word: string, typed: string, others: readonly string[] = []): Grade {
  const answer = normalize(typed);
  if (!answer) return "wrong";
  const answers = accepted(word);
  if (answers.includes(answer)) return "exact";
  const rivals = others.flatMap(accepted).filter((other) => !answers.includes(other));
  if (rivals.includes(answer)) return "wrong";
  const matches = answers.filter((a) => similar(a, answer));
  if (!matches.length) return "wrong";
  const best = Math.min(...matches.map((a) => distance(a, answer)));
  const nearerRival = rivals.some((r) => similar(r, answer) && distance(r, answer) < best);
  return nearerRival ? "wrong" : "close";
}

export function answerText(word: string) {
  return word.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

// Several fields share a word ("origin", "ratio"), so options must differ in what is shown.
export function options(
  term: Term,
  pool: readonly Term[],
  show: (term: Term) => string,
  count = 4,
) {
  const seen = new Set([normalize(show(term))]);
  const others: Term[] = [];
  const sameTopicFirst = [
    ...shuffle(pool.filter((t) => t.topic === term.topic)),
    ...shuffle(pool.filter((t) => t.topic !== term.topic)),
  ];
  for (const candidate of sameTopicFirst) {
    const key = normalize(show(candidate));
    if (!key || seen.has(key)) continue;
    seen.add(key);
    others.push(candidate);
    if (others.length === count - 1) break;
  }
  return shuffle([term, ...others]);
}

export const hangmanLives = 6;

export function hangmanLetters(word: string) {
  return new Set([...answerText(word).toLowerCase()].filter((c) => /[a-z]/.test(c)));
}

const stopWords = new Set(
  "that this with which from their there where when then than have been being into onto upon also each such some more most other these those used uses using what whose whom only very over under between about".split(
    " ",
  ),
);

export interface Blank {
  before: string;
  answer: string;
  after: string;
}

// Blank out one meaningful English word of a definition, never inside $math$.
export function blank(definition: string, random = Math.random): Blank | null {
  const parts = definition.split(/(\$[^$]*\$)/);
  const candidates: { part: number; index: number; word: string }[] = [];
  parts.forEach((part, p) => {
    if (part.startsWith("$")) return;
    for (const match of part.matchAll(/\p{L}+(?:['’-]\p{L}+)*/gu)) {
      const word = match[0];
      if (word.length >= 5 && !stopWords.has(word.toLowerCase())) {
        candidates.push({ part: p, index: match.index, word });
      }
    }
  });
  if (!candidates.length) return null;
  const pick = candidates[Math.floor(random() * candidates.length)];
  const text = parts[pick.part];
  return {
    before: parts.slice(0, pick.part).join("") + text.slice(0, pick.index),
    answer: pick.word,
    after: text.slice(pick.index + pick.word.length) + parts.slice(pick.part + 1).join(""),
  };
}

export function playable(game: Game, term: Term) {
  switch (game) {
    case "logo":
      return term.image !== null;
    case "hangman":
      return hangmanLetters(term.word).size >= 2;
    case "fib":
      return blank(term.definition) !== null;
    default:
      return true;
  }
}

export function pickTerms(game: Game, pool: readonly Term[], size: number) {
  return shuffle(pool.filter((term) => playable(game, term))).slice(0, size);
}

// Many definitions name their own term ("The quotient is…"), which would give the answer away.
// With `show`, the blank mirrors the word instead: one dash per letter until `show` accepts it.
export function hideWord(definition: string, word: string, show?: (letter: string) => boolean) {
  const parts = answerText(word)
    .split("/")
    .map((w) => w.trim())
    .filter((w) => w.length > 1);
  if (!parts.length) return definition;
  const words = parts.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${words.join("|")})(e?s)?(?![\\p{L}\\p{N}])`,
    "giu",
  );
  const blank = (_match: string, base: string, plural = "") =>
    show ? base.replace(/[a-z]/gi, (c) => (show(c.toLowerCase()) ? c : "_")) + plural : "_____";
  return definition
    .split(/(\$[^$]*\$)/)
    .map((part) => (part.startsWith("$") ? part : part.replace(pattern, blank)))
    .join("");
}
