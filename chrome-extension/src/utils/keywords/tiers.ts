import type { Keyword, Tier } from '../types';

type Evidence = Omit<Keyword, 'tier' | 'reasons'>;

/**
 * Tier rules (all in one place so they're easy to tune):
 *   Tier 1: job title and terms named in it; required tools / hard skills / certifications
 *   Tier 2: preferred skills; repeated terms; industry terminology
 *   Tier 3: soft skills; education; other tools/skills mentioned once; implied skills
 *   Tier 4: only found in company / benefits / compensation text
 */
export function assignTier(k: Evidence): { tier: Tier; reasons: string[] } {
    const reasons: string[] = [];
    const inRequired = k.sections.includes('required');
    const inPreferred = k.sections.includes('preferred');

    if (k.category === 'title') reasons.push('Job title');
    else if (k.inTitle) reasons.push('In job title');
    if (inRequired) reasons.push('In requirements');
    if (inPreferred) reasons.push('In nice-to-haves');
    if (!inRequired && !inPreferred) {
        if (k.sections.includes('responsibilities')) reasons.push('In responsibilities');
        else if (k.sections.includes('role')) reasons.push('In role description');
    }
    if (k.count >= 2) reasons.push(`Mentioned ${k.count}×`);

    if (k.implicit) return { tier: 3, reasons };   // implied skills are capped at Tier 3

    if (k.count === 0 && !k.inTitle) {
        reasons.push('Only in company or benefits text');
        return { tier: 4, reasons };
    }

    const technical = k.category === 'tool' || k.category === 'hard' || k.category === 'cert';

    // Named in the job title: Tier 1, including terms the dictionary doesn't know
    // ("RMA" in "Technical Program Manager, Data Center Spares and RMA")
    const titleTerm = k.inTitle && (technical || k.category === 'unknown');

    if (k.category === 'title' || titleTerm || (inRequired && technical)) return { tier: 1, reasons };
    if (k.category === 'soft' || k.category === 'education') return { tier: 3, reasons };
    if (inPreferred || k.count >= 2 || k.category === 'domain') {
        if (k.category === 'domain' && !inPreferred && k.count < 2) reasons.push('Industry term');
        return { tier: 2, reasons };
    }
    return { tier: 3, reasons };
}
