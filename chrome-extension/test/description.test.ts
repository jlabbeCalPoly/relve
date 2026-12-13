import { describe, expect, it } from 'vitest';
import { classifyHeading, decodeIfEscaped, normalizeDescription, parseJobDescription } from '@/utils/description';
import { OPENAI, RAMP, fixture } from './helpers';

describe('normalizeDescription', () => {
    it('turns <h2> + <li><p> into headings and bullets (Ashby/Ramp style)', () => {
        const blocks = normalizeDescription(
            '<h2><strong>What You’ll Need</strong></h2><ul><li><p>Strong JavaScript</p></li><li><p>React</p></li></ul>');
        expect(blocks).toEqual([
            { type: 'heading', text: "What You'll Need", level: 2 },
            { type: 'bullet', text: 'Strong JavaScript', depth: 1 },
            { type: 'bullet', text: 'React', depth: 1 },
        ]);
    });

    it('splits paragraphs on <br> (OpenAI style)', () => {
        const blocks = normalizeDescription('<p>About The Team<br />The team builds things.</p>');
        expect(blocks.map(b => b.text)).toEqual(['About The Team', 'The team builds things.']);
    });

    it('marks a fully bold paragraph as emphasized (Greenhouse style)', () => {
        const [block] = normalizeDescription('<p><strong>Requirements</strong></p>');
        expect(block).toEqual({ type: 'paragraph', text: 'Requirements', emphasized: true });
    });

    it('keeps loose text in wrapper divs and records nested list depth', () => {
        const blocks = normalizeDescription('<div>Intro text<ul><li>Go<ul><li>Nested</li></ul></li></ul></div>');
        expect(blocks).toEqual([
            { type: 'paragraph', text: 'Intro text', emphasized: false },
            { type: 'bullet', text: 'Go', depth: 1 },
            { type: 'bullet', text: 'Nested', depth: 2 },
        ]);
    });

    it('turns "•" and "-" lines into bullets', () => {
        const blocks = normalizeDescription('<p>• TypeScript<br>- Node.js<br>1. Postgres</p>');
        expect(blocks.map(b => [b.type, b.text])).toEqual([
            ['bullet', 'TypeScript'], ['bullet', 'Node.js'], ['bullet', 'Postgres'],
        ]);
    });

    it('skips empty spacer elements', () => {
        expect(normalizeDescription('<p style="min-height:1.5em"></p><div> </div>')).toEqual([]);
    });

    it('treats text after a <br> inside a bullet as a paragraph, not part of the bullet', () => {
        const blocks = normalizeDescription('<ul><li><p>Ship things.<br /><br />Bonus Points</p></li></ul>');
        expect(blocks).toEqual([
            { type: 'bullet', text: 'Ship things.', depth: 1 },
            { type: 'paragraph', text: 'Bonus Points', emphasized: false },
        ]);
    });
});

describe('decodeIfEscaped', () => {
    it('decodes escaped HTML', () => {
        expect(decodeIfEscaped('&lt;p&gt;Hi&lt;/p&gt;')).toBe('<p>Hi</p>');
    });

    it('leaves real HTML alone, even with an escaped "<5"', () => {
        const html = '<p>&lt;5 years</p>';
        expect(decodeIfEscaped(html)).toBe(html);
    });
});

describe('classifyHeading', () => {
    it.each([
        ["What You'll Need", 'required'],
        ['You Might Be A Good Fit If You', 'required'],
        ['Preferred qualifications', 'preferred'],
        ['Nice to Haves', 'preferred'],
        ['Bonus Points', 'preferred'],
        ["What You'll Do", 'responsibilities'],
        ['About the Role', 'role'],
        ['About OpenAI', 'company'],
        ['Compensation', 'compensation'],
        ['Ramp Benefits', 'benefits'],
    ] as const)('%s → %s', (heading, kind) => {
        expect(classifyHeading(heading)).toBe(kind);
    });

    it('keeps unrecognized headings right after benefits as benefits', () => {
        expect(classifyHeading('United States', 'benefits')).toBe('benefits');
        expect(classifyHeading('United States', 'role')).toBe('other');
    });
});

describe('parseJobDescription', () => {
    it('parses the Ramp posting (<h2> headings)', () => {
        const sections = parseJobDescription(fixture(RAMP));
        expect(sections.map(s => [s.kind, s.heading])).toEqual([
            ['company', 'About Ramp'],
            ['role', 'About the Role'],
            ['responsibilities', "What You'll Do"],
            ['required', "What You'll Need"],
            ['preferred', 'Nice to Haves'],
            ['compensation', 'Compensation'],
            ['benefits', 'Ramp Benefits'],
            ['benefits', 'United States'],
            ['benefits', 'Other notices'],
            ['company', 'Ramp Applicant Privacy Notice'],   // legal boilerplate
        ]);
        const required = sections.find(s => s.kind === 'required')!;
        expect(required.bullets).toHaveLength(6);
        expect(required.bullets[1]).toBe('Strong JavaScript fundamentals and attention to visual and product details');
    });

    it('parses the OpenAI posting (headings as plain lines between <br>s)', () => {
        const sections = parseJobDescription(fixture(OPENAI));
        expect(sections.map(s => [s.kind, s.heading])).toEqual([
            ['other', 'AI Systems Engineer - Codex Core Agents'],
            ['role', 'About The Team'],
            ['role', 'About The Role'],
            ['responsibilities', "What You'll Do"],
            ['required', 'You Might Be A Good Fit If You'],
            ['preferred', 'Bonus Points'],
            ['company', 'About OpenAI'],
            ['company', 'OpenAI Global Applicant Privacy Policy'],   // legal boilerplate
        ]);
        expect(sections.find(s => s.kind === 'responsibilities')!.bullets).toHaveLength(7);
        expect(sections.find(s => s.kind === 'required')!.bullets).toHaveLength(7);
        expect(sections.find(s => s.kind === 'preferred')!.bullets).toHaveLength(5);
    });

    it('returns one intro section when there are no headings', () => {
        const sections = parseJobDescription('<p>We need someone who knows Python.</p>');
        expect(sections).toEqual([
            { heading: null, kind: 'intro', paragraphs: ['We need someone who knows Python.'], bullets: [] },
        ]);
    });
});
