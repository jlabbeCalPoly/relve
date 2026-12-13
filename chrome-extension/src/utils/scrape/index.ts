import { parseJobDescription } from '../description';
import { extractKeywords } from '../keywords';
import type { ScrapeResult } from '../types';
import { findJobSource } from './sources';

export { companyName, findJobFromJsonLd, type JobPosting } from './jsonld';
export { findJobSource, fromJsonLd, fromPage, greenhouse, sourceScore, SITE_ADAPTERS, type JobSource, type SiteAdapter } from './sources';
export { jobPostingHtml } from './jsonld';
export { readJobFromPage } from './page';

/**
 * Full pipeline for one page: find the job (site adapter, JSON-LD or the page itself) → sections →
 * tiered keywords. Takes the document as a parameter so tests can pass a saved page.
 */
export function scrapeDocument(doc: Document, url: string): ScrapeResult | null {
    const job = findJobSource(doc, url);
    if (!job) return null;

    const sections = parseJobDescription(job.descriptionHtml);

    return {
        source: job.source,
        title: job.title,
        company: job.company,
        url,
        sections,
        keywords: extractKeywords(job.title, sections, { company: job.company }),
    };
}
