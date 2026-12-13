// The full skill list = hand-written dictionary + ESCO.
//
// The hand-written list (dictionary.ts) wins wherever they overlap: it has the
// categories (tool / domain / cert…), short aliases ("k8s") and case rules ("Go")
// that ESCO lacks. ESCO adds breadth across industries.
//
// ESCO data: run `npm run import:esco -- path/to/skills_en.csv` to (re)generate
// data/esco-skills.json. ESCO © European Union, reused under Commission Decision 2011/833/EU.

import { SKILLS, type SkillEntry } from './dictionary';
import type { CompactSkill } from './esco';
import { createMatcher, tokenize } from './match';
import escoData from './data/esco-skills.json';
import { wordShare } from './distinctive';

const normalize = (s: string) => tokenize(s).join(' ');

/**
 * ESCO single-word aliases that are everyday words in job postings ("plan", "lead",
 * "report") would match almost every posting. A single word is kept only if it's
 * uncommon across postings: up to 5% when it's the skill's own name ("logistics"),
 * up to 1% when it's just an alias ("clean" for "perform cleaning duties").
 * Real skills this drops belong in dictionary.ts.
 */
export const MAX_SHARE_SKILL_NAME = 0.05;
export const MAX_SHARE_ALIAS = 0.01;

const isEverydayWord = (alias: string, skillName: string) =>
    !alias.includes(' ')
    && wordShare(alias) > (alias === skillName ? MAX_SHARE_SKILL_NAME : MAX_SHARE_ALIAS);

/**
 * Curated entries first; ESCO entries only where they don't collide with anything
 * before them, and without aliases that are everyday words.
 */
export function mergeSkills(
    curated: SkillEntry[],
    esco: CompactSkill[],
    isCommon: (alias: string, skillName: string) => boolean = isEverydayWord,
): SkillEntry[] {
    const claimed = new Set<string>();
    const claim = (s: string) => claimed.add(normalize(s));

    const merged: SkillEntry[] = curated.map(entry => ({ ...entry, source: 'curated' as const }));
    for (const entry of curated) {
        claim(entry.term);
        entry.aliases.forEach(claim);
    }

    for (const skill of esco) {
        if (claimed.has(normalize(skill.t))) continue;           // e.g. ESCO "JavaScript": curated covers it
        const name = normalize(skill.t);
        const aliases = skill.a.filter(a => !claimed.has(normalize(a)) && !isCommon(normalize(a), name));
        if (aliases.length === 0) continue;

        claim(skill.t);
        aliases.forEach(claim);
        merged.push({ term: skill.t, category: skill.c, aliases, source: 'esco' });
    }
    return merged;
}

export const ALL_SKILLS: SkillEntry[] = mergeSkills(SKILLS, escoData as CompactSkill[]);

const matcher = createMatcher(ALL_SKILLS);

export const matchSkills = matcher.match;
export const containsSkill = matcher.contains;
export const skillByTerm = matcher.byTerm;
