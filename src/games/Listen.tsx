import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Term } from "../../shared/types.ts";
import { answerText, hideWord, options } from "../round.ts";
import { Choices } from "../ui/Choices.tsx";
import { MathText } from "../ui/MathText.tsx";
import type { QuestionProps } from "./types.ts";

export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

function say(word: string) {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(answerText(word));
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  speechSynthesis.speak(utterance);
}

export function Listen({ term, pool, onAnswer }: QuestionProps) {
  const [choices] = useState(() => options(term, pool, (t) => t.definition));
  const [picked, setPicked] = useState<Term | null>(null);

  useEffect(() => {
    say(term.word);
    return () => speechSynthesis.cancel();
  }, [term]);

  return (
    <>
      <p className="instruction">Listen to the term, then pick its definition.</p>
      <div className="prompt">
        <button className="speak" onClick={() => say(term.word)} aria-label="Play the term again">
          <Volume2 size={36} />
        </button>
        {picked && <p className="reveal">{term.word}</p>}
      </div>
      <Choices
        choices={choices}
        answer={term}
        picked={picked}
        wide
        render={(choice) => <MathText text={hideWord(choice.definition, choice.word)} />}
        onPick={(choice) => {
          setPicked(choice);
          onAnswer(choice === term);
        }}
      />
    </>
  );
}
