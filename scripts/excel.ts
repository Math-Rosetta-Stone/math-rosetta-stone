import { fileURLToPath } from "node:url";
import readXlsxFile, { type Row, type Sheet } from "read-excel-file/node";
import type { Term, Translation } from "../shared/types.ts";
import repairs from "../data/errata.json" with { type: "json" };
import { indexImages } from "./images.ts";

export const defaultFile = fileURLToPath(new URL("../data/terms.xlsx", import.meta.url));
const defaultImages = fileURLToPath(new URL("../public/terms", import.meta.url));
const required = ["id", "field", "level", "english terms", "english definition"];
const languages: Record<string, string> = {
  "chinese (simple)": "Chinese (Simplified)",
  mandarin: "Chinese (Simplified)",
};
const topics: Record<string, string> = {
  cs: "Computer Science",
  "statistics and probability": "Statistics and Probability",
};

type Repair = Record<string, string[]>;
const errata: Record<string, Repair> = repairs;

function clean(value: Row[number] | undefined) {
  return String(value ?? "")
    .replace(/[\u200B\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^"(.+)"$/, "$1")
    .replace(/""/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/§§LATEX_(?:START|END)§§/g, "")
    .trim();
}

function integer(input: string, name: string) {
  const number = Number(input);
  if (!/^\d+$/.test(input) || !Number.isSafeInteger(number) || number < 1 || number > 2147483647) {
    throw new Error(`${name} must be a positive integer, got "${input}"`);
  }
  return number;
}

function parseRow(row: Row, headers: string[], bundled: boolean) {
  const cells = row.map(clean);
  const get = (header: string) => cells[headers.indexOf(header)] ?? "";
  const id = integer(get("id"), "Id");
  const level = integer(get("level"), "Level");

  // Apply a reviewed edit only if the source cell still has its original value.
  if (bundled && errata[id]) {
    for (const [header, [before, after]] of Object.entries(errata[id])) {
      if (headers.includes(header) && get(header) === before) cells[headers.indexOf(header)] = after;
    }
  }
  const field = get("field");
  const topic = topics[field.toLowerCase()] ?? field;
  const word = get("english terms");
  const definition = get("english definition");
  if (!field || !word || !definition || definition === "0") {
    throw new Error("Field, English Terms and English Definition must have real values");
  }

  const translations: Record<string, Translation> = Object.create(null);
  const courses = new Set<string>();
  for (const [i, header] of headers.entries()) {
    const value = cells[i];
    if (!value) continue;
    if (/^[a-z]{3,5}\d{2,3}$/i.test(header) && /^(yes|true|1|x)$/i.test(value)) {
      courses.add(header.toUpperCase());
    }
    const match = /^(.+?) (terms|definition)$/.exec(header);
    if (!match || match[1] === "english" || value === "0") continue;
    const name = languages[match[1]] ?? match[1][0].toUpperCase() + match[1].slice(1);
    const translation = translations[name] ??= {};
    if (match[2] === "definition") translation.definition = value;
    else translation.word = value;
  }

  return {
    id, level, topic, word, definition, translations,
    example: get("example") || null,
    courses: [...courses],
    regular: get("regular link"),
    mini: get("mini link"),
  };
}

export interface Workbook {
  path: string;
  sheets: Sheet[];
}

export function parseWorkbooks(books: Workbook[], imageRoot = defaultImages) {
  const lookup = indexImages(imageRoot);
  const origins = new Map<number, string>();
  const terms: Term[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  for (const { path, sheets } of books) {
    const start = terms.length;
    for (const { sheet, data } of sheets) {
      if (!data.length) continue;
      const headers = data[0].map(value => clean(value).toLowerCase());
      const missing = required.filter(name => !headers.includes(name));
      if (missing.length) {
        errors.push(`${path} [${sheet}]: missing columns: ${missing.join(", ")}`);
        continue;
      }
      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (!row.some(cell => clean(cell))) continue;
        const source = `${path} [${sheet}] row ${i + 1}`;
        try {
          const { regular, mini, ...term } = parseRow(row, headers, path === defaultFile);
          const previous = origins.get(term.id);
          if (previous) throw new Error(`duplicate Id ${term.id}, first seen at ${previous}`);
          origins.set(term.id, source);
          const { missing, ...images } = lookup(term.topic, regular, mini);
          if (missing.length) {
            warnings.push(`${source} (${term.word}): image not found: ${missing.join(", ")}`);
          }
          terms.push({ ...term, ...images });
        } catch (error) {
          errors.push(`${source}: ${(error as Error).message}`);
        }
      }
    }
    if (terms.length === start) errors.push(`${path}: no valid terms found`);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return { terms, warnings };
}

export async function extract(paths: string[] = [defaultFile]) {
  const books: Workbook[] = [];
  for (const path of paths) {
    try {
      books.push({ path, sheets: await readXlsxFile(path) });
    } catch (error) {
      throw new Error(`Unable to read ${path}: ${(error as Error).message}`);
    }
  }
  return parseWorkbooks(books);
}
