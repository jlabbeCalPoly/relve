// Word splitting shared by the word-stats build script and the extension, so both
// count words exactly the same way. Self-contained (no imports) so Node can run it.

/** Words that carry no meaning on their own. Always filler, whatever the stats say. */
export const FILLER_WORDS = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'your', 'yours', 'our', 'ours', 'we', 'they', 'them',
    'their', 'this', 'that', 'these', 'those', 'with', 'from', 'into', 'onto', 'about', 'over', 'under',
    'have', 'has', 'had', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must', 'shall',
    'was', 'were', 'been', 'being', 'is', 'am', 'its', 'it', 'who', 'whom', 'what', 'when', 'where',
    'which', 'while', 'why', 'how', 'all', 'any', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
    'some', 'such', 'only', 'own', 'same', 'than', 'too', 'very', 'also', 'just', 'well', 'via', 'per',
    'etc', 'e.g', 'i.e', 'yet', 'out', 'off', 'across', 'within', 'without', 'through', 'throughout',
    'including', 'like', 'make', 'makes', 'made', 'get', 'gets', 'one', 'two', 'three', 'new', 'way',
]);

/**
 * Words that are rare in postings but still aren't keywords: places, and everyday
 * verbs and nouns that just happen to be uncommon ("convey", "tune", "spaces").
 */
export const NOT_KEYWORDS = new Set([
    'metropolitan', 'area', 'county', 'city', 'state', 'region', 'hybrid', 'remote', 'onsite', 'relocation',
    'convey', 'tune', 'trigger', 'triggers', 'offering', 'offerings', 'space', 'spaces', 'title', 'titles',
    'thing', 'things', 'stuff', 'lots', 'kind', 'kinds', 'sort', 'piece', 'pieces', 'bit', 'bits',
    'today', 'tomorrow', 'yesterday', 'week', 'weeks', 'month', 'months', 'year', 'years', 'day', 'days',
    'love', 'loves', 'excited', 'exciting', 'thrive', 'thrives', 'passionate', 'eager', 'curious',
    'shelf', 'loop', 'loops', 'chase', 'slip', 'sit', 'cut', 'cuts', 'twice', 'once',
]);

/**
 * Lowercase words, 3+ characters, no pure numbers. Keeps tech names whole
 * ("node.js", "c++"); splits on hyphens and apostrophes ("end-to-end" → "end", "end").
 */
export function wordTokens(text: string): string[] {
    return (text.toLowerCase().match(/[a-z][a-z0-9+#]*(?:\.[a-z0-9]+)*/g) ?? [])
        .filter(w => w.length >= 3 || /[+#]/.test(w));
}

/** Word statistics from a collection of job postings (see scripts/build-word-stats.ts). */
export interface WordStats {
    /** Number of postings counted. */
    docs: number;
    /** In how many postings each common word appears. Words not listed are rare. */
    df: Record<string, number>;
}
