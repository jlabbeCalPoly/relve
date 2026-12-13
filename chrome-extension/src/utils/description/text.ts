/** Normalize quotes and whitespace so regexes behave the same on every site. */
export function cleanText(s: string): string {
    return s
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s+/g, ' ')   // also turns &nbsp; into a normal space
        .trim();
}

/**
 * Some sites put escaped HTML in JSON-LD (&lt;p&gt; instead of <p>).
 * Decode it once, but only when there are no real tags (so "&lt;5 years" in real HTML is left alone).
 */
export function decodeIfEscaped(html: string): string {
    const hasRealTags = /<[a-z][\s\S]*>/i.test(html);
    const looksEscaped = /&lt;\/?[a-z]/i.test(html);
    if (hasRealTags || !looksEscaped) return html;
    return new DOMParser().parseFromString(html, 'text/html').documentElement.textContent ?? '';
}
