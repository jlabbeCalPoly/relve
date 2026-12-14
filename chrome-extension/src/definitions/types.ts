export type TechSkill = { 
    skill: string;
}

/** A token with its position in the original text, so exact-case checks can look at the source. */
export interface Token { 
    text: string; 
    lower: string; 
    start: number; 
    end: number 
}

export interface Pattern<T> {
    /** The alias as written, e.g. "Excel" or "extensible markup language". */
    phrase: string;
    /** Must match with the same capitals (for short or ambiguous aliases: "Go", "SAP"). */
    exact?: boolean;
    value: T;
}

export interface Match<T> { 
    value: T; 
    phrase: string; 
    start: number; 
    end: number /* token indexes, end exclusive */ 
}