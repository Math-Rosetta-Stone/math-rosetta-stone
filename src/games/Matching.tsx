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

// A term counts as correct only if its first attempted match was right.
export function Matching({ terms, onBoardDone }: Props) {
  const [definitions] = useState(() => shuffle(terms));
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [missed, setMissed] = useState<number[]>([]);
  const [wrong, setWrong] = useState<Pick | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<string, HTMLElement>());

  const color = (id: number) => pairColors[matched.indexOf(id) % pairColors.length];

  function choose(side: Side, term: Term) {
    if (matched.includes(term.id)) return;
    if (!picked || picked.side === side) {
      setPicked(picked?.term === term ? null : { side, term });
      return;
    }
    const word = side === "word" ? term : picked.term;
    setPicked(null);
    if (term === picked.term) {
      const next = [...matched, term.id];
      setMatched(next);
      if (next.length === terms.length) {
        onBoardDone(terms.map((t) => ({ termId: t.id, correct: !missed.includes(t.id) })));
      }
    } else {
      if (!missed.includes(word.id)) setMissed([...missed, word.id]);
      setWrong({ side, term });
      setTimeout(() => setWrong(null), 700);
    }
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
      const next = matched.flatMap((id) => link(id, id, { key: "m" + id, color: color(id) }));
      if (picked && hovered && hovered.side !== picked.side && !matched.includes(hovered.term.id)) {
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
  }, [matched, picked, hovered]);

  function box(side: Side, term: Term) {
    const done = matched.includes(term.id);
    const isPicked = picked?.side === side && picked.term === term;
    const isWrong = wrong?.side === side && wrong.term === term;
    return (
      <button
        key={term.id}
        ref={(el) => {
          if (el) boxes.current.set(side + term.id, el);
          else boxes.current.delete(side + term.id);
        }}
        className={
          "choice " +
          side +
          (done ? " paired" : isPicked ? " selected" : isWrong ? " mismatch" : "")
        }
        style={done ? { borderColor: color(term.id), color: color(term.id) } : undefined}
        disabled={done}
        aria-pressed={isPicked}
        onClick={() => choose(side, term)}
        onMouseEnter={() => setHovered({ side, term })}
        onMouseLeave={() => setHovered(null)}
      >
        <MathText text={side === "word" ? term.word : hideWord(term.definition, term.word)} />
      </button>
    );
  }

  return (
    <>
      <p className="instruction">
        Click a term and then its definition, or the other way round. {matched.length}/
        {terms.length} matched.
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
    </>
  );
}
