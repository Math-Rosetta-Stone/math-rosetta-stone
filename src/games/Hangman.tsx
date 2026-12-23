import { useEffect, useState } from "react";
import { answerText, hangmanLetters, hangmanLives, hideWord } from "../round.ts";
import { MathText } from "../ui/MathText.tsx";
import { HangmanFigure } from "./HangmanFigure.tsx";
import type { QuestionProps } from "./types.ts";

const alphabet = [..."abcdefghijklmnopqrstuvwxyz"];

export function Hangman({ term, onAnswer }: QuestionProps) {
  const [guessed, setGuessed] = useState<string[]>([]);
  const letters = hangmanLetters(term.word);
  const misses = guessed.filter((g) => !letters.has(g)).length;
  const won = [...letters].every((l) => guessed.includes(l));
  const over = won || misses >= hangmanLives;

  const shown = (letter: string) => over || guessed.includes(letter);

  function guess(letter: string) {
    if (over || guessed.includes(letter)) return;
    const next = [...guessed, letter];
    setGuessed(next);
    const nextMisses = next.filter((g) => !letters.has(g)).length;
    if ([...letters].every((l) => next.includes(l))) onAnswer(true);
    else if (nextMisses >= hangmanLives) onAnswer(false);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if (!event.ctrlKey && !event.metaKey && /^[a-z]$/.test(key)) guess(key);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <p className="instruction">Guess the term from its definition.</p>
      <p className="sentence">
        <MathText text={hideWord(term.definition, term.word, shown)} />
      </p>
      <div className="gallows-row">
        <HangmanFigure misses={misses} state={won ? "won" : over ? "lost" : "playing"} />
        <p className="misses">
          {won
            ? "Solved!"
            : over
              ? "Out of guesses"
              : `${hangmanLives - misses} wrong ${hangmanLives - misses === 1 ? "guess" : "guesses"} left`}
        </p>
      </div>
      <p className="hidden-word" aria-live="polite">
        {[...answerText(term.word)].map((c, i) => {
          const lower = c.toLowerCase();
          const missed = over && !won && letters.has(lower) && !guessed.includes(lower);
          return (
            <span key={i} className={c === " " ? "space" : missed ? "missed" : ""}>
              {!letters.has(lower) || shown(lower) ? c : " "}
            </span>
          );
        })}
      </p>
      <div className="keyboard">
        {alphabet.map((letter) => (
          <button
            key={letter}
            disabled={over || guessed.includes(letter)}
            className={guessed.includes(letter) ? (letters.has(letter) ? "right" : "wrong") : ""}
            onClick={() => guess(letter)}
          >
            {letter}
          </button>
        ))}
      </div>
    </>
  );
}
