import { lands, placeStops } from "../src/story/lands.ts";
import { regions } from "../src/story/world.ts";
import { maxLevels, storyLevels } from "../src/story/levels.ts";
import { extract } from "../scripts/excel.ts";
import { guestTermIds } from "../shared/guest.ts";
import assert from "node:assert/strict";
import test from "node:test";
import type { Term } from "../shared/types.ts";
import {
  blank,
  grade,
  hangmanLetters,
  hideWord,
  isCorrect,
  options,
  pickTerms,
  playable,
} from "../src/round.ts";

function term(id: number, word: string, extra: Partial<Term> = {}): Term {
  return {
    id,
    word,
    topic: "Calculus",
    level: 1,
    definition: `Definition number ${id} explains ${word}.`,
    example: null,
    image: null,
    thumbnail: null,
    translations: {},
    courses: [],
    ...extra,
  };
}

test("typed answers ignore case, accents, punctuation and part-of-speech notes", () => {
  assert(isCorrect("Euler's number", "eulers  NUMBER"));
  assert(isCorrect("Record (noun)", "record"));
  assert(isCorrect("If/whether", "whether"));
  assert(isCorrect("dérivée", "derivee"));
  assert(!isCorrect("Record (noun)", "noun"));
  assert(!isCorrect("slope", ""));
  assert(!isCorrect("User I/O", "O"));
});

test("options never repeat a shown value and always include the answer", () => {
  const pool = [
    term(1, "origin"),
    term(2, "origin", { topic: "Geometry" }),
    term(3, "ratio"),
    term(4, "slope"),
    term(5, "limit"),
  ];
  for (let i = 0; i < 50; i++) {
    const shown = options(pool[0], pool, (t) => t.word);
    assert.equal(shown.length, 4);
    assert(shown.includes(pool[0]));
    assert.equal(new Set(shown.map((t) => t.word)).size, 4);
  }
  assert.equal(options(pool[0], pool.slice(0, 2), (t) => t.word).length, 1);
});

test("blanks skip math and short words", () => {
  for (let i = 0; i < 50; i++) {
    const result = blank("The slope $m=\\frac{rise}{run}$ of a line measures steepness.")!;
    assert(["slope", "measures", "steepness"].includes(result.answer));
    assert.equal(
      result.before + result.answer + result.after,
      "The slope $m=\\frac{rise}{run}$ of a line measures steepness.",
    );
  }
  assert.equal(blank("$x$ is a set"), null);
});

test("rounds only use terms the game can show", () => {
  const pool = [term(1, "slope", { image: "/terms/a.png" }), term(2, "limit"), term(3, "pi")];
  assert.deepEqual(
    pickTerms("logo", pool, 10).map((t) => t.id),
    [1],
  );
  assert.equal(pickTerms("mcq", pool, 2).length, 2);
  assert.deepEqual([...hangmanLetters("Euler's number")].join(""), "eulrsnmb");
});

test("definitions hide their own term outside math", () => {
  assert.equal(
    hideWord("The quotient is a result. Quotients of $quotient$ vary.", "quotient"),
    "The _____ is a result. _____ of $quotient$ vary.",
  );
  assert.equal(
    hideWord("A right  triangle has a right angle.", "Right triangle"),
    "A _____ has a right angle.",
  );
  assert.equal(hideWord("Recording a record.", "Record (noun)"), "Recording a _____.");
  assert.equal(hideWord("A set of sets.", "Set"), "A _____ of _____.");
  const show = (letter: string) => "ne".includes(letter);
  assert.equal(
    hideWord("A coordinate plane is flat. Coordinate planes, $plane$.", "Coordinate Plane", show),
    "A ______n__e ___ne is flat. ______n__e ___nes, $plane$.",
  );
});

test("typed answers allow typos and word families but not other terms", () => {
  assert.equal(grade("Division", "division"), "exact");
  assert.equal(grade("Division", "divide"), "close");
  assert.equal(grade("Division", "divsion"), "close");
  assert.equal(grade("parabola", "parabloa"), "close");
  assert.equal(grade("Right triangle", "right triangles"), "close");
  assert.equal(grade("slope", "slop"), "close");
  assert.equal(grade("sine", "sin"), "wrong");
  assert.equal(grade("maximum", "minimum"), "wrong");
  assert.equal(grade("concave function", "convex function"), "wrong");
  assert.equal(grade("Division", "multiplication"), "wrong");
  assert.equal(grade("ellipsoid", "ellipse", ["ellipse", "ellipsoid"]), "wrong");
  assert.equal(grade("ellipsoid", "elipse", ["ellipse"]), "wrong");
  assert.equal(grade("ellipsoid", "ellipsiod", ["ellipse"]), "close");
  assert.equal(grade("origin", "origin", ["origin"]), "exact");
});

test("the guest sample exists in the workbook, is illustrated and covers every topic", async () => {
  const { terms } = await extract();
  const sample = terms.filter((term) => guestTermIds.has(term.id));
  assert.equal(sample.length, guestTermIds.size);
  assert(sample.every((term) => term.image && term.level <= 5));
  for (const topic of new Set(terms.map((term) => term.topic))) {
    assert.equal(sample.filter((term) => term.topic === topic).length, 4, topic);
  }
});

test("story levels cover every term once, fit the map and never lock again", async () => {
  const { terms } = await extract();
  const topics = new Set(terms.map((term) => term.topic));
  assert.deepEqual(new Set(Object.keys(lands)), topics, "every topic has a land");
  assert.deepEqual(new Set(Object.keys(regions)), topics, "every topic is on the world map");
  for (const topic of topics) {
    const own = terms.filter((term) => term.topic === topic);
    const fresh = storyLevels(terms, topic, new Set());
    assert(fresh.length >= 3 && fresh.length <= maxLevels, topic);
    const stops = placeStops(lands[topic].trail, fresh.length);
    assert.equal(stops.length, fresh.length);
    assert.deepEqual(stops[0], lands[topic].trail[0]);
    for (const [i, a] of stops.entries()) {
      assert(
        a.every((v) => v >= 5 && v <= 95),
        `${topic} stop ${i + 1} is inside the picture`,
      );
      for (const b of stops.slice(i + 1)) {
        assert(Math.hypot(a[0] - b[0], (a[1] - b[1]) / 1.5) > 6, `${topic} stops overlap`);
      }
    }
    assert.deepEqual(
      fresh.flatMap((l) => l.terms.map((t) => t.id)).sort((a, b) => a - b),
      own.map((t) => t.id).sort((a, b) => a - b),
    );
    assert.deepEqual(
      fresh.map((l) => l.open),
      fresh.map((_, i) => i === 0),
    );
    assert(fresh.every((l) => l.terms.every((t) => playable(l.game, t))));

    const passed = new Set(fresh[0].terms.slice(0, fresh[0].needed).map((t) => t.id));
    const after = storyLevels(terms, topic, passed);
    assert(after[0].done && after[1].open && !after[2].open, topic);
    assert(storyLevels(terms, topic, new Set(own.map((t) => t.id))).every((l) => l.done));
  }
});
