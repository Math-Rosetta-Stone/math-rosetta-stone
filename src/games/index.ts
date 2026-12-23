import {
  Ear,
  Image,
  ListChecks,
  Puzzle,
  SpellCheck,
  TextCursorInput,
  type LucideIcon,
} from "lucide-react";
import type { ComponentType } from "react";
import type { Game } from "../../shared/types.ts";
import { Fib } from "./Fib.tsx";
import { Hangman } from "./Hangman.tsx";
import { Listen } from "./Listen.tsx";
import { Logo } from "./Logo.tsx";
import { Mcq } from "./Mcq.tsx";
import type { QuestionProps } from "./types.ts";

export interface GameInfo {
  title: string;
  blurb: string;
  icon: LucideIcon;
  Question?: ComponentType<QuestionProps>;
}

export const games: Record<Game, GameInfo> = {
  mcq: {
    title: "Multiple choice",
    blurb: "Match terms, definitions and pictures.",
    icon: ListChecks,
    Question: Mcq,
  },
  matching: { title: "Matching", blurb: "Pair five terms with their definitions.", icon: Puzzle },
  fib: {
    title: "Fill in the blank",
    blurb: "Type the missing word of a definition.",
    icon: TextCursorInput,
    Question: Fib,
  },
  logo: {
    title: "Name the picture",
    blurb: "Type the term an illustration shows.",
    icon: Image,
    Question: Logo,
  },
  listen: {
    title: "Listening",
    blurb: "Hear a term and pick its definition.",
    icon: Ear,
    Question: Listen,
  },
  hangman: {
    title: "Hangman",
    blurb: "Guess the term letter by letter.",
    icon: SpellCheck,
    Question: Hangman,
  },
};
