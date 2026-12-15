// Isobe et al. (2021), doi:10.1186/s43591-021-00013-z, Additional file 3.
// Extract Level3pmR1.csv, then run: node tools/build-months.mjs path/to/Level3pmR1.csv
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const raw=await readFile(process.argv[2]);
assert.equal(createHash("sha256").update(raw).digest("hex"),"97c9f9e3f0433894417bc2bc1b348e20fe8cfb1a9e927e8fe40cc6f77839ac91");
const rows=raw.toString().trim().split(/\r?\n/).slice(2);
assert.equal(rows.length,72*90);
const months=Array.from({length:12},()=>Buffer.alloc(rows.length*2));
rows.forEach((row,i)=>{
  const [lon,lat,...values]=row.split(",").map(Number);
  assert.equal(lon,(i%72)*5-177.5);
  assert.equal(lat,Math.floor(i/72)*2-89);
  assert.equal(values.length,12);
  const k=(89-Math.floor(i/72))*72+i%72;
  values.forEach((v,m)=>{
    const n=Math.round(1000*v);
    assert.ok(v===-9999||(n>=0&&n<65535&&n/1000===v));
    months[m].writeUInt16LE(v===-9999?65535:n,2*k);
  });
});
const out=months.map(buf=>buf.toString("base64"));
const header="// Isobe et al. (2021), Level 3pm R1, CC BY 4.0. See README and tools/build-months.mjs.\n";
await writeFile(new URL("../geo/months.js",import.meta.url),header+"window.OSMonths="+JSON.stringify(out)+";\n");
