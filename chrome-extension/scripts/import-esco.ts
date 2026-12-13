// Turns ESCO's skills CSV into src/utils/keywords/data/esco-skills.json.
//
// 1. Download the ESCO dataset (CSV, English) from https://esco.ec.europa.eu/en/use-esco/download
// 2. Unzip it and find skills_en.csv
// 3. npm run import:esco -- /path/to/skills_en.csv
//
// Runs with Node's built-in TypeScript support (Node 23.6+), no extra packages.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { convertEsco } from '../src/utils/keywords/esco.ts';

const input = process.argv[2];
if (!input) {
    console.error('Usage: npm run import:esco -- /path/to/skills_en.csv');
    process.exit(1);
}

const output = resolve(import.meta.dirname, '../src/utils/keywords/data/esco-skills.json');
const { skills, stats } = convertEsco(readFileSync(input, 'utf8'));

mkdirSync(dirname(output), { recursive: true });
// One skill per line: small file, readable diffs when you re-import a new ESCO version
writeFileSync(output, `[\n${skills.map(s => JSON.stringify(s)).join(',\n')}\n]\n`);

const soft = skills.filter(s => s.c === 'soft').length;
console.log(`Read ${stats.rows} ESCO skills → kept ${stats.kept} (${soft} soft, ${stats.kept - soft} hard)`);
console.log(`Skipped: ${stats.skippedStatus} not released, ${stats.skippedLong} too long, ${stats.skippedGeneric} too generic`);
console.log(`Wrote ${output}`);
