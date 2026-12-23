import type { Game, Term } from "../../shared/types.ts";
import { playable } from "../round.ts";

// Every land has 12 stops, so a topic has at most 12 levels.
export const maxLevels = 12;
const termsPerLevel = 3;
const passShare = 0.5;

export interface StoryLevel {
  number: number;
  terms: Term[];
  game: Game;
  solved: number;
  needed: number;
  done: boolean;
  open: boolean;
}

const order: Game[] = ["mcq", "matching", "logo", "fib", "hangman"];

// Splits a topic into short levels, easiest workbook terms first. A level is done when half of its
// terms have been answered right at least once, so a later mistake never locks anything again.
export function storyLevels(terms: readonly Term[], topic: string, solved: ReadonlySet<number>) {
  const own = terms
    .filter((t) => t.topic === topic)
    .sort((a, b) => a.level - b.level || a.id - b.id);
  const count = Math.min(maxLevels, Math.ceil(own.length / termsPerLevel));
  const levels: StoryLevel[] = [];
  for (let i = 0; i < count; i++) {
    const slice = own.slice(
      Math.round((i * own.length) / count),
      Math.round(((i + 1) * own.length) / count),
    );
    const have = slice.filter((t) => solved.has(t.id)).length;
    const needed = Math.ceil(slice.length * passShare);
    const game = order[i % order.length];
    levels.push({
      number: i + 1,
      terms: slice,
      game: slice.every((t) => playable(game, t)) ? game : "mcq",
      solved: have,
      needed,
      done: have >= needed,
      open: have >= needed || i === 0 || levels[i - 1].done,
    });
  }
  return levels;
}
