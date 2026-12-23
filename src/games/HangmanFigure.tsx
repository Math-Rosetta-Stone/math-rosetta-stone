// Same gallows and body as the original hangman game. Each part draws itself in when it appears.
const parts = [
  <circle key="head" cx="140" cy="70" r="20" pathLength={1} />,
  <line key="body" x1="140" y1="90" x2="140" y2="150" pathLength={1} />,
  <line key="left-arm" x1="140" y1="120" x2="120" y2="100" pathLength={1} />,
  <line key="right-arm" x1="140" y1="120" x2="160" y2="100" pathLength={1} />,
  <line key="left-leg" x1="140" y1="150" x2="120" y2="180" pathLength={1} />,
  <line key="right-leg" x1="140" y1="150" x2="160" y2="180" pathLength={1} />,
];

export function HangmanFigure({
  misses,
  state,
}: {
  misses: number;
  state: "playing" | "won" | "lost";
}) {
  return (
    <svg
      viewBox="0 0 200 250"
      className={"figure " + state}
      role="img"
      aria-label={`${misses} of ${parts.length} wrong guesses`}
    >
      <g className="gallows">
        <line x1="60" y1="20" x2="140" y2="20" />
        <line x1="140" y1="20" x2="140" y2="50" />
        <line x1="60" y1="20" x2="60" y2="230" />
        <line x1="20" y1="230" x2="100" y2="230" />
      </g>
      <g className="person">{parts.slice(0, misses)}</g>
    </svg>
  );
}
