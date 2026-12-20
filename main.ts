// CSV DEDUPE (Node 22+ erasable TypeScript, stdlib only)
//
// Same logic as main.mjs: if /input contains <id>.in files, each is
// written deduped to /output/<id>.out; otherwise stdin -> stdout.
// Header once unchanged and outside the dedupe set; exact duplicate
// data rows removed keeping first occurrence and original order;
// whole-line comparison; single trailing empty line ignored; CRLF
// "\r" treated as line ending; every output line ends with "\n".
// INPUT_DIR / OUTPUT_DIR env vars override /input and /output.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export function dedupe(text: string): string {
  if (text === "") return "";
  const lines: string[] = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  if (text.indexOf("\r") !== -1) {
    for (let i: number = 0; i < lines.length; i++) {
      const line: string = lines[i];
      if (line.charCodeAt(line.length - 1) === 13) lines[i] = line.slice(0, -1);
    }
  }
  const seen: Set<string> = new Set<string>();
  const out: string[] = [lines[0]];
  for (let i: number = 1; i < lines.length; i++) {
    const row: string = lines[i];
    const size: number = seen.size;
    seen.add(row);
    if (seen.size !== size) out.push(row);
  }
  return out.join("\n") + "\n";
}

const inputDir: string = process.env.INPUT_DIR || "/input";
const outputDir: string = process.env.OUTPUT_DIR || "/output";

let names: string[] = [];
try {
  names = readdirSync(inputDir, { withFileTypes: true })
    .filter((e): boolean => e.isFile() && e.name.endsWith(".in"))
    .map((e): string => e.name)
    .sort();
} catch {
  names = [];
}

if (names.length > 0) {
  mkdirSync(outputDir, { recursive: true });
  for (const name of names) {
    const text: string = readFileSync(join(inputDir, name), "utf8");
    writeFileSync(join(outputDir, name.slice(0, -3) + ".out"), dedupe(text));
  }
} else {
  process.stdout.write(dedupe(readFileSync(0, "utf8")));
}
