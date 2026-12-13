// General page reader: finds the job description on any site, without knowing its
// layout. Job pages almost always show their sections under visible headings
// ("Responsibilities", "Minimum Qualifications"…), so:
//
//   1. Find the visible headings that name a job section, ignoring page chrome (nav,
//      footer…) and anything hidden (sites like Google keep the results list in the
//      page, hidden, after you open a job).
//   2. Start from the job's title and widen just until its sections are inside, so
//      other jobs elsewhere on the page stay out. Without a title, take the smallest
//      element holding all the section headings.
//   3. Copy it without buttons, forms and chrome, and hand its HTML to the usual parser.

import { classifyHeading } from '../description/sections';
import { cleanText } from '../description/text';
import type { SectionKind } from '../types';

/** Section kinds that only appear in a job description (not in site menus or footers). */
const CORE_KINDS = new Set<SectionKind>(['required', 'preferred', 'responsibilities', 'role']);

/**
 * Page chrome: never part of the description. Dialogs aren't on the list: job
 * detail panels and drawers often are dialogs.
 */
const CHROME = [
    'nav', 'header', 'footer', 'aside', 'form',
    '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]', '[role="complementary"]', '[role="search"]',
].join(',');

/** A section heading repeated this often in one place means a list of jobs, not one job. */
const LIST_REPEATS = 3;

/** Removed from the copy: controls and non-content. */
const REMOVE = [CHROME, 'button', '[role="button"]', 'input', 'select', 'textarea', 'script', 'style', 'noscript',
    'template', 'svg', 'iframe', 'img', 'video'].join(',');

/**
 * Elements that can act as headings: <h1>–<h6>, ARIA headings, and short lines that
 * are entirely bold (<p><strong>Requirements</strong></p>).
 */
const HEADING_CANDIDATES = 'h1,h2,h3,h4,h5,h6,[role="heading"],p > strong:only-child,p > b:only-child,div > strong:only-child';

/**
 * Is the element shown? Uses the browser's checkVisibility() where available (it
 * knows about CSS classes); otherwise checks the hidden attribute and inline styles.
 * aria-hidden is ignored on purpose: Meta sets it on the whole page.
 */
export function isVisible(el: Element): boolean {
    const check = (el as Element & { checkVisibility?: (o?: object) => boolean }).checkVisibility;
    if (typeof check === 'function') {
        return check.call(el, { visibilityProperty: true, contentVisibilityAuto: true });
    }
    const view = el.ownerDocument.defaultView;
    for (let e: Element | null = el; e; e = e.parentElement) {
        if (e.hasAttribute('hidden') || (e as HTMLElement).inert) return false;
        // Parsed documents (DOMParser, tests) have no window: read inline styles
        const style = view ? view.getComputedStyle(e) : (e as HTMLElement).style;
        if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    }
    return true;
}

/** If the text is short enough to be a heading, what section does it name? */
function sectionKindOf(el: Element): SectionKind | null {
    const text = cleanText(el.textContent ?? '').replace(/:$/, '');
    if (!text || text.length > 60 || /[.!,;]$/.test(text)) return null;
    const kind = classifyHeading(text);
    return kind === 'other' ? null : kind;
}

/** Nearest element containing all of `elements`. */
function commonAncestor(elements: Element[]): Element | null {
    if (elements.length === 0) return null;
    let ancestor: Element | null = elements[0]!;
    while (ancestor && !elements.every(el => ancestor!.contains(el))) ancestor = ancestor.parentElement;
    return ancestor;
}

const textLength = (el: Element) => cleanText(el.textContent ?? '').length;

export interface PageJob {
    title: string | null;
    descriptionHtml: string;
    /** How many job-section headings were found (higher = more confident). */
    sectionHeadings: number;
}

/**
 * Find the job description in a rendered page. Returns null when the page has no
 * headings that name job sections (probably not a job posting).
 *
 * @param titleHint Title from JSON-LD or og:title, used to find the title element.
 */
export function readJobFromPage(doc: Document, titleHint: string | null = null): PageJob | null {
    const body = doc.body;
    if (!body) return null;

    // 1. Visible headings that name a job section, outside page chrome
    const headings = [...body.querySelectorAll(HEADING_CANDIDATES)]
        .filter(el => !el.closest(CHROME))
        .filter(el => CORE_KINDS.has(sectionKindOf(el) as SectionKind))
        .filter(isVisible);
    if (headings.length === 0) return null;

    // 2. The job's own part of the page
    const { titleEl, container: fromTitle } = findJobArea(doc, titleHints(doc, titleHint), headings, body);
    const container = fromTitle ?? containerFromHeadings(headings, body);
    if (!container) return null;

    // A results list repeats the same headings for every job: don't mix jobs together
    if (looksLikeList(headings.filter(h => container.contains(h)))) return null;

    // 3. Copy without hidden parts, chrome and controls
    const copy = visibleCopy(container);
    copy.querySelectorAll(REMOVE).forEach(el => el.remove());
    removeLinkLists(copy);
    // The title is metadata, not part of the description
    if (titleEl) {
        const title = cleanText(titleEl.textContent ?? '');
        copy.querySelectorAll('h1,h2,h3,[role="heading"]').forEach(h => {
            if (cleanText(h.textContent ?? '') === title) h.remove();
        });
    }

    return {
        // The heading on the page first: on sites that switch jobs without reloading
        // (Google Careers), og:title and JSON-LD can still describe the previous job
        title: (titleEl ? cleanText(titleEl.textContent ?? '') : null) || titleHint || metaContent(doc, 'og:title'),
        descriptionHtml: copy.innerHTML,
        sectionHeadings: headings.filter(h => container.contains(h)).length,
    };
}

