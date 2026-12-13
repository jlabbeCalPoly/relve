import { containsSkill } from './skills';

// Words that never appear in a meaningful phrase. Includes job-posting filler.
const STOP_WORDS = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'for', 'from', 'has', 'have', 'in',
    'into', 'is', 'it', 'its', 'of', 'on', 'or', 'our', 'so', 'than', 'that', 'the', 'their',
    'them', 'they', 'this', 'to', 'up', 'us', 'we', 'what', 'when', 'where', 'which', 'while',
    'who', 'will', 'with', 'you', 'your', "you'll", "we're", 'all', 'any', 'more', 'most',
    'other', 'such', 'very', 'also', 'how', 'make', 'makes', 'across', 'about', 'like', 'well',
    'experience', 'ability', 'strong', 'work', 'working', 'role', 'team', 'teams', 'including',
    'help', 'build', 'building', 'new', 'one', 'every', 'each', 'both', 'through', 'over',
    'deep', 'great', 'high', 'end', 'want', 'way', 'ways', 'real', 'still', 'used',
    'around', 'people', 'world', 'everyone', 'million', 'millions', 'billion', 'billions',
    // Location and work-arrangement words
    'area', 'metropolitan', 'based', 'located', 'location', 'remote', 'hybrid', 'office', 'relocate',
]);

const tokenize = (text: string) =>
    (text.toLowerCase().match(/[a-z0-9][a-z0-9+#'-]*/g) ?? []).map(t => t.replace(/['-]+$/, ''));

/**
 * Two- and three-word phrases that repeat across the given texts ("repetition is a
 * signal"). Phrases containing a dictionary skill are skipped: the dictionary already
 * covers them.
 */
export function findRepeatedPhrases(texts: string[], minCount = 2, limit = 8): { phrase: string; count: number }[] {
    const counts = new Map<string, number>();

    // Phrases never cross punctuation: "harness, model behavior" must not give "harness model"
    const chunks = texts.flatMap(text => text.split(/[,;:.!?()/"–—]+/));

    for (const chunk of chunks) {
        const tokens = tokenize(chunk);
        for (const n of [2, 3]) {
            for (let i = 0; i + n <= tokens.length; i++) {
                const words = tokens.slice(i, i + n);
                // No filler anywhere: drops "revenue and account", "insights to assess"
                if (words.some(w => STOP_WORDS.has(w))) continue;
                if (words.some(w => w.length < 2 || /^\d+$/.test(w))) continue;
                const phrase = words.join(' ');
                counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
            }
        }
    }

    const repeated = [...counts]
        .filter(([phrase, count]) => count >= minCount && !containsSkill(phrase))
        .map(([phrase, count]) => ({ phrase, count }));

    // Drop "agent harness" if "core agent harness" appears just as often
    const kept = repeated.filter(({ phrase, count }) =>
        !repeated.some(o => o.phrase !== phrase && o.count === count && o.phrase.includes(phrase)));

    return kept
        .sort((a, b) => b.count - a.count || b.phrase.length - a.phrase.length)
        .slice(0, limit);
}
