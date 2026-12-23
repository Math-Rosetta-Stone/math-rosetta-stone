export const masteryShare = 0.6;

export interface NextLevel {
  level: number;
  mastered: number;
  needed: number;
  unlocks: number;
}

// Learners start at the lowest workbook level. Mastering 60% of the terms at their
// level (latest answer correct) unlocks the next one.
export function levelState(
  terms: readonly { id: number; level: number }[],
  mastered: ReadonlySet<number>,
) {
  const levels = [...new Set(terms.map((t) => t.level))].sort((a, b) => a - b);
  let index = 0;
  for (;;) {
    const current = terms.filter((t) => t.level === levels[index]);
    const have = current.filter((t) => mastered.has(t.id)).length;
    const needed = Math.ceil(current.length * masteryShare);
    if (index === levels.length - 1) return { level: levels[index] ?? 1, next: null };
    if (have < needed) {
      const upcoming = levels[index + 1];
      return {
        level: levels[index],
        next: {
          level: upcoming,
          mastered: have,
          needed,
          unlocks: terms.filter((t) => t.level === upcoming).length,
        },
      };
    }
    index++;
  }
}
