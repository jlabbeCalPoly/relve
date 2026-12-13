// Converts ESCO's skills CSV (skills_en.csv) into the compact skill list the
// extension ships with. Self-contained (type imports only) so the Node import
// script can run it directly: scripts/import-esco.ts.
//
// ESCO © European Union, reused under Commission Decision 2011/833/EU.

/** One skill in the generated data file. Short keys keep the file small. */
export interface CompactSkill {
    /** Term shown in the UI (ESCO's preferred label, cleaned). */
    t: string;
    /** Category: 'hard' or 'soft'. */
    c: 'hard' | 'soft';
    /** Lowercase aliases to match, including the term itself. */
    a: string[];
}

export interface EscoConvertOptions {
    /** Skip labels longer than this many words; long ESCO labels almost never appear verbatim. */
    maxWords?: number;
}

export interface EscoConvertResult {
    skills: CompactSkill[];
    stats: { rows: number; kept: number; skippedStatus: number; skippedLong: number; skippedGeneric: number };
}

/**
 * Single words that ESCO lists as skills but that are too common in job postings
 * to mean anything on their own. Tune this after looking at real matches.
 */
export const GENERIC_SINGLE_WORDS = new Set([
    'design', 'management', 'planning', 'research', 'teaching', 'writing', 'reading',
    'listening', 'speaking', 'support', 'service', 'services', 'quality', 'administration',
    'production', 'operations', 'business', 'technology', 'engineering', 'science', 'law',
    'art', 'arts', 'music', 'health', 'care', 'travel', 'sport', 'sports', 'history',
    'mathematics', 'statistics', 'economics', 'finance', 'products', 'materials', 'tools',
]);

const LABEL_STOP_WORDS = new Set(['and', 'or', 'of', 'the', 'a', 'an', 'to', 'for', 'in', 'on', 'with', 'use', 'using']);

/** Minimal RFC 4180 CSV parser: quoted fields, "" escapes, newlines inside quotes, CRLF. */
export function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            row.push(field); field = '';
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(field); field = '';
            rows.push(row); row = [];
        } else {
            field += ch;
        }
    }
    if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(cell => cell.trim() !== ''));
}

/** "Python (computer programming)" → "Python"; trims and collapses spaces. */
export function cleanLabel(label: string): string {
    return label.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);
const stem = (w: string) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w);
const meaningful = (s: string) => words(s).filter(w => w.length >= 3 && !LABEL_STOP_WORDS.has(w)).map(stem);

/**
 * ESCO alternative labels are noisy: JavaScript's include "Mocha" (a different tool)
 * and "Escript". Keep an alternative only if it shares a word (or word stem) with the
 * preferred label: "Server-side JavaScript", "JavaScripts", "teamwork" for "work in teams".
 */
export function isRelatedAlias(preferred: string, alt: string): boolean {
    const pref = meaningful(preferred);
    const altWords = meaningful(alt);
    const related = (a: string, p: string) =>
        a === p || (Math.min(a.length, p.length) >= 4 && (a.includes(p) || p.includes(a)));
    return altWords.some(a => pref.some(p => related(a, p)));
}

export function convertEsco(csv: string, options: EscoConvertOptions = {}): EscoConvertResult {
    const maxWords = options.maxWords ?? 4;
    const [header, ...rows] = parseCsv(csv);
    if (!header) throw new Error('ESCO CSV is empty.');

    const col = (name: string) => header.findIndex(h => h.trim() === name);
    const iPref = col('preferredLabel');
    const iAlt = col('altLabels');
    const iType = col('skillType');
    const iReuse = col('reuseLevel');
    const iStatus = col('status');
    if (iPref < 0 || iAlt < 0) {
        throw new Error(`Not an ESCO skills file: expected "preferredLabel" and "altLabels" columns, got: ${header.join(', ')}`);
    }

    const stats = { rows: rows.length, kept: 0, skippedStatus: 0, skippedLong: 0, skippedGeneric: 0 };
    const skills: CompactSkill[] = [];

    for (const row of rows) {
        const status = iStatus >= 0 ? (row[iStatus] ?? '').trim() : 'released';
        if (status && status !== 'released') { stats.skippedStatus++; continue; }

        const term = cleanLabel(row[iPref] ?? '');
        if (!term) continue;
        if (words(term).length > maxWords) { stats.skippedLong++; continue; }

        const candidates = [term, ...(row[iAlt] ?? '').split(/\r?\n|\|/).map(cleanLabel)];
        const kept = candidates
            .filter(a => a && words(a).length <= maxWords)
            .filter(a => a === term || isRelatedAlias(term, a))
            .filter(a => !(words(a).length === 1 && GENERIC_SINGLE_WORDS.has(a.toLowerCase())));
        const aliases = [...new Set(kept.map(a => a.toLowerCase()))];

        if (aliases.length === 0) { stats.skippedGeneric++; continue; }
        // If the preferred label itself was too generic ("design"), name the skill
        // after its first specific alias ("design principles")
        const displayTerm = kept.includes(term) ? term : kept[0]!;

        const reuse = iReuse >= 0 ? (row[iReuse] ?? '').toLowerCase() : '';
        const type = iType >= 0 ? (row[iType] ?? '').toLowerCase() : '';
        // Transversal = applies across jobs (teamwork, communication): our "soft" skills
        const category: CompactSkill['c'] = reuse.includes('transversal') && !type.includes('knowledge') ? 'soft' : 'hard';

        skills.push({ t: displayTerm, c: category, a: aliases });
        stats.kept++;
    }

    skills.sort((x, y) => x.t.localeCompare(y.t));
    return { skills, stats };
}
