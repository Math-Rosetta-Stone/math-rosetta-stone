import { useLayoutEffect, useRef, useState } from "react";
import type { Answer, Term } from "../../shared/types.ts";
import { hideWord, shuffle } from "../round.ts";
import { MathText } from "../ui/MathText.tsx";

export const boardSize = 5;
const pairColors = ["#2563eb", "#d97706", "#7c3aed", "#0891b2", "#db2777"];

type Side = "word" | "definition";
interface Pick {
  side: Side;
  term: Term;
}
interface Pair {
  word: Term;
  definition: Term;
}
interface Line {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  dashed?: boolean;
}

interface Props {
  terms: Term[];
  onBoardDone: (answers: Answer[]) => void;
}

// A few terms share one definition, so either copy is right.
const fits = ({ word, definition }: Pair) => word.definition === definition.definition;

// Players pair everything, can change any pair, and are graded once when they submit.
export function Matching({ terms, onBoardDone }: Props) {
  const [definitions] = useState(() => shuffle(terms));
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<string, HTMLElement>());

  const color = (word: Term) => pairColors[terms.indexOf(word) % pairColors.length];
  const pairOf = (side: Side, term: Term) => pairs.find((pair) => pair[side] === term);
  const correct = pairs.filter(fits).length;

  function choose(side: Side, term: Term) {
    if (picked && picked.side !== side) {
      const pair =
        side === "word"
          ? { word: term, definition: picked.term }
          : { word: picked.term, definition: term };
      // Either end may already be in another pair, which this one replaces.
      const others = pairs.filter((p) => p.word !== pair.word && p.definition !== pair.definition);
      setPairs([...others, pair]);
      setPicked(null);
      return;
    }
    if (picked?.term === term) {
      setPicked(null);
      return;
    }
    // Clicking a paired box takes the pair apart and keeps this end selected.
    setPairs(pairs.filter((pair) => pair[side] !== term));
    setPicked({ side, term });
  }

  function submit() {
    setPicked(null);
    setSubmitted(true);
    onBoardDone(
      terms.map((term) => {
        const pair = pairOf("word", term);
        return { termId: term.id, correct: pair !== undefined && fits(pair) };
      }),
    );
  }

  // Lines run from the right edge of a term to the left edge of its definition.
  useLayoutEffect(() => {
    function measure() {
      const origin = board.current?.getBoundingClientRect();
      if (!origin) return;
      const link = (id: number, other: number, line: Omit<Line, "x1" | "y1" | "x2" | "y2">) => {
        const a = boxes.current.get("word" + id)?.getBoundingClientRect();
        const b = boxes.current.get("definition" + other)?.getBoundingClientRect();
        if (!a || !b) return [];
        return [
          {
            ...line,
            x1: a.right - origin.left,
            y1: a.top + a.height / 2 - origin.top,
            x2: b.left - origin.left,
            y2: b.top + b.height / 2 - origin.top,
          },
        ];
      };
      const next = pairs.flatMap((pair) =>
        link(pair.word.id, pair.definition.id, {
          key: "p" + pair.word.id,
          color: !submitted ? color(pair.word) : fits(pair) ? "var(--right)" : "var(--wrong)",
        }),
      );
      if (submitted) {
        for (const { word } of pairs.filter((pair) => !fits(pair))) {
          next.push(
            ...link(word.id, word.id, { key: "a" + word.id, color: "var(--right)", dashed: true }),
          );
        }
      } else if (picked && hovered && hovered.side !== picked.side) {
        const [word, definition] = picked.side === "word" ? [picked, hovered] : [hovered, picked];
        next.push(
          ...link(word.term.id, definition.term.id, {
            key: "preview",
            color: "#94a3b8",
            dashed: true,
          }),
        );
      }
      setLines(next);
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (board.current) observer.observe(board.current);
    return () => observer.disconnect();
  }, [pairs, picked, hovered, submitted]);

  function box(side: Side, term: Term) {
    const pair = pairOf(side, term);
    const isPicked = picked?.side === side && picked.term === term;
    const result = submitted && pair ? (fits(pair) ? "right" : "wrong") : null;
    const state = result ?? (pair ? "paired" : isPicked ? "selected" : "");
    return (
      <button
        key={term.id}
        ref={(el) => {
          if (el) boxes.current.set(side + term.id, el);
          else boxes.current.delete(side + term.id);
        }}
        className={`choice ${side} ${state}`}
        style={pair && !submitted ? { borderColor: color(pair.word) } : undefined}
        disabled={submitted}
        aria-pressed={isPicked}
        onClick={() => choose(side, term)}
        onMouseEnter={() => setHovered({ side, term })}
        onMouseLeave={() => setHovered(null)}
      >
        {side === "word" && result && (
          <span role="img" aria-label={result === "right" ? "Correct:" : "Wrong:"}>
            {result === "right" ? "✓ " : "✗ "}
          </span>
        )}
        <MathText text={side === "word" ? term.word : hideWord(term.definition, term.word)} />
      </button>
    );
  }

  return (
    <>
      <p className="instruction" aria-live="polite">
        {submitted
          ? `${correct} of ${terms.length} correct.` +
            (correct < terms.length ? " Dashed green lines show the right matches." : "")
          : `Match each term with its definition, then submit. Click a pair to change it. ${pairs.length}/${terms.length} paired.`}
      </p>
      <div className="matching" ref={board}>
        <svg className="links" aria-hidden="true">
          {lines.map((l) => {
            const bend = (l.x2 - l.x1) / 2;
            return (
              <g key={l.key} stroke={l.color} fill={l.color}>
                <path
                  d={`M${l.x1},${l.y1} C${l.x1 + bend},${l.y1} ${l.x2 - bend},${l.y2} ${l.x2},${l.y2}`}
                  fill="none"
                  strokeWidth={2.5}
                  strokeDasharray={l.dashed ? "6 5" : undefined}
                />
                <circle cx={l.x1} cy={l.y1} r={4.5} />
                <circle cx={l.x2} cy={l.y2} r={4.5} />
              </g>
            );
          })}
        </svg>
        <div className="column">{terms.map((term) => box("word", term))}</div>
        <div className="column">{definitions.map((term) => box("definition", term))}</div>
      </div>
      {!submitted && (
        <div className="next">
          <button className="primary" disabled={pairs.length < terms.length} onClick={submit}>
            Submit
          </button>
        </div>
      )}
    </>
  );
}
