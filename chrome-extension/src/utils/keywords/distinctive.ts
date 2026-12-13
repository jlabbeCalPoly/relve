// Distinctive words: single words that are frequent in THIS posting but rare across
// job postings in general (a TF-IDF-style score). "warranty" and "spares" stand out;
// "experience" (in 99% of postings) and "team" (94%) never do.

import statsData from './data/word-stats.json';
import { FILLER_WORDS, NOT_KEYWORDS, wordTokens, type WordStats } from './words';

export const WORD_STATS = statsData as WordStats;

export interface DistinctiveWord {
    /** Lowercase form, used as the key. */
    word: string;
    /** Most common spelling in the posting ("RMA", "Kubernetes", "warranty"). */
    display: string;
    /** Times it appears in the posting (plural folded in: "vendors" counts as "vendor"). */
    count: number;
    /** Share of job postings in general that contain the word (0–1). */
    share: number;
    /** Higher = more distinctive: count × rarity. */
    score: number;
}

export interface DistinctiveOptions {
    /** Ignore words found in more than this share of postings. */
    maxShare?: number;
    /** Minimum times a word must appear in the posting. */
    minCount?: number;
    /** Words to skip (e.g. the company name). */
    exclude?: Set<string>;
    limit?: number;
}

/** Share of postings that contain `word` (0 if it isn't in the common-word stats). */
export function wordShare(word: string, stats: WordStats = WORD_STATS): number {
    return (stats.df[word] ?? 0) / Math.max(stats.docs, 1);
}

const ORIGINAL_TOKEN = /[A-Za-z][A-Za-z0-9+#]*(?:\.[A-Za-z0-9]+)*/g;

export function findDistinctiveWords(
    texts: string[],
    options: DistinctiveOptions = {},
    stats: WordStats = WORD_STATS,
): DistinctiveWord[] {
    const { maxShare = 0.03, minCount = 2, exclude = new Set<string>(), limit = 8 } = options;

    // Count every word, and remember how it's usually spelled
    const counts = new Map<string, number>();
    const spellings = new Map<string, Map<string, number>>();
    for (const text of texts) {
        for (const original of text.match(ORIGINAL_TOKEN) ?? []) {
            const [word] = wordTokens(original);
            if (!word || word !== original.toLowerCase()) continue;
            counts.set(word, (counts.get(word) ?? 0) + 1);
            const forms = spellings.get(word) ?? new Map<string, number>();
            forms.set(original, (forms.get(original) ?? 0) + 1);
            spellings.set(word, forms);
        }
    }

    // Fold simple plurals into the singular when both appear: "vendors" → "vendor"
    for (const [word, n] of [...counts]) {
        const singular = word.endsWith('s') ? word.slice(0, -1) : null;
        if (singular && counts.has(singular)) {
            counts.set(singular, counts.get(singular)! + n);
            counts.delete(word);
        }
    }

    const results: DistinctiveWord[] = [];
    for (const [word, count] of counts) {
        if (count < minCount || FILLER_WORDS.has(word) || NOT_KEYWORDS.has(word) || exclude.has(word)) continue;
        // Verb and adverb forms are rarely keywords: "repaired", "replaced", "quickly"
        if (/^\d/.test(word) || /(ed|ly)$/.test(word)) continue;
        const share = wordShare(word, stats);
        if (share > maxShare) continue;

        const forms = [...(spellings.get(word) ?? new Map<string, number>())].sort((a, b) => b[1] - a[1]);
        const rarity = Math.log((stats.docs + 1) / ((stats.df[word] ?? 0) + 1));
        results.push({ word, display: forms[0]?.[0] ?? word, count, share, score: count * rarity });
    }

    return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** True if at least one word of the phrase is rare across postings. */
export function hasRareWord(phrase: string, maxShare = 0.08, stats: WordStats = WORD_STATS): boolean {
    return wordTokens(phrase).some(w => !FILLER_WORDS.has(w) && wordShare(w, stats) <= maxShare);
}
