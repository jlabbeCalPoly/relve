import type { Section } from '../types';
import { normalizeDescription } from './normalize';
import { buildSections, findSectionStarts } from './sections';
import { decodeIfEscaped } from './text';

export { normalizeDescription } from './normalize';
export { buildSections, classifyHeading, findSectionStarts, isBoilerplate, isHeading } from './sections';
export { cleanText, decodeIfEscaped } from './text';

/** Description HTML (from JSON-LD) → classified sections. */
export function parseJobDescription(html: string): Section[] {
    const blocks = normalizeDescription(decodeIfEscaped(html));
    return buildSections(blocks, findSectionStarts(blocks));
}
