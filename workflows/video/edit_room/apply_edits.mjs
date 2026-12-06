// node edit_room/apply_edits.mjs <project.json> <ops.json> <out.json>
// ops.json = the saved db doc {base, ops, cursor}; replays ops.slice(0, cursor) onto the project. Exits 2 if the project is not the doc's base.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { applyOp } from './editor/ops.js';

const [projFile, opsFile, outFile] = process.argv.slice(2);
const bytes = readFileSync(projFile);
const doc = JSON.parse(readFileSync(opsFile, 'utf8'));
const sha = createHash('sha1').update(bytes).digest('hex');
if (sha !== doc.base) {
  console.error(`base mismatch: project sha1 ${sha} != ${doc.base}`);
  process.exit(2);
}
const project = JSON.parse(bytes.toString('utf8'));
const ops = doc.ops.slice(0, doc.cursor ?? doc.ops.length);
for (const op of ops) applyOp(project, op);
writeFileSync(outFile, JSON.stringify(project));
console.log(`applied ${ops.length} ops -> ${outFile}`);
