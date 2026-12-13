import { describe, expect, it } from 'vitest';
import { findJobFromJsonLd, scrapeDocument } from '@/utils/scrape';
import { RAMP, fixture } from './helpers';

/** Build a document with the given JSON-LD blocks, like a job page. */
function pageWith(...jsonLd: unknown[]): Document {
    const scripts = jsonLd
        .map(data => `<script type="application/ld+json">${JSON.stringify(data)}</script>`)
        .join('');
    return new DOMParser().parseFromString(`<!DOCTYPE html><html><head>${scripts}</head><body></body></html>`, 'text/html');
}

const posting = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: 'Software Engineer Intern',
    hiringOrganization: { '@type': 'Organization', name: 'Ramp' },
    description: fixture(RAMP),
};

describe('findJobFromJsonLd', () => {
    it('finds a JobPosting object', () => {
        expect(findJobFromJsonLd(pageWith(posting))?.title).toBe('Software Engineer Intern');
    });

    it('finds a JobPosting inside an array or @graph, skipping other types', () => {
        const org = { '@type': 'Organization', name: 'Ramp' };
        expect(findJobFromJsonLd(pageWith([org, posting]))?.title).toBe('Software Engineer Intern');
        expect(findJobFromJsonLd(pageWith({ '@graph': [org, posting] }))?.title).toBe('Software Engineer Intern');
        expect(findJobFromJsonLd(pageWith(org, posting))?.title).toBe('Software Engineer Intern');
    });

    it('returns null when there is no JobPosting', () => {
        expect(findJobFromJsonLd(pageWith({ '@type': 'Organization' }))).toBeNull();
    });
});

describe('scrapeDocument', () => {
    it('runs the whole pipeline on a page', () => {
        const result = scrapeDocument(pageWith(posting), 'https://jobs.ashbyhq.com/ramp/123');

        expect(result?.title).toBe('Software Engineer Intern');
        expect(result?.company).toBe('Ramp');
        expect(result?.url).toBe('https://jobs.ashbyhq.com/ramp/123');
        expect(result?.sections.some(s => s.kind === 'required')).toBe(true);
        expect(result?.keywords.find(k => k.term === 'JavaScript')?.tier).toBe(1);
    });

    it('returns null for a page without job data', () => {
        expect(scrapeDocument(pageWith(), 'https://example.com')).toBeNull();
    });

    it('returns plain data that can be sent from the page to the popup', () => {
        const result = scrapeDocument(pageWith(posting), 'https://example.com');
        expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    });
});
