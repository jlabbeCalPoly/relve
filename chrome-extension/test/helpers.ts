import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Read a saved description from test/fixtures (run tests from the project folder). */
export function fixture(name: string): string {
    return readFileSync(join(process.cwd(), 'test', 'fixtures', name), 'utf8');
}

export const RAMP = 'ramp-frontend-intern-description.html';
export const OPENAI = 'openai-codex-description.html';
/** A full saved job-boards.greenhouse.io page (scripts/styles stripped). No JSON-LD. */
export const GREENHOUSE_PAGE = 'greenhouse-discord-page.html';

export function parseHtml(html: string): Document {
    return new DOMParser().parseFromString(html, 'text/html');
}
/** Greenhouse page with <h1>/<h2> sub-headings and an acronym-heavy title ("…Spares and RMA"). */
export const GREENHOUSE_RMA_PAGE = 'greenhouse-cloudflare-rma-page.html';
/** Non-technical Greenhouse posting: business tools (Excel, Workday, Zendesk) in the requirements. */
export const GREENHOUSE_PEOPLE_OPS_PAGE = 'greenhouse-cloudflare-people-ops-page.html';
/** Rendered Meta Careers page: JSON-LD splits the posting across fields; the page has <h2> sections. */
export const META_PAGE = 'meta-swe-intern-page.html';
/** Google Careers job opened from the results list: the list stays in the page, hidden. */
export const GOOGLE_PAGE = 'google-careers-job-page.html';
