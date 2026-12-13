import { describe, expect, it } from 'vitest';
import { findJobSource, greenhouse, scrapeDocument } from '@/utils/scrape';
import { GREENHOUSE_PAGE, fixture, parseHtml } from './helpers';

const URL_ = 'https://job-boards.greenhouse.io/discord/jobs/8945798002';
const page = () => parseHtml(fixture(GREENHOUSE_PAGE));

describe('greenhouse adapter', () => {
    it('matches both Greenhouse hosts, and nothing else', () => {
        expect(greenhouse.matches(new URL(URL_))).toBe(true);
        expect(greenhouse.matches(new URL('https://boards.greenhouse.io/discord/jobs/1'))).toBe(true);
        expect(greenhouse.matches(new URL('https://jobs.ashbyhq.com/ramp/1'))).toBe(false);
    });

    it('reads the title, company and description from the page', () => {
        const job = greenhouse.extract(page(), new URL(URL_));
        expect(job?.source).toBe('greenhouse');
        expect(job?.title).toBe('Account Executive, Media & Entertainment');
        expect(job?.company).toBe('Discord');
        expect(job?.descriptionHtml).toContain('What You\'ll Be Doing');
        // The application form is not part of the description
        expect(job?.descriptionHtml).not.toContain('Apply for this job');
    });

    it('falls back to the board name in the URL when the <title> has no company', () => {
        const doc = parseHtml('<title>Some job</title><div class="job__header"><h1>Engineer</h1></div><div class="job__description"><p>Hi</p></div>');
        expect(greenhouse.extract(doc, new URL(URL_))?.company).toBe('discord');
    });

    it('returns null on a Greenhouse page without a job description (e.g. the job list)', () => {
        expect(greenhouse.extract(parseHtml('<h1>Open roles</h1>'), new URL('https://job-boards.greenhouse.io/discord'))).toBeNull();
    });
});

describe('findJobSource', () => {
    it('uses the Greenhouse adapter on Greenhouse URLs', () => {
        expect(findJobSource(page(), URL_)?.source).toBe('greenhouse');
    });

    it('does not use the Greenhouse adapter on other sites (the general page reader takes over)', () => {
        expect(findJobSource(page(), 'https://example.com/jobs/1')?.source).toBe('page');
    });

    it('falls back to JSON-LD when the adapter finds nothing', () => {
        const ld = JSON.stringify({ '@type': 'JobPosting', title: 'From JSON-LD', description: '<p>Hi</p>' });
        const doc = parseHtml(`<script type="application/ld+json">${ld}</script><h1>No description markup</h1>`);
        expect(findJobSource(doc, URL_)).toMatchObject({ source: 'jsonld', title: 'From JSON-LD' });
    });
});

describe('scrapeDocument on a Greenhouse page', () => {
    const result = () => scrapeDocument(page(), URL_)!;

    it('finds Greenhouse-style sections (bold-paragraph headings)', () => {
        expect(result().sections.map(s => [s.kind, s.heading])).toEqual([
            ['intro', null],
            ['responsibilities', "What You'll Be Doing"],
            ['required', 'What you should have'],
            ['preferred', 'Bonus points'],
            ['compensation', 'Compensation'],
            ['compensation', 'On Target Earnings'],
            ['company', 'Why Discord?'],
        ]);
    });

    it('keeps nested list items (lists placed directly inside lists)', () => {
        const responsibilities = result().sections.find(s => s.kind === 'responsibilities')!;
        expect(responsibilities.bullets).toContain('Identify and address clients\' marketing needs');
        expect(responsibilities.bullets).toContain('Negotiate and close deals to meet revenue and account goals, with focus on bundled Quest offerings');
    });

    it('moves the pay range out of "Bonus points" into a compensation section', () => {
        const preferred = result().sections.find(s => s.kind === 'preferred')!;
        expect(preferred.paragraphs.join(' ')).not.toMatch(/On Target Earnings|401\(k\)/);
        expect(result().sections.filter(s => s.kind === 'compensation').flatMap(s => s.paragraphs).join(' '))
            .toContain('$272,000 - $306,000 USD');
    });

    it('extracts sales keywords with tiers, without duplicating the title or adding location words', () => {
        const keywords = result().keywords;
        const tier = (term: string) => keywords.find(k => k.term === term)?.tier;

        expect(tier('Account Executive')).toBe(1);
        expect(tier('Negotiation')).toBe(1);
        expect(tier('Sales')).toBe(1);
        expect(tier('Digital advertising')).toBe(2);
        expect(tier('Stakeholder management')).toBe(3);

        const terms = keywords.map(k => k.term.toLowerCase());
        expect(terms.filter(t => t === 'account executive')).toHaveLength(1);
        expect(terms.some(t => t.includes('metropolitan'))).toBe(false);
    });
});
