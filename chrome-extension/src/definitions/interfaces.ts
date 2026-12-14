/**
 * Represents a row from the O*NET dataset containing information about workplace examples, element names, and demand indicators.
 * Each row has additional information, but they aren't relevant in the current stage of the application
 */
export interface OnetRow {
    workplace_example: string;
    //TODO, may want to incorportate later: element_name: string; 
}