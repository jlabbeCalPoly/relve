// Builds src/utils/keywords/data/word-stats.json: how many job postings each common
// word appears in. The extension uses it to tell filler ("experience", "team": in
// most postings) from distinctive words ("warranty", "spares": in very few).
//
// npm run build:word-stats
//
// Reads public job-board APIs (the same data the companies' job pages show). Only
// counts are kept, never the postings themselves.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { wordTokens, type WordStats } from '../src/utils/keywords/words.ts';

// A mix of companies and industries. Add boards to broaden the stats.
const BOARDS: { kind: 'greenhouse' | 'ashby' | 'lever'; name: string }[] = [
    { kind: 'greenhouse', name: 'discord' },
    { kind: 'greenhouse', name: 'cloudflare' },
    { kind: 'greenhouse', name: 'figma' },
    { kind: 'greenhouse', name: 'robinhood' },
    { kind: 'greenhouse', name: 'databricks' },
    { kind: 'greenhouse', name: 'duolingo' },
    { kind: 'greenhouse', name: 'stripe' },
    { kind: 'greenhouse', name: 'airbnb' },
    { kind: 'greenhouse', name: 'peloton' },
    { kind: 'ashby', name: 'openai' },
    { kind: 'ashby', name: 'ramp' },
    { kind: 'ashby', name: 'notion' },
    { kind: 'lever', name: 'palantir' },
];

/** Cap per board so one big company doesn't dominate the stats. */
const MAX_PER_BOARD = 200;
/** Keep words that appear in at least this share of postings; rarer words are "distinctive". */
const MIN_SHARE = 0.005;

const decodeEntities = (s: string) => s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const htmlToText = (html: string) => decodeEntities(decodeEntities(html).replace(/<[^>]+>/g, ' '));

async function fetchJson(url: string): Promise<unknown> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.json();
}

async function postingsFor(board: (typeof BOARDS)[number]): Promise<string[]> {
    if (board.kind === 'greenhouse') {
        const data = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${board.name}/jobs?content=true`) as
            { jobs: { content?: string }[] };
        return data.jobs.map(j => htmlToText(j.content ?? ''));
    }
    if (board.kind === 'ashby') {
        const data = await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${board.name}`) as
            { jobs: { descriptionPlain?: string }[] };
        return data.jobs.map(j => j.descriptionPlain ?? '');
    }
    const data = await fetchJson(`https://api.lever.co/v0/postings/${board.name}?mode=json`) as
        { descriptionPlain?: string; additionalPlain?: string; lists?: { text?: string; content?: string }[] }[];
    return data.map(j => [
        j.descriptionPlain ?? '',
        ...(j.lists ?? []).map(l => `${l.text ?? ''} ${htmlToText(l.content ?? '')}`),
        j.additionalPlain ?? '',
    ].join(' '));
}

const df = new Map<string, number>();
let docs = 0;

for (const board of BOARDS) {
    try {
        const postings = (await postingsFor(board)).filter(t => t.trim().length > 200).slice(0, MAX_PER_BOARD);
        for (const text of postings) {
            for (const word of new Set(wordTokens(text))) df.set(word, (df.get(word) ?? 0) + 1);
        }
        docs += postings.length;
        console.log(`${board.kind}/${board.name}: ${postings.length} postings`);
    } catch (err) {
        console.warn(`${board.kind}/${board.name}: skipped (${(err as Error).message})`);
    }
}

if (docs === 0) throw new Error('No postings fetched; check your connection.');

const minDocs = Math.max(2, Math.ceil(docs * MIN_SHARE));
const common = [...df].filter(([, n]) => n >= minDocs).sort((a, b) => b[1] - a[1]);
const stats: WordStats = { docs, df: Object.fromEntries(common) };

const output = resolve(import.meta.dirname, '../src/utils/keywords/data/word-stats.json');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(stats) + '\n');
console.log(`${docs} postings, ${df.size} distinct words → kept ${common.length} common words (in ≥ ${minDocs} postings)`);
console.log(`Wrote ${output}`);
