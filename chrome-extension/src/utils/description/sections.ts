import type { Block, Section, SectionKind } from '../types';

/**
 * Decide what a section is from its heading text.
 * Order matters: "Preferred qualifications" must hit `preferred` before `required`,
 * and "What you'll need" must hit `required` before `responsibilities`.
 * Unrecognized headings right after benefits (e.g. "United States", "Canada") stay benefits.
 */
export function classifyHeading(heading: string, previous: SectionKind = 'intro'): SectionKind {
    const h = heading.toLowerCase();
    if (/nice to have|nice-to-have|bonus|preferred|\bpluses\b|\bplus\b/.test(h)) return 'preferred';
    if (/\bneed\b|require|qualif|\bmust\b|you have|should have|looking for|skills|good fit|you bring|who you are/.test(h)) return 'required';
    if (/you'll do|you will do|you'll be doing|you will be doing|responsib|day.to.day|what you'll work on|in this role/.test(h)) return 'responsibilities';
    if (/compensation|salary|\bpay\b|on target earnings|\bequity\b/.test(h)) return 'compensation';
    if (/benefit|perk|what we offer/.test(h)) return 'benefits';
    if (/about the (role|team|position|job)|the role\b|the team\b|overview/.test(h)) return 'role';
    if (/^about\b|^why\b|who we are|our mission|what makes|life at|our culture/.test(h)) return 'company';
    // Legal boilerplate: not about the job, so it mustn't count toward keywords
    if (/equal (employment )?opportunit|\beeo\b|accommodation|privacy|diversity|e-verify|disclaimer/.test(h)) return 'company';
    return previous === 'benefits' ? 'benefits' : 'other';
}

/**
 * Legal and recruiting boilerplate that often sits at the end of a posting without
 * a heading of its own, so it would otherwise land in the last section.
 */
const BOILERPLATE = /equal (employment )?opportunity|affirmative action|privacy (policy|notice)|reasonable accommodation|accommodations? for applicants|need (an |that requires )?accommodation|recruitment agenc|agency resumes|unsolicited resumes|e-verify|pay transparency|without regard to (race|sex)/i;

/** Is this paragraph legal or recruiting boilerplate? */
export const isBoilerplate = (text: string) => BOILERPLATE.test(text);

const headingLevel = (block: Block) => (block.type === 'heading' ? block.level : null);

/** Is this block the start of a new section? */
export function isHeading(block: Block): boolean {
    if (block.type === 'heading') return true;
    if (block.type === 'bullet') return false;

    const text = block.text;
    // Reads like a sentence. A trailing "?" is allowed: "Why Discord?", "Who are we?"
    if (text.length > 60 || /[.!,;]$/.test(text)) return false;
    return block.emphasized || text.endsWith(':') || classifyHeading(text) !== 'other';
}

/** Pass 1: indexes of the blocks that start a section. */
export function findSectionStarts(blocks: Block[]): number[] {
    return blocks.flatMap((block, i) => (isHeading(block) ? [i] : []));
}

/**
 * Pass 2: slice the blocks between headings, classify each heading, sort content.
 *
 * Sub-headings: when a heading has no content of its own and is followed by deeper
 * headings (<h1>What You'll Do</h1><h2>Spares Strategy</h2>…), those deeper headings
 * belong to it and take its kind, whatever their own words say. Without this,
 * "Site Supply and Procurement Requirements" under "What You'll Do" would be read as
 * the requirements section.
 */
export function buildSections(blocks: Block[], starts: number[]): Section[] {
    // Keep any text that comes before the first heading as an "intro" section
    const boundaries = starts[0] === 0 ? starts : [-1, ...starts];
    const sections: Section[] = [];
    let previous: SectionKind = 'intro';
    let parent: { kind: SectionKind; level: number } | null = null;

    boundaries.forEach((start, n) => {
        const end = boundaries[n + 1] ?? blocks.length;
        const block = start >= 0 ? blocks[start]! : null;
        const heading = block ? block.text.replace(/:$/, '').trim() : null;
        const body = blocks.slice(start + 1, end);
        const level = block ? headingLevel(block) : null;

        let kind: SectionKind;
        if (!heading) {
            kind = 'intro';
        } else if (parent && level !== null && level > parent.level) {
            kind = parent.kind;                               // sub-heading of an empty parent
        } else {
            parent = null;
            kind = classifyHeading(heading, previous);
            // An <hN> with no content of its own groups the deeper headings after it
            if (level !== null && body.length === 0) parent = { kind, level };
        }
        previous = kind;

        sections.push({
            heading,
            kind,
            paragraphs: body.filter(b => b.type !== 'bullet').map(b => b.text),
            bullets: body.filter(b => b.type === 'bullet').map(b => b.text),
        });
    });

    // Boilerplate paragraphs inside job sections move to their own section, which
    // doesn't count toward keywords
    const legal: string[] = [];
    for (const section of sections) {
        if (section.kind === 'company' || section.kind === 'benefits' || section.kind === 'compensation') continue;
        legal.push(...section.paragraphs.filter(isBoilerplate));
        section.paragraphs = section.paragraphs.filter(p => !isBoilerplate(p));
    }
    if (legal.length > 0) sections.push({ heading: 'Legal notices', kind: 'company', paragraphs: legal, bullets: [] });

    return sections.filter(s => s.heading !== null || s.paragraphs.length > 0 || s.bullets.length > 0);
}
