import type { SkillEntry } from './dictionary';

/**
 * Split text into lowercase tokens for skill matching. Keeps tech names in one piece:
 * "C++", "C#", ".NET", "Node.js", "B.S." → "c++", "c#", ".net", "node.js", "b.s".
 * Hyphens, slashes and apostrophes split ("full-stack" → "full", "stack"), the same way
 * for aliases and for posting text, so both sides line up.
 */
export function tokenize(text: string): string[] {
    return text.toLowerCase().match(/\.?[a-z0-9+#]+(?:\.[a-z0-9+#]+)*/g) ?? [];
}

interface Pattern {
    tokens: string[];
    entry: SkillEntry;
}

export interface SkillMatcher {
    /** Every skill found in `text`, with how many times it appears. */
    match(text: string): Map<SkillEntry, number>;
    /** True if `text` contains any skill. */
    contains(text: string): boolean;
    byTerm(term: string): SkillEntry | undefined;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds a matcher over thousands of skills. Aliases are indexed by their first token,
 * so matching walks the text once and only compares aliases that could start at each
 * word, instead of running one regex per skill. Longest alias wins at each position
 * ("react native" over "react"), and matches don't overlap.
 */
export function createMatcher(entries: SkillEntry[]): SkillMatcher {
    const index = new Map<string, Pattern[]>();
    const byTerm = new Map<string, SkillEntry>();
    const exact: { entry: SkillEntry; re: RegExp }[] = [];

    for (const entry of entries) {
        if (!byTerm.has(entry.term)) byTerm.set(entry.term, entry);
        for (const alias of entry.aliases) {
            const tokens = tokenize(alias);
            if (tokens.length === 0) continue;
            const list = index.get(tokens[0]!) ?? [];
            list.push({ tokens, entry });
            index.set(tokens[0]!, list);
        }
        // Case-sensitive aliases for words that are ambiguous in lowercase ("Go")
        if (entry.exactAliases?.length) {
            const alternation = entry.exactAliases.map(escapeRegex).join('|');
            exact.push({ entry, re: new RegExp(`(?<![\\w+#.])(?:${alternation})(?![\\w+#])`, 'g') });
        }
    }
    for (const list of index.values()) list.sort((a, b) => b.tokens.length - a.tokens.length);

    function match(text: string): Map<SkillEntry, number> {
        const found = new Map<SkillEntry, number>();
        const add = (entry: SkillEntry, n = 1) => found.set(entry, (found.get(entry) ?? 0) + n);
        const tokens = tokenize(text);

        for (let i = 0; i < tokens.length;) {
            const candidates = index.get(tokens[i]!);
            const hit = candidates?.find(p => p.tokens.every((t, k) => tokens[i + k] === t));
            if (hit) {
                add(hit.entry);
                i += hit.tokens.length;
            } else {
                i++;
            }
        }
        for (const { entry, re } of exact) {
            const n = text.match(re)?.length ?? 0;
            if (n > 0) add(entry, n);
        }
        return found;
    }

    return {
        match,
        contains: text => match(text).size > 0,
        byTerm: term => byTerm.get(term),
    };
}
