/**
 * Small script to format the O*NET software skills JSON into a deduplicated structure suitable for the application.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import type { OnetRow } from '../src/definitions/interfaces.ts';
import { dedupe } from '../src/utils/formatData.ts';

const file = JSON.parse(readFileSync('data/software_skills.json', 'utf8'));
const rows: OnetRow[] = file.row;

writeFileSync('src/data/skills.json', JSON.stringify(dedupe(rows)));