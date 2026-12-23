export interface Translation {
  word?: string;
  definition?: string;
}

export interface Term {
  id: number;
  topic: string;
  level: number;
  word: string;
  definition: string;
  example: string | null;
  image: string | null;
  thumbnail: string | null;
  translations: Record<string, Translation>;
  courses: string[];
}

export const gameIds = ["mcq", "matching", "fib", "logo", "listen", "hangman"] as const;
export type Game = (typeof gameIds)[number];

export interface Answer {
  termId: number;
  correct: boolean;
}

export interface Round {
  id: string;
  game: Game;
  answers: Answer[];
}

export interface GameStats {
  game: Game;
  rounds: number;
  attempted: number;
  correct: number;
}

export interface TopicStats {
  topic: string;
  attempted: number;
  correct: number;
}

export interface User {
  username: string;
}

export interface Progress {
  games: GameStats[];
  topics: TopicStats[];
  practiced: number;
  review: number[];
  mastered: number[]; // latest answer was right
  solved: number[]; // answered right at least once
  user: User | null;
  guestRoundsLeft: number | null; // null when signed in
}
