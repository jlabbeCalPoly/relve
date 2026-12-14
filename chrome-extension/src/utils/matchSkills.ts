/*
 * Runs pasted text through the Aho–Corasick matcher built from the O*NET skills.
 */
import skills from '../data/skills.json';
import type { Match, TechSkill } from '../definitions/types';
import { tokenize, WordMatcher } from './ahoCorasick';
import { onetPatterns } from './formatData';

// Built on first use, then reused: building the trie is the slow part, matching is fast
let matcher: WordMatcher<TechSkill> | null = null;

export function matchSkills(text: string): Match<TechSkill>[] {
    matcher ??= new WordMatcher(onetPatterns(skills));
    return matcher.find(tokenize(text));
}