/** Copy of `el` without its hidden descendants (visibility is only known on the live page). */
function visibleCopy(el: Element): Element {
    const copy = el.cloneNode(true) as Element;
    const originals = [...el.querySelectorAll('*')];
    const copies = [...copy.querySelectorAll('*')];   // same order as the originals
    originals.forEach((original, i) => {
        if (!isVisible(original)) copies[i]!.remove();
    });
    return copy;
}

/**
 * Possible job titles: the given hint, og:title, and <title> without the site name
 * ("Software Engineer — Google Careers" → "Software Engineer").
 */
function titleHints(doc: Document, titleHint: string | null): string[] {
    const fromTitleTag = doc.title.split(/\s+[—–|·-]\s+/)[0];
    return [titleHint, metaContent(doc, 'og:title'), fromTitleTag, doc.title]
        .filter((t): t is string => !!t?.trim())
        .map(t => cleanText(t).toLowerCase());
}

/**
 * Find the job title and the part of the page that belongs to it.
 *
 * The title can appear more than once: in a list+details layout (Google Careers on a
 * wide screen) the selected job's card on the left has the same title as the job on
 * the right. Try every visible heading that matches, and keep the one whose job area
 * is smallest: widening from the card would take in the whole list to reach the
 * job's sections. Without a matching heading, fall back to the first visible <h1>.
 */
function findJobArea(doc: Document, hints: string[], headings: Element[], body: Element) {
    const candidates = [...doc.querySelectorAll('h1,h2,h3,[role="heading"]')]
        .filter(h => !h.closest(CHROME))
        .filter(isVisible);
    let matches = candidates.filter(h => hints.includes(cleanText(h.textContent ?? '').toLowerCase()));
    if (matches.length === 0) matches = candidates.filter(h => h.tagName === 'H1').slice(0, 1);

    let best: { titleEl: Element | null; container: Element | null } = { titleEl: matches[0] ?? null, container: null };
    let bestSize = Infinity;
    for (const titleEl of matches) {
        const container = containerFromTitle(titleEl, headings, body);
        if (!container) continue;
        // Smaller area wins; a title inside a link (a job card) loses ties
        const size = textLength(container) + (titleEl.closest('a') ? 1 : 0);
        if (size < bestSize) {
            best = { titleEl, container };
            bestSize = size;
        }
    }
    return best;
}

/**
 * Lists that are mostly links (job cards, "similar jobs", navigation that isn't
 * marked as such) aren't part of a job description.
 */
function removeLinkLists(root: Element): void {
    root.querySelectorAll('ul, ol, [role="list"]').forEach(list => {
        const items = list.querySelectorAll(':scope > li, :scope > [role="listitem"]');
        if (items.length < 3) return;
        const total = textLength(list);
        const linked = [...list.querySelectorAll('a')].reduce((n, a) => n + textLength(a), 0);
        if (total > 0 && linked / total > 0.6) list.remove();
    });
}

/**
 * Widen from the title until the element holds the job's sections: at least two
 * section headings (or the only one there is), and enough text.
 */
function containerFromTitle(titleEl: Element, headings: Element[], body: Element): Element | null {
    const needed = Math.min(2, headings.length);
    for (let el = titleEl.parentElement; el && el !== body; el = el.parentElement) {
        if (headings.filter(h => el!.contains(h)).length >= needed) return el;
    }
    return null;
}

/** No usable title: the smallest element holding every section heading, with enough text. */
function containerFromHeadings(headings: Element[], body: Element): Element | null {
    const minText = headings.length === 1 ? 800 : 400;
    let container = commonAncestor(headings);
    while (container && container !== body && textLength(container) < minText) container = container.parentElement;
    return container;
}

/** The same kind of section heading (e.g. "Minimum qualifications") repeated per job. */
function looksLikeList(headings: Element[]): boolean {
    const counts = new Map<SectionKind, number>();
    for (const h of headings) {
        const kind = sectionKindOf(h)!;
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    return [...counts.values()].some(n => n >= LIST_REPEATS);
}

export function metaContent(doc: Document, property: string): string | null {
    const content = doc.querySelector(`meta[property="${property}"], meta[name="${property}"]`)?.getAttribute('content');
    return content?.trim() || null;
}
