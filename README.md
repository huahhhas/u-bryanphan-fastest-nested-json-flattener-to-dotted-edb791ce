# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/huahhhas/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/huahhhas/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

`main.ts` (Node.js 22, standard library only) reads a JSON array of objects
from `/input/<id>.in` and writes a deterministic CSV table to
`/output/<id>.out`: nested plain objects flatten to dotted column names
(`a.b.c`), arrays stay compact JSON strings, null/missing fields are empty
cells, columns sort in JavaScript's default string order, and fields are
quoted only when they hold a comma, quote, LF or CR. Least CPU time wins.

## How it is fast

- One `JSON.parse` of the whole input (a hand-written scanner benchmarked slower).
- A path trie of null-prototype objects caches each key path's dotted name
  and column index, so repeated shapes across rows never rebuild or re-hash
  `a.b.c` strings — while a dotted key and the same nested path still share
  one column.
- Rows are stored as flat `[columnIndex, text]` pairs; wide sparse rows are
  emitted by sorting their few pairs and gap-filling commas instead of
  building a dense array per row.
- Output is built as one concatenated string and written once.

Verified byte-identical on all five public examples from the bounty kit,
plus edge-case stress tests (empty input, no columns, `__proto__` /
`constructor` keys, dotted-key collisions, emoji/UTF-16 sort order,
escapes, deep nesting, random fuzz against a reference implementation).
