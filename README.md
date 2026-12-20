# makefun-csv-dedupe-node

[![make.fun](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)
[![make.fun rank](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96/Guntursap/makefun-csv-dedupe-node/rank.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)
[![make.fun reward](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96/Guntursap/makefun-csv-dedupe-node/reward.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)

Fastest CSV dedupe sprint in Node. Stdlib only, no dependencies.

## Spec

For every `/input/<id>.in`, write `/output/<id>.out`:

- The header (first line) is emitted once, unchanged.
- Exact duplicate data rows are removed; the first occurrence is kept
  and the original order is preserved.
- Rows are compared as whole lines — no CSV parsing, no trimming.
- A single trailing empty line is ignored.
- Every output line ends with a newline (`\n`).

## Run

```sh
node main.mjs   # /input/*.in -> /output/*.out (creates /output if needed)
node main.ts    # same file mode; with no .in files, stdin -> stdout
echo $'h\na\na' | INPUT_DIR=/nonexistent node main.ts   # h / a
node test.mjs   # local test suite
```

`INPUT_DIR` / `OUTPUT_DIR` environment variables override `/input`
and `/output` (used by the tests; the judge runs without them).
`main.mjs` exits cleanly if the input directory does not exist.
`main.ts` is erasable TypeScript for Node 22+ and runs the same logic.

## Edge-case decisions

- **Data row identical to the header:** kept once. Dedupe applies
  among data rows; the header is always emitted and is not part of
  the dedupe set.
- **CRLF input:** a `\r` immediately before `\n` is treated as line
  ending, not content, so `a,b\r\n` and `a,b\n` are the same row and
  output uses `\n` only.
- **Empty lines:** an empty line in the middle is a data row and is
  deduped like any other. Only the single trailing empty line (the
  segment after a final `\n`) is ignored, so `h\na\n\n` keeps one
  empty data row.
- **No trailing newline:** accepted; output still ends with `\n`.
- **Empty file:** empty output. A lone `\n` is an empty header and
  produces `\n`. Header-only input produces the header plus `\n`.

## Complexity / leanness

One pass, `O(n)` time in input size, `O(u)` extra memory for the set
of `u` unique rows. The file is read once (`readFileSync`), split on
`\n` (no regex; `\r` stripping only runs when a `\r` is present),
deduped with a single `Set` hash lookup per row (size-growth check
instead of `has` + `add`), and joined once. Local sanity: 200,000
rows (50,000 unique) deduped in ~185 ms including Node startup.

## License

MIT
