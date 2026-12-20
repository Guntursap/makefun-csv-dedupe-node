// CSV DEDUPE (Node, stdlib only)
//
// For every /input/<id>.in write /output/<id>.out:
//   - header (first line) once, unchanged
//   - exact duplicate data rows removed, first occurrence kept,
//     original order preserved; rows compared as whole lines
//     (no CSV parsing, no trimming)
//   - a single trailing empty line is ignored
//   - every output line ends with "\n"
//
// Edge-case decisions (documented in README):
//   - The header is NOT part of the dedupe set: dedupe applies among
//     data rows, so a data row identical to the header is kept once.
//   - CRLF input: a "\r" immediately before "\n" is line ending, not
//     content; it is stripped and output uses "\n" only.
//   - Empty input file -> empty output file. A lone "\n" is an empty
//     header -> output "\n".
// INPUT_DIR / OUTPUT_DIR env vars override /input and /output
// (used by the local tests; the judge runs without them).
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export function dedupe(text) {
  if (text === "") return "";
  const lines = text.split("\n");
  // Drop exactly one trailing empty segment (file ending in "\n").
  // Any empty lines before it are real data rows.
  if (lines[lines.length - 1] === "") lines.pop();
  if (text.indexOf("\r") !== -1) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.charCodeAt(line.length - 1) === 13) lines[i] = line.slice(0, -1);
    }
  }
  const seen = new Set();
  const out = [lines[0]]; // header, unchanged, not in the dedupe set
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    const size = seen.size;
    seen.add(row); // one hash lookup: size only grows for a new row
    if (seen.size !== size) out.push(row);
  }
  return out.join("\n") + "\n";
}

const inputDir = process.env.INPUT_DIR || "/input";
const outputDir = process.env.OUTPUT_DIR || "/output";

let entries;
try {
  entries = readdirSync(inputDir, { withFileTypes: true });
} catch {
  entries = []; // no /input: nothing to do, exit cleanly
}

const names = entries
  .filter((e) => e.isFile() && e.name.endsWith(".in"))
  .map((e) => e.name)
  .sort();

if (names.length > 0) {
  mkdirSync(outputDir, { recursive: true });
  for (const name of names) {
    const text = readFileSync(join(inputDir, name), "utf8");
    writeFileSync(join(outputDir, name.slice(0, -3) + ".out"), dedupe(text));
  }
}
