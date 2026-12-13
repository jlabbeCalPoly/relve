import { describe, expect, it } from 'vitest';
import { parseJobDescription } from '@/utils/description';
import { assignTier, coreJobTitle, extractKeywords, findRepeatedPhrases, matchSkills } from '@/utils/keywords';
import type { Keyword } from '@/utils/types';
import { OPENAI, RAMP, fixture } from './helpers';

const byTerm = (keywords: Keyword[], term: string) => keywords.find(k => k.term === term);
const terms = (map: ReturnType<typeof matchSkills>) => [...map.keys()].map(e => e.term).sort();

describe('matchSkills', () => {
    it('matches aliases to one canonical term and counts them', () => {
        const found = matchSkills('React.js and ReactJS and react');
        expect(terms(found)).toEqual(['React']);
        expect([...found.values()]).toEqual([3]);
    });

    it('handles symbols in names (C++, C#, .NET, Node.js)', () => {
        expect(terms(matchSkills('C++, C#, .NET and Node.js'))).toEqual(['.NET', 'C#', 'C++', 'Node.js']);
    });

    it('does not match inside other words', () => {
        expect(terms(matchSkills('javascripting reactive maintain'))).toEqual([]);
    });

    it('matches "Go" only when capitalized', () => {
        expect(terms(matchSkills('Experience with Go'))).toEqual(['Go']);
        expect(terms(matchSkills('ready to go'))).toEqual([]);
    });
});

describe('findRepeatedPhrases', () => {
    it('finds phrases that repeat, without crossing punctuation', () => {
        const phrases = findRepeatedPhrases([
            'Own the context construction end to end.',
            'Improve context construction, model behavior, and evals.',
            'Debug model behavior in production.',
        ]).map(p => p.phrase);
        expect(phrases).toContain('context construction');
        expect(phrases).toContain('model behavior');
        expect(phrases).not.toContain('construction model');
    });

    it('skips phrases the skill dictionary already covers', () => {
        const phrases = findRepeatedPhrases(['distributed systems at scale', 'distributed systems at scale'])
            .map(p => p.phrase);
        expect(phrases.some(p => p.includes('distributed systems'))).toBe(false);
    });
});

describe('assignTier', () => {
    const base = { term: 'X', category: 'tool' as const, count: 1, sections: [], inTitle: false, implicit: false };

    it('Tier 1: required tools and the job title', () => {
        expect(assignTier({ ...base, sections: ['required'] }).tier).toBe(1);
        expect(assignTier({ ...base, category: 'title', count: 0, inTitle: true }).tier).toBe(1);
    });

    it('Tier 2: preferred skills, repeated terms, industry terms', () => {
        expect(assignTier({ ...base, sections: ['preferred'] }).tier).toBe(2);
        expect(assignTier({ ...base, count: 3, sections: ['responsibilities'] }).tier).toBe(2);
        expect(assignTier({ ...base, category: 'domain', sections: ['role'] }).tier).toBe(2);
    });

    it('Tier 3: soft skills and education, even when required; implied skills', () => {
        expect(assignTier({ ...base, category: 'soft', sections: ['required'] }).tier).toBe(3);
        expect(assignTier({ ...base, category: 'education', sections: ['required'] }).tier).toBe(3);
        expect(assignTier({ ...base, count: 0, implicit: true }).tier).toBe(3);
    });

    it('Tier 4: only found in company or benefits text', () => {
        const { tier, reasons } = assignTier({ ...base, count: 0, sections: ['company'] });
        expect(tier).toBe(4);
        expect(reasons).toContain('Only in company or benefits text');
    });
});

describe('coreJobTitle', () => {
    it.each([
        ['AI Systems Engineer, Codex Agents', 'AI Systems Engineer'],
        ['Software Engineer - Payments', 'Software Engineer'],
        ['Frontend Engineer (Intern)', 'Frontend Engineer'],
        ['Data Scientist', 'Data Scientist'],
    ])('%s → %s', (title, expected) => {
        expect(coreJobTitle(title)).toBe(expected);
    });
});

describe('extractKeywords on real postings', () => {
    it('Ramp: required JavaScript is Tier 1, nice-to-haves are Tier 2, benefits text is ignored', () => {
        const keywords = extractKeywords('Software Engineer Intern', parseJobDescription(fixture(RAMP)));

        expect(byTerm(keywords, 'Software Engineer Intern')?.tier).toBe(1);
        expect(byTerm(keywords, 'JavaScript')?.tier).toBe(1);
        expect(byTerm(keywords, 'React')?.tier).toBe(2);
        expect(byTerm(keywords, 'TypeScript')?.tier).toBe(2);
        expect(byTerm(keywords, 'Fintech')?.tier).toBe(2);
        expect(byTerm(keywords, 'Vite')?.tier).toBe(3);
        expect(byTerm(keywords, "Bachelor's degree")?.tier).toBe(3);
        expect(byTerm(keywords, 'Ownership')?.tier).toBe(3);

        // "payments" only appears in the About Ramp section
        expect(byTerm(keywords, 'Payments')?.tier).toBe(4);
        // Nothing from the benefits list
        expect(keywords.some(k => /macbook|401|medical/i.test(k.term))).toBe(false);
    });

    it('OpenAI: required systems skills are Tier 1, bonus skills Tier 2, plus repeated phrases', () => {
        const keywords = extractKeywords('AI Systems Engineer, Codex Agents', parseJobDescription(fixture(OPENAI)));

        expect(byTerm(keywords, 'AI Systems Engineer')?.tier).toBe(1);
        expect(byTerm(keywords, 'Rust')?.tier).toBe(1);
        expect(byTerm(keywords, 'Distributed systems')?.tier).toBe(1);
        expect(byTerm(keywords, 'GPUs')?.tier).toBe(2);
        expect(byTerm(keywords, 'LLMs')?.tier).toBe(2);

        const phrases = keywords.filter(k => k.category === 'unknown').map(k => k.term);
        expect(phrases).toContain('model behavior');
    });

    it('adds implied skills at Tier 3, only when the posting does not state them', () => {
        const keywords = extractKeywords(null, parseJobDescription(
            '<h2>Requirements</h2><ul><li>Experience with React</li><li>Strong JavaScript</li></ul>'));

        expect(byTerm(keywords, 'JavaScript')?.implicit).toBe(false);   // stated, so not implied
        const html = byTerm(keywords, 'HTML');
        expect(html?.implicit).toBe(true);
        expect(html?.tier).toBe(3);
        expect(html?.reasons[0]).toBe('Implied by React');
    });

    it('sorts by tier, then by count', () => {
        const keywords = extractKeywords('AI Systems Engineer, Codex Agents', parseJobDescription(fixture(OPENAI)));
        const tiers = keywords.map(k => k.tier);
        expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    });
});
