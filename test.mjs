// Local tests: node test.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
let passed = 0;
let failed = 0;

function check(name, actual, expected) {
  if (actual === expected) {
    passed++;
    console.log(`ok   ${name}`);
  } else {
    failed++;
    console.log(`FAIL ${name}\n  expected ${JSON.stringify(expected)}\n  actual   ${JSON.stringify(actual)}`);
  }
}

// Run main.mjs over a temp input dir containing one file "case.in".
function runMjs(input) {
  const root = mkdtempSync(join(tmpdir(), "csv-dedupe-"));
  const inDir = join(root, "input");
  const outDir = join(root, "output");
  mkdirSync(inDir);
  writeFileSync(join(inDir, "case.in"), input);
  execFileSync(process.execPath, [join(here, "main.mjs")], {
    env: { ...process.env, INPUT_DIR: inDir, OUTPUT_DIR: outDir },
  });
  return readFileSync(join(outDir, "case.out"), "utf8");
}

// Run main.ts via stdin (INPUT_DIR points at a nonexistent dir).
function runTsStdin(input) {
  return execFileSync(process.execPath, [join(here, "main.ts")], {
    input,
    encoding: "utf8",
    env: { ...process.env, INPUT_DIR: join(tmpdir(), "csv-dedupe-no-such-dir"), OUTPUT_DIR: join(tmpdir(), "csv-dedupe-no-out") },
  });
}

const cases = [
  ["header only with newline", "id,name\n", "id,name\n"],
  ["header only without newline", "id,name", "id,name\n"],
  ["duplicates keep first, order preserved", "h\na\nb\na\nc\nb\n", "h\na\nb\nc\n"],
  ["no duplicates unchanged", "h\na\nb\nc\n", "h\na\nb\nc\n"],
  ["single trailing empty line ignored", "h\na\na\n", "h\na\n"],
  ["no trailing newline", "h\na\na", "h\na\n"],
  ["CRLF stripped to LF", "h\r\na\r\nb\r\na\r\n", "h\na\nb\n"],
  ["CRLF without final newline", "h\r\na\r\na", "h\na\n"],
  ["empty line in middle is a data row", "h\na\n\nb\n", "h\na\n\nb\n"],
  ["duplicate empty lines deduped", "h\n\na\n\n\nb\n", "h\n\na\nb\n"],
  ["one empty data row before final newline", "h\na\n\n", "h\na\n\n"],
  ["two empty data rows dedupe to one", "h\na\n\n\n", "h\na\n\n"],
  ["empty file -> empty output", "", ""],
  ["lone newline is empty header", "\n", "\n"],
  ["data row equal to header kept once", "a,b\na,b\nx\na,b\n", "a,b\na,b\nx\n"],
  ["whole lines: spaces matter, no trim", "h\na \na\na \n", "h\na \na\n"],
  ["whole lines: quoted commas not parsed", 'h\n"a,b"\n"a,b"\n', 'h\n"a,b"\n'],
  ["all rows identical", "h\nx\nx\nx\nx\n", "h\nx\n"],
];

for (const [name, input, expected] of cases) {
  check(`main.mjs: ${name}`, runMjs(input), expected);
  check(`main.ts stdin: ${name}`, runTsStdin(input), expected);
}

// Multiple files /input -> /output, non-.in ignored, output dir created.
{
  const root = mkdtempSync(join(tmpdir(), "csv-dedupe-multi-"));
  const inDir = join(root, "input");
  const outDir = join(root, "deep", "output");
  mkdirSync(inDir);
  writeFileSync(join(inDir, "one.in"), "h\na\na\n");
  writeFileSync(join(inDir, "two.in"), "x,y\n1,2\n1,2\n3,4\n");
  writeFileSync(join(inDir, "notes.txt"), "h\na\na\n");
  execFileSync(process.execPath, [join(here, "main.mjs")], {
    env: { ...process.env, INPUT_DIR: inDir, OUTPUT_DIR: outDir },
  });
  check("multi-file: one.out", readFileSync(join(outDir, "one.out"), "utf8"), "h\na\n");
  check("multi-file: two.out", readFileSync(join(outDir, "two.out"), "utf8"), "x,y\n1,2\n3,4\n");
  check("multi-file: notes.txt ignored", String(existsSync(join(outDir, "notes.out"))), "false");
}

// main.ts file mode (INPUT_DIR with .in files beats stdin).
{
  const root = mkdtempSync(join(tmpdir(), "csv-dedupe-ts-"));
  const inDir = join(root, "input");
  const outDir = join(root, "output");
  mkdirSync(inDir);
  writeFileSync(join(inDir, "f.in"), "h\na\na\nb\n");
  execFileSync(process.execPath, [join(here, "main.ts")], {
    env: { ...process.env, INPUT_DIR: inDir, OUTPUT_DIR: outDir },
  });
  check("main.ts file mode: f.out", readFileSync(join(outDir, "f.out"), "utf8"), "h\na\nb\n");
}

// main.mjs with missing input dir exits cleanly.
{
  let code = 0;
  try {
    execFileSync(process.execPath, [join(here, "main.mjs")], {
      env: { ...process.env, INPUT_DIR: join(tmpdir(), "csv-dedupe-missing"), OUTPUT_DIR: join(tmpdir(), "csv-dedupe-missing-out") },
    });
  } catch (e) {
    code = e.status;
  }
  check("main.mjs missing /input exits 0", String(code), "0");
}

// Perf sanity: 200k data rows, 50k unique.
{
  const root = mkdtempSync(join(tmpdir(), "csv-dedupe-perf-"));
  const inDir = join(root, "input");
  const outDir = join(root, "output");
  mkdirSync(inDir);
  const rows = ["id,value"];
  for (let i = 0; i < 200000; i++) rows.push(`${i % 50000},v${i % 50000}`);
  writeFileSync(join(inDir, "big.in"), rows.join("\n") + "\n");
  const start = performance.now();
  execFileSync(process.execPath, [join(here, "main.mjs")], {
    env: { ...process.env, INPUT_DIR: inDir, OUTPUT_DIR: outDir },
  });
  const ms = performance.now() - start;
  const out = readFileSync(join(outDir, "big.out"), "utf8");
  const lineCount = out.split("\n").length - 1;
  check("perf: 200k rows -> 50001 lines out", String(lineCount), "50001");
  console.log(`perf: 200k rows deduped in ${ms.toFixed(1)} ms (incl. node startup)`);
  check("perf: under 5000 ms", String(ms < 5000), "true");
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
