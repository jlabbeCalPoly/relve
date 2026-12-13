// Acronyms are often the most specific terms in a posting (RMA, DCIM, CDN, CPIM),
// and they're single words, so repeated-phrase detection (2–3 words) never sees them.

/** Uppercase words that aren't skills: places, currencies, HR and legal boilerplate. */
const IGNORED = new Set([
    'US', 'USA', 'UK', 'EU', 'EMEA', 'APAC', 'LATAM', 'NYC', 'SF', 'LA', 'DC', 'NY', 'CA', 'TX', 'WA',
    'USD', 'CAD', 'EUR', 'GBP', 'AUD', 'INR', 'JPY', 'OTE', 'PTO', 'RSU', 'RSUS', 'ESPP', 'HSA', 'FSA',
    'EEO', 'EOE', 'ADA', 'DEI', 'LGBTQ', 'HR', 'CEO', 'CTO', 'CFO', 'COO', 'VP', 'SVP', 'EVP',
    'LLC', 'INC', 'LTD', 'FAQ', 'TBD', 'ETA', 'ASAP', 'WFH', 'FTE', 'IC', 'OK', 'ID', 'II', 'III', 'IV',
    'AM', 'PM', 'EST', 'PST', 'CST', 'UTC', 'GMT', 'NOTE', 'NEW',
]);

const ACRONYM = /(?<![A-Za-z0-9])([A-Z][A-Z0-9&]{1,6})(s?)(?![A-Za-z0-9])/g;

/** Uppercase words in `text` ("RMAs" counts as "RMA"). Skips text written in all caps. */
export function acronymsIn(text: string): string[] {
    const letters = text.replace(/[^A-Za-z]/g, '');
    const upper = letters.replace(/[^A-Z]/g, '');
    if (letters.length > 12 && upper.length / letters.length > 0.6) return [];   // SHOUTED HEADING

    const found: string[] = [];
    for (const m of text.matchAll(ACRONYM)) {
        const word = m[1]!;
        if (/^\d/.test(word) || !/[A-Z].*[A-Z]/.test(word)) continue;   // need 2+ capitals
        if (IGNORED.has(word)) continue;
        found.push(word);
    }
    return found;
}

/** Count acronyms across texts. */
export function countAcronyms(texts: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const text of texts) {
        for (const word of acronymsIn(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
    }
    return counts;
}
