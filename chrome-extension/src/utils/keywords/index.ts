import type { Category, Keyword, Section, SectionKind } from '../types';
import { IMPLIES } from './dictionary';
import { countAcronyms, acronymsIn } from './acronyms';
import { containsSkill, matchSkills, skillByTerm } from './skills';
import { findRepeatedPhrases } from './phrases';
import { findDistinctiveWords, hasRareWord } from './distinctive';
import { wordTokens } from './words';
import { assignTier } from './tiers';

export { assignTier } from './tiers';
export { findRepeatedPhrases } from './phrases';
export { acronymsIn, countAcronyms } from './acronyms';
export { matchSkills, mergeSkills, ALL_SKILLS } from './skills';
export { createMatcher, tokenize } from './match';
export { convertEsco, parseCsv } from './esco';
export { findDistinctiveWords, hasRareWord, wordShare, WORD_STATS } from './distinctive';

/** Sections whose words count toward a keyword's weight. */
const COUNTED_SECTIONS = new Set<SectionKind>(['intro', 'required', 'preferred', 'responsibilities', 'role', 'other']);

interface Evidence {
    term: string;
    category: Category;
    count: number;
    sections: Set<SectionKind>;
    inTitle: boolean;
    implicit: boolean;
    impliedBy?: string;
    /** Set for single words found by rarity: share of job postings that contain the word. */
    rareShare?: number;
}

export interface ExtractOptions {
    /** Company name, so its words aren't reported as distinctive ("Cloudflare"). */
    company?: string | null;
}

