import { decodeIfEscaped } from '../description/text';

/**
 * JSON-LD ("JSON for Linked Data") blocks let search engines read a page's job title,
 * description, etc. without guessing. A block can be a single object, an array of
 * objects, or wrapped in { "@graph": [...] }.
 */

export interface JobPosting {
    '@type': string | string[];
    title?: string;
    description?: string;
    hiringOrganization?: string | { name?: string };
    [key: string]: unknown;
}

function parseJson(text: string | null): unknown {
    try {
        return JSON.parse(text ?? '');
    } catch {
        return null;
    }
}

function isJobPosting(node: Record<string, unknown>): node is JobPosting {
    const type = node['@type'];
    return type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'));
}

function findJob(node: unknown): JobPosting | null {
    if (!node || typeof node !== 'object') return null;

    if (Array.isArray(node)) {
        for (const child of node) {
            const job = findJob(child);
            if (job) return job;
        }
        return null;
    }

    const obj = node as Record<string, unknown>;
    if (isJobPosting(obj)) return obj;
    if (obj['@graph'] != null) return findJob(obj['@graph']);
    return null;
}

/** First JobPosting in any JSON-LD block of the document. */
export function findJobFromJsonLd(doc: Document): JobPosting | null {
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
        const job = findJob(parseJson(script.textContent));
        if (job) return job;
    }
    return null;
}

export function companyName(org: JobPosting['hiringOrganization']): string | null {
    if (typeof org === 'string') return org;
    return org?.name ?? null;
}

// --- Turning a JobPosting into description HTML -------------------------------
// Many sites put everything in `description` (Ashby, Lever). Others split the
// posting across schema.org fields: Meta puts the bullets in `responsibilities` and
// `qualifications`, as plain text joined by "&nbsp;". Read them all, each under its
// own heading, so the section parser sees them as sections.

/** schema.org JobPosting fields that hold part of the posting, and the heading to give each. */
const EXTRA_FIELDS: [field: string, heading: string][] = [
    ['responsibilities', 'Responsibilities'],
    ['qualifications', 'Qualifications'],
    ['experienceRequirements', 'Experience requirements'],
    ['educationRequirements', 'Education requirements'],
    ['skills', 'Skills'],
];

const escapeHtml = (s: string) => s.replace(/&(?![a-z#0-9]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const looksLikeHtml = (s: string) => /<(p|li|ul|ol|br|div|h\d)\b/i.test(s);

/** Plain text with "&nbsp;", newline or "•" separators → one <li> per item. */
function textToList(text: string): string {
    const items = text
        .split(/&nbsp;| |\n|\s•\s|^•\s/)
        .map(s => s.trim())
        .filter(Boolean);
    return `<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

/** A field can be a string, a list, or an object like { description } / { credentialCategory }. */
function fieldText(value: unknown): string[] {
    if (value == null) return [];
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(fieldText);
    if (typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        const text = obj.description ?? obj.name ?? obj.credentialCategory;
        return typeof text === 'string' ? [text] : [];
    }
    return [];
}

/** Lowercase text without tags, entities or extra spaces, for "is this already included?" checks. */
const plain = (html: string) => html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;| /g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/**
 * `description` plus the other posting fields, each under a heading. A field whose
 * text is already in the description (sites that fill both) is skipped.
 */
export function jobPostingHtml(job: JobPosting): string {
    // Decode each part on its own: an escaped description (&lt;p&gt;) must be
    // decoded before real <h2> tags are added next to it
    const description = decodeIfEscaped(typeof job.description === 'string' ? job.description : '');
    const included = plain(description);
    const parts = [description];

    for (const [field, heading] of EXTRA_FIELDS) {
        const texts = fieldText(job[field]).map(decodeIfEscaped).filter(t => t.trim());
        if (texts.length === 0) continue;

        const sample = plain(texts[0]!).slice(0, 80);
        if (sample && included.includes(sample)) continue;

        const body = texts.map(t => (looksLikeHtml(t) ? t : textToList(t))).join('');
        parts.push(`<h2>${heading}</h2>${body}`);
    }
    return parts.join('\n');
}
