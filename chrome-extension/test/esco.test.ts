import { describe, expect, it } from 'vitest';
import { cleanLabel, convertEsco, isRelatedAlias, parseCsv } from '@/utils/keywords/esco';
import { SKILLS } from '@/utils/keywords/dictionary';
import { createMatcher, tokenize } from '@/utils/keywords/match';
import { ALL_SKILLS, mergeSkills } from '@/utils/keywords/skills';
import { extractKeywords } from '@/utils/keywords';
import { fixture } from './helpers';

const sample = () => convertEsco(fixture('esco-sample.csv'));
const bySkill = (term: string) => sample().skills.find(s => s.t === term);

describe('parseCsv', () => {
    it('handles quotes, escaped quotes, commas and newlines inside fields', () => {
        expect(parseCsv('a,b\n"x, y","say ""hi""\nthere"\r\n')).toEqual([
            ['a', 'b'],
            ['x, y', 'say "hi"\nthere'],
        ]);
    });
});

describe('cleanLabel / isRelatedAlias', () => {
    it('drops parenthetical qualifiers', () => {
        expect(cleanLabel('Python (computer programming)')).toBe('Python');
    });

    it('keeps aliases that share a word with the main label, drops unrelated ones', () => {
        expect(isRelatedAlias('JavaScript', 'Server-side JavaScript')).toBe(true);
        expect(isRelatedAlias('JavaScript', 'JavaScripts')).toBe(true);
        expect(isRelatedAlias('work in teams', 'teamwork')).toBe(true);
        expect(isRelatedAlias('JavaScript', 'Mocha')).toBe(false);   // a different tool
        expect(isRelatedAlias('JavaScript', 'Escript')).toBe(false);
    });
});

describe('convertEsco', () => {
    it('keeps released, short skills and reports what it skipped', () => {
        const { stats } = sample();
        expect(stats).toMatchObject({ rows: 11, kept: 9, skippedStatus: 1, skippedLong: 1 });
    });

    it('filters noisy alternative labels', () => {
        const js = bySkill('JavaScript')!;
        expect(js.a).toContain('server-side javascript');
        expect(js.a).not.toContain('mocha');
        expect(js.a).not.toContain('csjs');
    });

    it('maps transversal skills to "soft" and everything else to "hard"', () => {
        expect(bySkill('work in teams')).toMatchObject({ c: 'soft', a: expect.arrayContaining(['teamwork']) });
        expect(bySkill('Kubernetes')?.c).toBe('hard');
    });

    it('drops single generic words, renaming the skill after a specific alias', () => {
        expect(bySkill('design')).toBeUndefined();
        expect(bySkill('design principles')?.a).toEqual(['design principles']);
    });

    it('rejects files that are not ESCO skills files', () => {
        expect(() => convertEsco('name,age\nBob,3')).toThrow(/Not an ESCO skills file/);
    });
});

describe('mergeSkills', () => {
    const merged = () => mergeSkills(SKILLS, sample().skills);

    it('lets the hand-written list win on overlaps', () => {
        const js = merged().filter(s => s.term === 'JavaScript');
        expect(js).toHaveLength(1);
        expect(js[0]!.source).toBe('curated');
        expect(js[0]!.category).toBe('tool');   // ESCO would only say "hard"
    });

    it('adds ESCO skills the hand-written list does not have', () => {
        const negotiate = merged().find(s => s.term === 'negotiate sales contracts');
        expect(negotiate).toMatchObject({ source: 'esco', category: 'hard' });
    });

    it('skips ESCO skills whose name matches a hand-written one, ignoring case', () => {
        const stakeholder = merged().filter(s => s.term.toLowerCase() === 'stakeholder management');
        expect(stakeholder).toHaveLength(1);
        expect(stakeholder[0]!.source).toBe('curated');
    });

    it('removes individual ESCO aliases already claimed by the hand-written list', () => {
        const merged2 = mergeSkills(
            [{ term: 'Roadmapping', category: 'hard', aliases: ['roadmap planning'] }],
            [{ t: 'product roadmap planning', c: 'hard', a: ['product roadmap planning', 'roadmap planning'] }],
        );
        expect(merged2[1]).toMatchObject({ term: 'product roadmap planning', aliases: ['product roadmap planning'] });
    });
});

describe('createMatcher', () => {
    const matcher = createMatcher(mergeSkills(SKILLS, sample().skills));
    const found = (text: string) => [...matcher.match(text).keys()].map(e => e.term).sort();

    it('tokenizes tech names in one piece and splits hyphens', () => {
        expect(tokenize('C++, C#, .NET, Node.js, B.S. and full-stack')).toEqual(
            ['c++', 'c#', '.net', 'node.js', 'b.s', 'and', 'full', 'stack']);
    });

    it('matches multi-word ESCO skills and curated skills in the same text', () => {
        expect(found('You will negotiate sales contracts, work in teams and write TypeScript.'))
            .toEqual(['TypeScript', 'negotiate sales contracts', 'work in teams']);
    });

    it('prefers the longest alias at a position (no double counting)', () => {
        const counts = matcher.match('container orchestration with Kubernetes');
        expect([...counts.entries()].map(([e, n]) => [e.term, n])).toEqual([['Kubernetes', 1]]);
    });
});

describe('everyday ESCO words', () => {
    const common = new Set(['plan', 'clean', 'lead']);
    const isCommon = (alias: string) => !alias.includes(' ') && common.has(alias);

    it('drops ESCO single-word aliases that are everyday words in job postings', () => {
        const merged = mergeSkills([], [
            { t: 'perform cleaning duties', c: 'hard', a: ['perform cleaning duties', 'clean'] },
            { t: 'plan', c: 'soft', a: ['plan'] },
        ], isCommon);
        expect(merged).toEqual([
            { term: 'perform cleaning duties', category: 'hard', aliases: ['perform cleaning duties'], source: 'esco' },
        ]);
    });

    it('with the real word stats, keeps rare skill names and drops everyday aliases', () => {
        const merged = mergeSkills([], [
            { t: 'logistics', c: 'hard', a: ['logistics'] },
            { t: 'lead others', c: 'soft', a: ['lead others', 'lead'] },
            { t: 'perform cleaning duties', c: 'hard', a: ['perform cleaning duties', 'clean'] },
        ]);
        expect(merged.map(s => s.aliases)).toEqual([['logistics'], ['lead others'], ['perform cleaning duties']]);
    });
});

describe('ESCO matches in boilerplate', () => {
    it('ignores ESCO skills that only appear in company or benefits text', () => {
        const keywords = extractKeywords(null, [
            { heading: 'Requirements', kind: 'required', paragraphs: [], bullets: ['Experience with media planning'] },
            { heading: 'Benefits', kind: 'benefits', paragraphs: ['Interpreters, including sign language support.'], bullets: [] },
        ]);
        const terms = keywords.map(k => k.term);
        if (ALL_SKILLS.some(s => s.source === 'esco' && s.term === 'sign language')) expect(terms).not.toContain('sign language');
    });
});
