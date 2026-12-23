import { answerText, grade } from "../round.ts";
import { TypedAnswer } from "../ui/TypedAnswer.tsx";
import type { QuestionProps } from "./types.ts";

export function Logo({ term, pool, onAnswer }: QuestionProps) {
  const word = answerText(term.word);
  return (
    <>
      <p className="instruction">Name the term this picture shows.</p>
      <div className="prompt image">
        <img src={term.image!} alt="Illustration to identify" />
      </div>
      <TypedAnswer
        label="Term"
        hint={`${term.topic} · starts with “${word[0]}” · ${word.length} characters`}
        answer={word}
        check={(typed) =>
          grade(
            term.word,
            typed,
            pool.map((t) => t.word),
          )
        }
        onAnswer={onAnswer}
      />
    </>
  );
}
