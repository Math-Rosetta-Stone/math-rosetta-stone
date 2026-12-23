import { useState, type ReactNode } from "react";
import type { Grade } from "../round.ts";

interface Props {
  label: string;
  hint?: ReactNode;
  answer: string;
  check: (typed: string) => Grade;
  onAnswer: (correct: boolean) => void;
}

export function TypedAnswer({ label, hint, answer, check, onAnswer }: Props) {
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Grade | null>(null);

  function submit(giveUp = false) {
    const grade = giveUp ? "wrong" : check(typed);
    setResult(grade);
    onAnswer(grade !== "wrong");
  }

  return (
    <form
      className="typed"
      onSubmit={(event) => {
        event.preventDefault();
        if (result === null && typed.trim()) submit();
      }}
    >
      <label>
        <span>{label}</span>
        <input
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={typed}
          readOnly={result !== null}
          className={result === null ? "" : result === "wrong" ? "wrong" : "right"}
          onChange={(event) => setTyped(event.target.value)}
        />
      </label>
      {hint && <p className="hint">{hint}</p>}
      {result === null && (
        <div className="row">
          <button type="submit" className="primary" disabled={!typed.trim()}>
            Check
          </button>
          <button type="button" className="ghost" onClick={() => submit(true)}>
            Show answer
          </button>
        </div>
      )}
      {result === "close" && (
        <p className="feedback close">
          Close enough! The exact term is <strong>{answer}</strong>.
        </p>
      )}
      {result === "wrong" && (
        <p className="feedback wrong">
          The answer is <strong>{answer}</strong>.
        </p>
      )}
    </form>
  );
}
