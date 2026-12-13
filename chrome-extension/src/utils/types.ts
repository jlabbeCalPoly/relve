// Shared types for the scrape pipeline:
// JSON-LD → description blocks → sections → tiered keywords

// --- Description ------------------------------------------------------------

/** One standardized line of a job description, whatever HTML it came from. */
export type Block =
    | { type: 'heading'; text: string; level: number }          // from <h1>–<h6>
    | { type: 'paragraph'; text: string; emphasized: boolean }  // emphasized = whole line bold/underlined
    | { type: 'bullet'; text: string; depth: number };          // <li>, or a line starting with •, -, 1.

export type SectionKind =
    | 'intro'
    | 'required'
    | 'preferred'
    | 'responsibilities'
    | 'role'
    | 'company'
    | 'compensation'
    | 'benefits'
    | 'other';

export interface Section {
    heading: string | null;
    kind: SectionKind;
    paragraphs: string[];
    bullets: string[];
}

// --- Keywords ---------------------------------------------------------------

export type Category =
    | 'title'      // the job title itself
    | 'tool'       // languages, frameworks, platforms: React, AWS, Python
    | 'hard'       // technical skills that aren't a single tool: distributed systems
    | 'cert'       // certifications
    | 'domain'     // industry terminology: fintech, LLMs
    | 'soft'       // communication, ownership
    | 'education'  // degrees and fields of study
    | 'unknown';   // repeated phrase not in the dictionary

/** 1 = highest ATS weight, 4 = lowest. */
export type Tier = 1 | 2 | 3 | 4;

export interface Keyword {
    term: string;
    category: Category;
    tier: Tier;
    /** Occurrences in the sections that matter (not company/benefits text). */
    count: number;
    sections: SectionKind[];
    inTitle: boolean;
    /** Not stated in the posting; implied by another keyword. */
    implicit: boolean;
    /** Human-readable explanation of the tier: "In requirements", "Mentioned 3×". */
    reasons: string[];
}

// --- Scrape result (returned from the page to the popup) ---------------------

export interface ScrapeResult {
    /** Where the job data came from: a site-specific adapter or JSON-LD. */
    source: 'greenhouse' | 'jsonld' | 'page';
    title: string | null;
    company: string | null;
    url: string;
    sections: Section[];
    keywords: Keyword[];
}
