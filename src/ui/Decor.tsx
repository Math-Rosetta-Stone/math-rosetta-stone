import type { ReactNode } from "react";

// Line drawings for the page margins, all in a 100x100 box.
const triangle = <path d="M12 86V16L88 86ZM12 72h14v14" />;
const circle = <path d="M50 8a42 42 0 1 0 .1 0M50 50 80 21M50 50h.1" />;
const parabola = <path d="M8 88h84M50 94V6M18 14q32 128 64 0" />;
const wave = <path d="M4 50h92M4 50q23-76 46 0t46 0" />;
const cube = <path d="M12 34 50 14l38 20v40L50 94 12 74ZM12 34l38 20 38-20M50 54v40" />;
const venn = <path d="M38 22a28 28 0 1 0 .1 0M62 22a28 28 0 1 0 .1 0" />;

// Side of the page, distance from the content, height on screen (%), size, tilt, colour, drawing.
type Mark = ["left" | "right", number, number, number, number, string, ReactNode];
// prettier-ignore
const marks: Mark[] = [
  ["left", 24, 17, 76, -10, "sea", "π"],
  ["left", 34, 37, 62, 8, "coral", triangle],
  ["left", 22, 57, 70, 6, "sun", "∑"],
  ["left", 30, 78, 66, -6, "sea", wave],
  ["left", 142, 25, 74, 12, "sun", circle],
  ["left", 150, 48, 78, -12, "sea", "∞"],
  ["left", 138, 69, 84, 5, "coral", "√"],
  ["left", 262, 15, 84, 9, "coral", "∫"],
  ["left", 270, 38, 80, -8, "sea", cube],
  ["left", 256, 82, 74, 10, "sun", "θ"],
  ["right", 26, 15, 64, 8, "sun", parabola],
  ["right", 30, 35, 74, -8, "sea", "÷"],
  ["right", 22, 56, 68, -5, "coral", venn],
  ["right", 34, 77, 76, 12, "sea", "∫"],
  ["right", 144, 22, 80, -10, "coral", "∞"],
  ["right", 138, 46, 72, 9, "sea", cube],
  ["right", 152, 70, 78, -7, "sun", "π"],
  ["right", 264, 32, 78, 11, "sun", "∈"],
  ["right", 258, 57, 82, -9, "sea", triangle],
  ["right", 268, 82, 78, 6, "coral", "∑"],
];

// Decoration beside the content. Screens without wide margins do not show it.
export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      {marks.map(([side, gap, top, size, tilt, color, mark], i) => (
        <span
          key={i}
          className={color}
          style={{
            [side === "left" ? "right" : "left"]: `calc(50% + 460px + ${gap}px)`,
            top: `${top}%`,
            width: size,
            fontSize: size,
            rotate: `${tilt}deg`,
          }}
        >
          {typeof mark === "string" ? mark : <svg viewBox="0 0 100 100">{mark}</svg>}
        </span>
      ))}
    </div>
  );
}

const confetti = [..."π+√×∑÷∞=θ%∫−"];

// A short burst of symbols behind a good result.
export function Celebration() {
  return (
    <div className="celebration" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className={["sea", "sun", "coral"][i % 3]}
          style={{ left: `${(i * 37) % 97}%`, animationDelay: `${(i % 8) * 0.09}s` }}
        >
          {confetti[i % confetti.length]}
        </span>
      ))}
    </div>
  );
}
