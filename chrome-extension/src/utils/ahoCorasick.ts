import type { Token, Pattern, Match } from "../definitions/types";

/**
 * Words like c++, c#, node.js, .net, 3d. Hyphens, slashes and spaces separate words,
 * so "real-time" and "real time" are the same pattern.
 * 
 * 1) \.? means that the word can have a leading optional dot
 * 2) [a-z0-9] means that the following character must either be a letter or digit
 * 3) [a-z0-9+#]* means that there can be any number of letters, digits, + or #
 * 4) (?:\.[a-z0-9+#]+)* means a dot followed by any variation of of letters, digits, + or #.
 * 5) g finds every match in the text
 */
const TOKEN = /\.?[a-z0-9][a-z0-9+#]*(?:\.[a-z0-9+#]+)*/gi;

export function tokenize(text: string): Token[] {
    return [...text.matchAll(TOKEN)].map(m => ({
        text: m[0], lower: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length,
    }));
}

/**
 * Aho–Corasick over words instead of characters.
 * Build once, then one pass over the tokens finds every pattern, however many there are.
 */
export class WordMatcher<T> {
    private next: Map<string, number>[] = [new Map()];
    private fail: number[] = [0];
    private out: number[][] = [[]];       // pattern ids that end at this node (including via fail links)
    private patterns: (Pattern<T> & { words: string[] })[] = [];

    constructor(patterns: Pattern<T>[]) {
        for (const p of patterns) {
            this.add(p);
        }
        this.link();
    }

    private add(p: Pattern<T>) {
        const words = tokenize(p.phrase).map(t => t.lower);
        if (words.length === 0) {
            return;
        }
        let node = 0;
        for (const w of words) {
            let child = this.next[node]!.get(w);
            if (child === undefined) {
                child = this.next.length;
                this.next.push(new Map()); this.fail.push(0); this.out.push([]);
                this.next[node]!.set(w, child);
            }
            node = child;
        }
        this.out[node]!.push(this.patterns.length);
        this.patterns.push({ ...p, words });
    }

    /** 
     * Breadth-first: each node's fail link is the longest proper suffix that is also in the trie. 
     * */
    private link() {
        const queue: number[] = [];
        for (const child of this.next[0]!.values()) queue.push(child);  // depth 1 fails to the root
        for (let q = 0; q < queue.length; q++) {         // index instead of shift(): shift is O(n)
            const node = queue[q]!;
            for (const [word, child] of this.next[node]!) {
                let f = this.fail[node]!;
                while (f !== 0 && !this.next[f]!.has(word)) f = this.fail[f]!;
                const target = this.next[f]!.get(word);
                this.fail[child] = target !== undefined && target !== child ? target : 0;
                // Patterns that end at the fail target also end here ("sql server" contains "server")
                this.out[child]!.push(...this.out[this.fail[child]!]!);
                queue.push(child);
            }
        }
    }

    /** Every match, overlapping ones included. */
    findAll(tokens: Token[]): Match<T>[] {
        const found: Match<T>[] = [];
        let node = 0;
        tokens.forEach((token, i) => {
            while (node !== 0 && !this.next[node]!.has(token.lower)) node = this.fail[node]!;
            node = this.next[node]!.get(token.lower) ?? 0;
            for (const id of this.out[node]!) {
                const p = this.patterns[id]!;
                const start = i - p.words.length + 1;
                if (p.exact && !sameCase(tokens, start, i + 1, p.phrase)) {
                    continue;
                }
                found.push({ value: p.value, phrase: p.phrase, start, end: i + 1 });
            }
        });
        return found;
    }

    /** Longest match wins where matches overlap: "Microsoft SQL Server" beats "SQL" and "Server". */
    find(tokens: Token[]): Match<T>[] {
        const all = this.findAll(tokens).sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
        const kept: Match<T>[] = [];
        let covered = 0;
        for (const m of all) if (m.start >= covered) { kept.push(m); covered = m.end; }
        return kept;
    }
}

const sameCase = (tokens: Token[], start: number, end: number, phrase: string) =>
    tokens.slice(start, end).map(t => t.text).join(' ') === tokenize(phrase).map(t => t.text).join(' ');