import type { ReactNode } from "react";
import type { Term } from "../../shared/types.ts";

interface Props {
  choices: Term[];
  answer: Term;
  picked: Term | null;
  render: (term: Term) => ReactNode;
  onPick: (term: Term) => void;
  wide?: boolean;
}

export function Choices({ choices, answer, picked, render, onPick, wide }: Props) {
  return (
    <div className={wide ? "choices wide" : "choices"}>
      {choices.map((choice) => {
        const state = !picked
          ? ""
          : choice === answer
            ? "right"
            : choice === picked
              ? "wrong"
              : "faded";
        return (
          <button
            key={choice.id}
            className={"choice " + state}
            disabled={picked !== null}
            onClick={() => onPick(choice)}
          >
            {render(choice)}
          </button>
        );
      })}
    </div>
  );
}
