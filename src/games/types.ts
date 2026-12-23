import type { Term } from "../../shared/types.ts";

export interface QuestionProps {
  term: Term;
  pool: readonly Term[];
  onAnswer: (correct: boolean) => void;
}
