import { useState } from "react";
import type { Term } from "../../shared/types.ts";
import { hideWord, options, shuffle } from "../round.ts";
import { Choices } from "../ui/Choices.tsx";
import { MathText } from "../ui/MathText.tsx";
import type { QuestionProps } from "./types.ts";

type Side = "word" | "definition" | "image";

const prompts: Record<Side, string> = {
  word: "Which definition matches this term?",
  definition: "Which term matches this definition?",
  image: "Which term does this picture show?",
};

function show(side: Side, term: Term) {
  if (side === "image") return <img src={term.image!} alt="Illustration to identify" />;
  return <MathText text={side === "word" ? term.word : hideWord(term.definition, term.word)} />;
}

export function Mcq({ term, pool, onAnswer }: QuestionProps) {
  const [[ask, reply]] = useState<[Side, Side]>(
    () =>
      shuffle<[Side, Side]>(
        term.image
          ? [
              ["word", "definition"],
              ["definition", "word"],
              ["image", "word"],
            ]
          : [
              ["word", "definition"],
              ["definition", "word"],
            ],
      )[0],
  );
  const [choices] = useState(() =>
    options(term, pool, (t) => (reply === "word" ? t.word : t.definition)),
  );
  const [picked, setPicked] = useState<Term | null>(null);

  return (
    <>
      <p className="instruction">{prompts[ask]}</p>
      <div className={"prompt " + ask}>{show(ask, term)}</div>
      <Choices
        choices={choices}
        answer={term}
        picked={picked}
        wide={reply === "definition"}
        render={(choice) => show(reply, choice)}
        onPick={(choice) => {
          setPicked(choice);
          onAnswer(choice === term);
        }}
      />
    </>
  );
}
