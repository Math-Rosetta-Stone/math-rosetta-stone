import { useState } from "react";
import { blank, grade } from "../round.ts";
import { MathText } from "../ui/MathText.tsx";
import { TypedAnswer } from "../ui/TypedAnswer.tsx";
import type { QuestionProps } from "./types.ts";

export function Fib({ term, onAnswer }: QuestionProps) {
  const [gap] = useState(() => blank(term.definition)!);
  const [done, setDone] = useState(false);
  return (
    <>
      <p className="instruction">Fill in the missing word of the definition.</p>
      <div className="prompt word">
        {term.thumbnail && <img className="thumb" src={term.thumbnail} alt="" />}
        <MathText text={term.word} />
      </div>
      <p className="sentence">
        <MathText text={gap.before} />
        <span className={done ? "gap filled" : "gap"}>
          {done ? gap.answer : "_".repeat(gap.answer.length)}
        </span>
        <MathText text={gap.after} />
      </p>
      <TypedAnswer
        label="Missing word"
        hint={`${gap.answer.length} letters`}
        answer={gap.answer}
        check={(typed) => grade(gap.answer, typed)}
        onAnswer={(correct) => {
          setDone(true);
          onAnswer(correct);
        }}
      />
    </>
  );
}
