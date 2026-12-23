import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import type { Answer, Game, Term } from "../../shared/types.ts";
import { games } from "./index.ts";
import { boardSize, Matching } from "./Matching.tsx";

interface Props {
  game: Game;
  terms: Term[];
  pool: readonly Term[];
  onQuit: () => void;
  onFinish: (answers: Answer[]) => void;
}

export function Play({ game, terms, pool, onQuit, onFinish }: Props) {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [pending, setPending] = useState<Answer[] | null>(null);
  const info = games[game];
  const Question = info.Question;
  const step = Question ? 1 : boardSize;
  const current = terms.slice(answers.length, answers.length + step);
  const score = [...answers, ...(pending ?? [])].filter((a) => a.correct).length;
  const done = answers.length + (pending?.length ?? 0);

  function next() {
    const all = [...answers, ...pending!];
    setPending(null);
    if (all.length >= terms.length) onFinish(all);
    else setAnswers(all);
  }

  return (
    <section className="play">
      <header className="play-bar">
        <button className="ghost icon" onClick={onQuit} aria-label="Quit round">
          <ArrowLeft size={20} />
        </button>
        <div className="meter" role="progressbar" aria-valuenow={done} aria-valuemax={terms.length}>
          <span style={{ width: `${(100 * done) / terms.length}%` }} />
        </div>
        <span className="score">
          {score}/{terms.length}
        </span>
      </header>
      <div className="card question" key={answers.length}>
        <h2>{info.title}</h2>
        {Question ? (
          <Question
            term={current[0]}
            pool={pool}
            onAnswer={(correct) => setPending([{ termId: current[0].id, correct }])}
          />
        ) : (
          <Matching terms={current} onBoardDone={setPending} />
        )}
        {pending && (
          <div className="next">
            {Question && (
              <p className={pending[0].correct ? "feedback right" : "feedback wrong"}>
                {pending[0].correct ? "Correct!" : "Not quite."}
              </p>
            )}
            <button className="primary" autoFocus onClick={next}>
              {done >= terms.length ? "See results" : "Next"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
