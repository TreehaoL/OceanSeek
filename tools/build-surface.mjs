/**
 * Node.js 22+, from the OceanSeek root:
 *   node tools/build-surface.mjs
 *   node --use-env-proxy tools/build-surface.mjs  (Node.js 24.5+ with HTTPS_PROXY)
 *   node tools/build-surface.mjs --cache ../.checks/noaa
 * Cache files: surface-PS.json and surface-CS.json (complete ArcGIS query results).
 * Load geo/surface-data.js as a classic script before reading window.OSSurface.
 *
 * Nyadjro et al. (2025), NOAA NCEI Global Marine Microplastics Harmonized
 * Database, accession 0306475. Subset: Ocean Surface, PS + CS, all years.
 * https://doi.org/10.25921/v8gj-k896
 * https://www.ncei.noaa.gov/products/microplastics/help
 * CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
 * https://catalog.data.gov/dataset/the-noaa-ncei-global-marine-microplastics-harmonized-database-during-1972-04-20-to-present
 */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: { cache } } = parseArgs({ options: { cache: { type: 'string' } } });
const layers = {
  PS: 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/Ocean_Surface_Microplastics_(PS)/FeatureServer/0/query',
  CS: 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/Ocean_Surface_Microplastics_(CS)/FeatureServer/0/query',
};
const outFields = [
  'ObjectId', 'UniqueID', 'Date__MM_DD_YYYY_', 'Latitude__degree_', 'Longitude_degree_',
  'Microplastics_measurement', 'Unit', 'Medium', 'Study_Type', 'Short_Reference', 'NCEI_Accession_No',
].join(',');

async function query(group, params) {
  const url = new URL(layers[group]);
  url.search = new URLSearchParams({ where: '1=1', f: 'json', ...params });
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`${group}: HTTP ${response.status}`);
  const result = await response.json();
  if (result.error) throw new Error(JSON.stringify(result.error));
  return result;
}

async function loadLayer(group) {
  if (cache) {
    const path = join(cache, `surface-${group}.json`);
    const data = JSON.parse(await readFile(path, 'utf8'));
    assert(!data.exceededTransferLimit && data.features?.length, `Incomplete cache: ${path}`);
    return data.features;
  }
  const { count } = await query(group, { returnCountOnly: true });
  assert(Number.isSafeInteger(count) && count > 0, `Invalid count for ${group}`);
  const records = [];
  while (records.length < count) {
    const page = await query(group, {
      outFields, returnGeometry: false, orderByFields: 'ObjectId',
      resultType: 'standard', resultRecordCount: 16000, resultOffset: records.length,
    });
    assert(page.features?.length, `Empty ${group} page at ${records.length}`);
    for (const feature of page.features) records.push(feature);
  }
  assert.equal(records.length, count);
  return records;
}

const rows = [];
const sourceIds = new Map();
const seen = new Set();
const built = new Date().toISOString().slice(0, 10);
const currentYear = Number(built.slice(0, 4));
for (const group of Object.keys(layers)) {
  const features = await loadLayer(group);
  console.log(group, features.length);
  for (const { attributes: a } of features) {
    const { UniqueID: id, Latitude__degree_: lat, Longitude_degree_: lon,
      Microplastics_measurement: conc, Date__MM_DD_YYYY_: date } = a;
    assert.equal(a.Study_Type, group === 'PS' ? 'Professional Science' : 'Citizen Science');
    assert.equal(a.Medium, 'Ocean water');
    assert.equal(a.Unit, 'pieces/m3');
    assert(Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180, id);
    assert(Number.isFinite(conc) && conc >= 0 && Number.isSafeInteger(date), id);
    const year = new Date(date).getUTCFullYear();
    assert(year >= 1972 && year <= currentYear, id);

    const accession = String(a.NCEI_Accession_No).padStart(7, '0');
    assert(id.startsWith(accession + '-') && !seen.has(id), `Invalid or repeated ID: ${id}`);
    seen.add(id);
    let reference = a.Short_Reference.trim().replace(/\s+/gu, ' ');
    // The source exports a question mark for the hyphen (doi:10.1038/s41598-021-85939-3).
    if (accession === '0276018') reference = reference.replace('Alfaro?', 'Alfaro-');
    assert(reference && !/[<>]/u.test(reference), id);
    const source = `${reference} (NCEI ${accession})`;
    if (!sourceIds.has(source)) sourceIds.set(source, sourceIds.size);
    // Co-located samples and measured zeros are separate observations. Round only coordinates.
    rows.push([+lat.toFixed(5), +lon.toFixed(5), conc, year, sourceIds.get(source)]);
  }
}

const sources = [...sourceIds.keys()];
const output = new URL('../geo/surface-data.js', import.meta.url);
const header = `// NOAA NCEI 0306475, Ocean Surface PS + CS. CC0 1.0. https://doi.org/10.25921/v8gj-k896
// Built ${built} by tools/build-surface.mjs. Rows: lat, lon, pieces/m3, sample year (UTC), source index.
`;
const js = `${header}window.OSSurface=${JSON.stringify({ sources, rows })};\n`;
await writeFile(output, js);
console.log(`${rows.length} rows, ${sources.length} references, ${Buffer.byteLength(js)} bytes`);
