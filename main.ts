// Fastest Nested JSON Flattener to Dotted CSV
//
// Strategy (benchmarked against sparse-cell, two-pass and plain column-map
// variants on practice + synthetic log/wide/arrays/deep/text/numbers/users
// data; this design was fastest overall):
// - One JSON.parse of the whole input (a hand scanner was slower).
// - A path trie of null-prototype objects caches each key path's dotted
//   column name and provisional column index, so repeated shapes across
//   rows never rebuild or re-hash "a.b.c" strings. A dotted key and the
//   same nested path still share one column via the name map.
// - Each row's cells are stored as flat [columnIndex, text] pairs.
// - Column names sort with JavaScript's default string order; rows are
//   then emitted either as a dense array join, or, when a row fills few
//   of many columns, by sorting its pairs and gap-filling with commas.
// - Output is built as one concatenated string and written once.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.argv[2] || '/input';
const outDir = process.argv[3] || '/output';
const file = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

const NEEDS_QUOTE = /[",\n\r]/;
function quote(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return '"' + s.replaceAll('"', '""') + '"';
}
// An array's JSON text holds no literal LF/CR; only quotes or commas can
// force CSV quoting, and a quote inside always forces it.
function quoteArray(v) {
  const t = JSON.stringify(v);
  if (t.indexOf('"') >= 0) return '"' + t.replaceAll('"', '""') + '"';
  if (t.indexOf(',') >= 0) return '"' + t + '"';
  return t;
}

const root = Object.create(null); // trie node: key -> [dottedName, colIdx, childNode]
const colByName = Object.create(null);
const colNames = [];
const outRows = new Array(rows.length);

function columnOf(entry) {
  let idx = colByName[entry[0]];
  if (idx === undefined) {
    idx = colNames.length;
    colByName[entry[0]] = idx;
    colNames.push(entry[0]);
  }
  entry[1] = idx;
  return idx;
}

function walk(obj, node, prefix, cells) {
  for (const key in obj) {
    const v = obj[key];
    let entry = node[key];
    if (entry === undefined) {
      entry = [prefix === '' ? key : prefix + '.' + key, -1, null];
      node[key] = entry;
    }
    if (typeof v === 'object' && v !== null) {
      if (Array.isArray(v)) {
        cells.push(entry[1] < 0 ? columnOf(entry) : entry[1], quoteArray(v));
      } else {
        if (entry[2] === null) entry[2] = Object.create(null);
        walk(v, entry[2], entry[0], cells);
      }
    } else {
      cells.push(
        entry[1] < 0 ? columnOf(entry) : entry[1],
        v === null ? '' : typeof v === 'string' ? quote(v) : String(v),
      );
    }
  }
}

for (let i = 0; i < rows.length; i++) {
  const cells = [];
  walk(rows[i], root, '', cells);
  outRows[i] = cells;
}

const order = colNames.slice().sort(); // JS default order: UTF-16 code units
const nCols = order.length;
const remap = new Array(nCols); // provisional index -> sorted position
for (let i = 0; i < nCols; i++) remap[colByName[order[i]]] = i;

let out = order.map(quote).join(',') + '\n';
for (let i = 0; i < outRows.length; i++) {
  const cells = outRows[i];
  if (cells.length * 2 < nCols) {
    // Sparse row in a wide table: sort its pairs by sorted position
    // (insertion sort; few pairs) and gap-fill the empty cells.
    const m = cells.length / 2;
    if (m === 0) {
      out += ','.repeat(nCols - 1) + '\n';
      continue;
    }
    const pos = new Array(m);
    const val = new Array(m);
    for (let j = 0; j < m; j++) {
      pos[j] = remap[cells[j * 2]];
      val[j] = cells[j * 2 + 1];
    }
    for (let a = 1; a < m; a++) {
      const p = pos[a];
      const v = val[a];
      let b = a - 1;
      while (b >= 0 && pos[b] > p) {
        pos[b + 1] = pos[b];
        val[b + 1] = val[b];
        b--;
      }
      pos[b + 1] = p;
      val[b + 1] = v;
    }
    let line = ','.repeat(pos[0]) + val[0];
    for (let j = 1; j < m; j++) line += ','.repeat(pos[j] - pos[j - 1]) + val[j];
    if (pos[m - 1] < nCols - 1) line += ','.repeat(nCols - 1 - pos[m - 1]);
    out += line + '\n';
  } else {
    const line = new Array(nCols);
    for (let j = 0; j < cells.length; j += 2) line[remap[cells[j]]] = cells[j + 1];
    out += line.join(',') + '\n';
  }
}

writeFileSync(outDir + '/' + file.replace(/\.in$/, '.out'), out);
