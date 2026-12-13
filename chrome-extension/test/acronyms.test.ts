import { describe, expect, it } from 'vitest';
import { normalizeDescription, buildSections, findSectionStarts } from '@/utils/description';
import { acronymsIn, extractKeywords } from '@/utils/keywords';
import { scrapeDocument } from '@/utils/scrape';
import { GREENHOUSE_RMA_PAGE, fixture, parseHtml } from './helpers';

describe('acronymsIn', () => {
    it('finds uppercase terms and folds plurals', () => {
        expect(acronymsIn('Own the RMA lifecycle, chase aging RMAs, update DCIM.')).toEqual(['RMA', 'RMA', 'DCIM']);
    });

    it('ignores places, currencies, boilerplate and single capitals', () => {
        expect(acronymsIn('Remote in the US or EU. Base pay in USD. EEO employer. I am A+')).toEqual([]);
    });

    it('ignores text written entirely in capitals', () => {
        expect(acronymsIn('WHAT YOU WILL DO AT THIS COMPANY')).toEqual([]);
    });
});

describe('acronym keywords', () => {
    const sections = (html: string) => {
        const blocks = normalizeDescription(html);
        return buildSections(blocks, findSectionStarts(blocks));
    };

    it('makes an acronym in the job title Tier 1, even after a comma', () => {
        const keywords = extractKeywords('Program Manager, Spares and RMA', sections('<p>Run the RMA process.</p>'));
        expect(keywords.find(k => k.term === 'RMA')).toMatchObject({ tier: 1, inTitle: true });
    });

    it('keeps repeated acronyms, and one-off acronyms only from requirements or nice-to-haves', () => {
        const keywords = extractKeywords(null, sections(
            '<h2>What you will do</h2><ul><li>Update DCIM records</li><li>Track MTTR and MTTR trends</li></ul>' +
            '<h2>Nice to have</h2><ul><li>CPIM certification</li></ul>'));
        const terms = keywords.map(k => k.term);
        expect(terms).toContain('MTTR');       // repeated
        expect(terms).toContain('CPIM');       // nice-to-have
        expect(terms).not.toContain('DCIM');   // once, in responsibilities
    });

    it('does not duplicate acronyms the skill list already knows', () => {
        const keywords = extractKeywords(null, sections('<h2>Requirements</h2><ul><li>SQL and SQL tuning</li></ul>'));
        expect(keywords.filter(k => k.term.toUpperCase() === 'SQL')).toHaveLength(1);
        expect(keywords.find(k => k.term === 'SQL')?.category).toBe('tool');
    });
});

describe('Cloudflare posting (sub-headings, acronyms in the title)', () => {
    const result = () => scrapeDocument(
        parseHtml(fixture(GREENHOUSE_RMA_PAGE)), 'https://job-boards.greenhouse.io/cloudflare/jobs/8384330')!;

    it('puts <h2> sub-headings under an empty <h1> into that section', () => {
        const kinds = Object.fromEntries(result().sections.map(s => [s.heading, s.kind]));
        expect(kinds["What You'll Do"]).toBe('responsibilities');
        expect(kinds['Spares Strategy and Modeling']).toBe('responsibilities');
        // Has "Requirements" in it, but it's a sub-heading of What You'll Do
        expect(kinds['Site Supply and Procurement Requirements']).toBe('responsibilities');
        expect(kinds['RMA and Reverse Logistics']).toBe('responsibilities');
        // The next <h1> ends the group
        expect(kinds['Who You Are']).toBe('required');
        expect(kinds['Required Experience']).toBe('required');
        expect(kinds['Preferred Qualifications']).toBe('preferred');
        expect(kinds['Equity']).toBe('compensation');
        expect(kinds['What Makes Cloudflare Special?']).toBe('company');
    });

    it('picks up RMA as a Tier 1 keyword', () => {
        const rma = result().keywords.find(k => k.term === 'RMA');
        expect(rma?.tier).toBe(1);
        expect(rma?.reasons).toEqual(expect.arrayContaining(['In job title', 'In requirements']));
    });

    it('credits phrases from the part of the title after the comma', () => {
        expect(result().keywords.find(k => k.term === 'data center')).toMatchObject({ tier: 1, inTitle: true });
    });

    it('finds the certifications in the nice-to-haves', () => {
        const terms = result().keywords.map(k => k.term);
        expect(terms).toEqual(expect.arrayContaining(['CPIM', 'CSCP', 'ASCM']));
    });
});
