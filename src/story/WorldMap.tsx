import { useState } from "react";
import { outlinePath, regions, world } from "./world.ts";

export interface RegionInfo {
  topic: string;
  href: string;
  done: number;
  total: number;
}

const paths = Object.fromEntries(
  Object.entries(regions).map(([topic, region]) => [topic, outlinePath(region.outline)]),
);

// One picture of the whole world. The region under the pointer lifts off the map.
export function WorldMap({ items }: { items: RegionInfo[] }) {
  const [active, setActive] = useState("");
  const picture = <image href={world.image} width={world.width} height={world.height} />;
  return (
    <div className="world">
      <svg viewBox={`0 0 ${world.width} ${world.height}`}>
        {picture}
        {active && (
          <g key={active} className="lifted" aria-hidden="true">
            <clipPath id="lifted">
              <path d={paths[active]} />
            </clipPath>
            <rect className="shade" width={world.width} height={world.height} />
            <g
              className="piece"
              style={{ transformOrigin: regions[active].label.join("px ") + "px" }}
            >
              <g clipPath="url(#lifted)">{picture}</g>
              <path className="edge" d={paths[active]} />
            </g>
          </g>
        )}
        {items.map(({ topic, href, done, total }) => (
          <a
            key={topic}
            href={href}
            className="region"
            aria-label={`${topic}, ${done} of ${total} levels`}
            onPointerEnter={() => setActive(topic)}
            onPointerLeave={() => setActive("")}
            onFocus={() => setActive(topic)}
            onBlur={() => setActive("")}
          >
            <path d={paths[topic]} />
          </a>
        ))}
        <g className="names" aria-hidden="true">
          {items.map(({ topic, done, total }) => {
            const [x, y] = regions[topic].label;
            const lines = topic.length > 18 ? topic.split(/ (?=and )/) : [topic];
            return (
              <text key={topic} x={x} y={y} className={topic === active ? "active" : ""}>
                {lines.map((line, i) => (
                  <tspan key={line} x={x} dy={i ? 30 : 0}>
                    {line}
                  </tspan>
                ))}
                <tspan className="count" x={x} dy={26}>
                  {done === total ? "★ Complete" : `${done} / ${total}`}
                </tspan>
              </text>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
