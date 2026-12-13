import { parseJobDescription } from '../description';
import type { Section } from '../types';
import { companyName, findJobFromJsonLd, jobPostingHtml } from './jsonld';
import { metaContent, readJobFromPage } from './page';

/** Where a job's data came from. */
export type JobSourceName = 'greenhouse' | 'jsonld' | 'page';

/** The raw job data a source finds on a page, before parsing. */
export interface JobSource {
    source: JobSourceName;
    title: string | null;
    company: string | null;
    descriptionHtml: string;
}

/** Reads job data from one specific job board's pages. */
export interface SiteAdapter {
    name: JobSourceName;
    matches(url: URL): boolean;
    extract(doc: Document, url: URL): JobSource | null;
}

// --- Greenhouse --------------------------------------------------------------
// job-boards.greenhouse.io has no JSON-LD, so read the page itself.
// Old boards.greenhouse.io links redirect there and use the same layout.

const GREENHOUSE_HOSTS = new Set(['job-boards.greenhouse.io', 'boards.greenhouse.io']);

export const greenhouse: SiteAdapter = {
    name: 'greenhouse',

    matches: url => GREENHOUSE_HOSTS.has(url.hostname),

    extract(doc, url) {
        const description = doc.querySelector('.job__description');
        if (!description) return null;

        // Pay range sits inside the description, after the requirements. Give it its
        // own heading so its text becomes a compensation section, not part of the
        // section before it.
        const copy = description.cloneNode(true) as Element;
        copy.querySelectorAll('.job__pay-ranges').forEach(pay => {
            const heading = doc.createElement('h3');
            heading.textContent = 'Compensation';
            pay.before(heading);
        });

        const title = doc.querySelector('.job__header h1, .job__title h1')?.textContent?.trim()
            || doc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim()
            || null;

        // <title> is "Job Application for {title} at {company}"
        const fromTitleTag = doc.title.match(/\bat\s+(.+?)\s*$/)?.[1] ?? null;
        // Fallback: the board name in the URL, /discord/jobs/123 → "discord"
        const fromUrl = url.pathname.split('/').filter(Boolean)[0] ?? null;

        return {
            source: 'greenhouse',
            title,
            company: fromTitleTag ?? fromUrl,
            descriptionHtml: copy.innerHTML,
        };
    },
};

// --- JSON-LD (works on any site that publishes it: Ashby, Lever, Workday…) ----

export function fromJsonLd(doc: Document): JobSource | null {
    const job = findJobFromJsonLd(doc);
    if (!job) return null;
    return {
        source: 'jsonld',
        title: job.title ?? null,
        company: companyName(job.hiringOrganization),
        descriptionHtml: jobPostingHtml(job),
    };
}

// --- General page reader (any site) -------------------------------------------

export function fromPage(doc: Document, titleHint: string | null = null): JobSource | null {
    const job = readJobFromPage(doc, titleHint);
    if (!job) return null;
    return {
        source: 'page',
        title: job.title,
        company: metaContent(doc, 'og:site_name'),
        descriptionHtml: job.descriptionHtml,
    };
}

// --- Picking a source ---------------------------------------------------------

export const SITE_ADAPTERS: SiteAdapter[] = [greenhouse];

/**
 * How much of the posting a source captured. Kinds that only job descriptions have
 * count most (requirements vs. nice-to-haves split apart beats one merged list),
 * then the amount of bullet content.
 */
export function sourceScore(sections: Section[]): number {
    const core = new Set(sections.map(s => s.kind).filter(k =>
        k === 'required' || k === 'preferred' || k === 'responsibilities'));
    const bullets = sections.reduce((n, s) => n + s.bullets.length, 0);
    return core.size * 100 + Math.min(bullets, 99);
}

/**
 * 1. A site adapter for this URL (most accurate), if one matches.
 * 2. Otherwise JSON-LD and the general page reader, keeping whichever captured more
 *    of the posting. JSON-LD's title and company are kept either way: they're exact.
 */
export function findJobSource(doc: Document, url: string): JobSource | null {
    let parsed: URL | null = null;
    try {
        parsed = new URL(url);
    } catch {
        // Not a valid URL (e.g. in some tests): skip site adapters
    }

    if (parsed) {
        for (const adapter of SITE_ADAPTERS) {
            if (!adapter.matches(parsed)) continue;
            const job = adapter.extract(doc, parsed);
            if (job) return job;
        }
    }

    const jsonld = fromJsonLd(doc);
    const page = fromPage(doc, jsonld?.title ?? null);
    if (!jsonld || !page) return jsonld ?? page;

    // Ties go to JSON-LD: it's the site's own structured data
    const pageWins = sourceScore(parseJobDescription(page.descriptionHtml))
        > sourceScore(parseJobDescription(jsonld.descriptionHtml));
    if (!pageWins) return jsonld;
    // The page's own title heading beats JSON-LD's, which can be stale after the
    // site switches jobs without reloading
    return { ...page, title: page.title ?? jsonld.title, company: jsonld.company ?? page.company };
}
