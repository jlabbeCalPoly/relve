/*
 * Formats a given file (Currently the software_skills.json file) into a structure suitable for the application's use.
 */
import type { OnetRow } from '../definitions/interfaces';
import type { TechSkill, Pattern } from '../definitions/types';

// TODO: Switch to a dataset of vendors
const VENDORS = /^(microsoft|oracle|adobe|google|amazon|ibm|sap|apple|autodesk|salesforce|atlassian)\s+/i;

/** Rows repeat once per occupation: fold them into one skill per workplace_example. */
export function dedupe(rows: OnetRow[]): TechSkill[] {
    const bySkill = new Map<string, TechSkill>();
    for (const r of rows) {
        if (r.workplace_example === undefined) {
            continue;
        }
        if (bySkill.get(r.workplace_example) !== undefined) {
            continue;
        }
        bySkill.set(r.workplace_example, {
            skill: r.workplace_example.replace(/\s+software$/i, '')
        }); 
    };
    return [...bySkill.values()];
;
}

/**
 * O*NET names are written for catalogs, not postings: "Extensible markup language XML",
 * "Microsoft Excel", "Amazon Web Services AWS software". Derive the forms postings use.
 * isCommon: reject aliases that are everyday words ("Microsoft Word" → "word").
 */
export function onetPatterns(skills: TechSkill[]): Pattern<TechSkill>[] {
    const patterns: Pattern<TechSkill>[] = [];
    for (const s of skills) {
        const add = (phrase: string, exact = false) => patterns.push({ phrase, exact, value: s });
        add(s.skill);
        // Vendor prefix: "Microsoft Excel" → "Excel", unless what's left is an everyday word
        const base = s.skill.replace(VENDORS, '');
        if (base !== s.skill) add(base, base.length <= 3);
        // Trailing acronym after a spelled-out name: "Extensible markup language XML" → both parts.
        // Needs 2+ words before it, so "Atlassian JIRA" is a product name, not an acronym.
        // Only short acronyms must match in capitals ("SAS", "R"); "Jira" or "Json" can be written any way.
        const acronym = base.match(/^(\S+(?:\s+\S+)+?)\s+([A-Z][A-Z0-9+#&]{1,7})$/);
        if (acronym) { add(acronym[1]!); add(acronym[2]!, acronym[2]!.length <= 3); }
    }
    return patterns;
}