/** "AI Systems Engineer, Codex Agents" → "AI Systems Engineer" */
export function coreJobTitle(title: string): string {
    return title.split(/\s*[,(|–—]\s*|\s+-\s+/)[0]!.trim();
}

/**
 * Steps 2–4 of the keyword process: collect evidence for every keyword (where it
 * appears, how often), add implied skills, then assign tiers.
 */
export function extractKeywords(title: string | null, sections: Section[], options: ExtractOptions = {}): Keyword[] {
    const evidence = new Map<string, Evidence>();
    const get = (term: string, category: Category): Evidence => {
        let e = evidence.get(term);
        if (!e) {
            e = { term, category, count: 0, sections: new Set(), inTitle: false, implicit: false };
            evidence.set(term, e);
        }
        return e;
    };

    // Job title: the title itself, plus any skills named in it
    if (title) {
        const core = coreJobTitle(title);
        if (core) get(core, 'title').inTitle = true;
        for (const [entry] of matchSkills(title)) get(entry.term, entry.category).inTitle = true;
    }

    // Dictionary skills, section by section
    for (const section of sections) {
        const counted = COUNTED_SECTIONS.has(section.kind);
        for (const text of [...section.paragraphs, ...section.bullets]) {
            for (const [entry, n] of matchSkills(text)) {
                // ESCO is broad enough to match boilerplate ("sign language" in an
                // accommodations note): only trust it in the job's own sections
                if (!counted && entry.source === 'esco') continue;
                const e = get(entry.term, entry.category);
                e.sections.add(section.kind);
                if (counted) e.count += n;
            }
        }
    }

    // Repeated phrases the dictionary doesn't know
    const countedSections = sections.filter(s => COUNTED_SECTIONS.has(s.kind));
    const countedTexts = countedSections.flatMap(s => [...s.paragraphs, ...s.bullets]);
    const lowerTitle = title?.toLowerCase() ?? '';
    const known = new Set([...evidence.keys()].map(t => t.toLowerCase()));
    for (const { phrase, count } of findRepeatedPhrases(countedTexts)) {
        if (known.has(phrase)) continue;   // e.g. "account executive" when that's the title
        // Credit the whole title, not just the part before the comma:
        // "…Manager, Data Center Spares and RMA" names "data center"
        const inTitle = lowerTitle.includes(phrase);
        // Every word is common in job postings: boilerplate ("reasonable accommodations")
        if (!inTitle && !hasRareWord(phrase, 0.3)) continue;
        const e = get(phrase, 'unknown');
        e.count = count;
        e.inTitle = inTitle;
        for (const s of countedSections) {
            if ([...s.paragraphs, ...s.bullets].some(t => t.toLowerCase().includes(phrase))) e.sections.add(s.kind);
        }
    }

    // Acronyms the dictionary doesn't know (RMA, DCIM, CDN). Single words, so the
    // phrase step above never finds them. Keep ones that repeat, or that appear in
    // the title, requirements or nice-to-haves.
    const titleAcronyms = new Set(title ? acronymsIn(title) : []);
    const acronymCounts = countAcronyms(countedTexts);
    for (const word of new Set([...titleAcronyms, ...acronymCounts.keys()])) {
        if (known.has(word.toLowerCase()) || containsSkill(word)) continue;   // "SQL", "AI": already matched

        const sectionsWith = countedSections
            .filter(s => [...s.paragraphs, ...s.bullets].some(t => acronymsIn(t).includes(word)))
            .map(s => s.kind);
        const count = acronymCounts.get(word) ?? 0;
        const inTitle = titleAcronyms.has(word);
        const important = sectionsWith.includes('required') || sectionsWith.includes('preferred');
        if (count < 2 && !inTitle && !important) continue;

        const e = get(word, 'unknown');
        e.count = count;
        e.inTitle = inTitle;
        sectionsWith.forEach(kind => e.sections.add(kind));
    }

    // Distinctive single words: frequent here, rare across job postings in general
    // ("warranty", "spares"). Skips words already part of a keyword found above, and
    // the company's own name.
    const usedWords = new Set([...evidence.keys()].flatMap(t => wordTokens(t)));
    const exclude = new Set([...usedWords, ...wordTokens(options.company ?? '')]);
    for (const d of findDistinctiveWords(countedTexts, { exclude })) {
        if (containsSkill(d.display)) continue;
        const e = get(d.display, 'unknown');
        e.count = d.count;
        e.rareShare = d.share;
        const pattern = new RegExp(`(?<![a-z0-9])${d.word.replace(/[.+#]/g, '\\$&')}s?(?![a-z0-9])`);
        e.inTitle = pattern.test(lowerTitle);
        for (const s of countedSections) {
            if ([...s.paragraphs, ...s.bullets].some(t => pattern.test(t.toLowerCase()))) e.sections.add(s.kind);
        }
    }

    // Implied skills (only for keywords stated in the posting itself)
    for (const e of [...evidence.values()]) {
        if (e.implicit || (e.count === 0 && !e.inTitle)) continue;
        for (const impliedTerm of IMPLIES[e.term] ?? []) {
            if (evidence.has(impliedTerm)) continue;
            const implied = get(impliedTerm, skillByTerm(impliedTerm)?.category ?? 'hard');
            implied.implicit = true;
            implied.impliedBy = e.term;
        }
    }

    const keywords: Keyword[] = [...evidence.values()].map(e => {
        const base = {
            term: e.term,
            category: e.category,
            count: e.count,
            sections: [...e.sections],
            inTitle: e.inTitle,
            implicit: e.implicit,
        };
        const { tier, reasons } = assignTier(base);
        if (e.impliedBy) reasons.unshift(`Implied by ${e.impliedBy}`);
        if (e.rareShare !== undefined) reasons.push(rarityReason(e.rareShare));
        return { ...base, tier, reasons };
    });

    const isTitle = (k: Keyword) => (k.category === 'title' ? 0 : 1);
    return keywords.sort((a, b) =>
        a.tier - b.tier
        || isTitle(a) - isTitle(b)                      // job title first
        || Number(a.implicit) - Number(b.implicit)
        || b.count - a.count
        || a.term.localeCompare(b.term));
}

/** "In under 1% of job postings" / "In 2% of job postings" */
function rarityReason(share: number): string {
    const pct = share * 100;
    return pct < 1 ? 'Rare: in under 1% of job postings' : `Rare: in ${Math.round(pct)}% of job postings`;
}
