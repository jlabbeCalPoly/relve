import { describe, expect, it } from 'vitest';
import { parseJobDescription } from '@/utils/description';
import { findJobSource, fromJsonLd, jobPostingHtml, readJobFromPage, scrapeDocument } from '@/utils/scrape';
import { isVisible } from '@/utils/scrape/page';
import { GOOGLE_PAGE, META_PAGE, fixture, parseHtml } from './helpers';

const META_URL = 'https://www.metacareers.com/profile/job_details/1952991802037374/';
const kinds = (html: string) => parseJobDescription(html).map(s => [s.kind, s.heading]);

describe('jobPostingHtml (all JSON-LD fields)', () => {
    it('adds responsibilities and qualifications under their own headings', () => {
        const html = jobPostingHtml({
            '@type': 'JobPosting',
            description: '<p>Intro.</p>',
            responsibilities: 'Ship code&nbsp;Review designs',
            qualifications: ['Python', 'SQL'],
        });
        expect(kinds(html)).toEqual([['intro', null], ['responsibilities', 'Responsibilities'], ['required', 'Qualifications']]);
        expect(parseJobDescription(html)[1]!.bullets).toEqual(['Ship code', 'Review designs']);
    });

    it('skips a field already written out in the description', () => {
        const html = jobPostingHtml({
            '@type': 'JobPosting',
            description: '<h2>What you will do</h2><ul><li>Ship code to production every week</li></ul>',
            responsibilities: 'Ship code to production every week',
        });
        expect(html.match(/Ship code/g)).toHaveLength(1);
    });

    it('reads object fields like educationRequirements.credentialCategory', () => {
        const html = jobPostingHtml({
            '@type': 'JobPosting',
            description: '',
            educationRequirements: { '@type': 'EducationalOccupationalCredential', credentialCategory: 'bachelor degree' },
        });
        expect(html).toContain('<h2>Education requirements</h2><ul><li>bachelor degree</li></ul>');
    });

    it('decodes an escaped description before adding headings', () => {
        const html = jobPostingHtml({ '@type': 'JobPosting', description: '&lt;p&gt;Intro&lt;/p&gt;', skills: 'Go' });
        expect(html).toContain('<p>Intro</p>');
    });

    it('reads all of Meta\'s JSON-LD fields', () => {
        const job = fromJsonLd(parseHtml(fixture(META_PAGE)))!;
        expect(kinds(job.descriptionHtml).map(([k]) => k)).toEqual(['intro', 'responsibilities', 'required']);
    });
});

describe('readJobFromPage (general page reader)', () => {
    it('finds the description in a page full of menus and footers', () => {
        const doc = parseHtml(`
            <nav><a>Jobs</a><h2>Requirements for using this site</h2></nav>
            <main><div><h1>Data Analyst</h1><button>Apply now</button>
                <p>Join our analytics team.</p>
                <h3>What you'll do</h3><ul><li>Build dashboards</li></ul>
                <h3>Requirements</h3><ul><li>SQL</li></ul>
            </div><aside><h3>Similar jobs</h3></aside></main>
            <footer><h2>Benefits</h2><p>Footer text</p></footer>`);
        const job = readJobFromPage(doc)!;
        expect(job.title).toBe('Data Analyst');
        expect(kinds(job.descriptionHtml)).toEqual([['intro', null], ['responsibilities', "What you'll do"], ['required', 'Requirements']]);
        expect(job.descriptionHtml).not.toMatch(/Apply now|Footer text|Similar jobs|Data Analyst/);
    });

    it('recognizes bold lines used as headings', () => {
        const doc = parseHtml(`<div><p><strong>Responsibilities</strong></p><p>Own the roadmap and work with every team in the company on planning.</p>
            <p><strong>Qualifications</strong></p><p>Five years of product management experience in a fast-moving software company.</p></div>`);
        expect(kinds(readJobFromPage(doc)!.descriptionHtml).map(([k]) => k)).toContain('required');
    });

    it('returns null on a page without job sections', () => {
        expect(readJobFromPage(parseHtml('<h1>Blog</h1><p>Hello world.</p><footer><h2>Requirements</h2></footer>'))).toBeNull();
    });
});

describe('choosing a source (Meta)', () => {
    const result = () => scrapeDocument(parseHtml(fixture(META_PAGE)), META_URL)!;

    it('prefers the page when it splits requirements and nice-to-haves', () => {
        expect(result().source).toBe('page');
        expect(result().sections.map(s => [s.kind, s.heading])).toEqual([
            ['intro', null],
            ['responsibilities', 'Software Engineering Intern Responsibilities'],
            ['required', 'Minimum Qualifications'],
            ['preferred', 'Preferred Qualifications'],
            ['company', 'About Meta'],
            ['company', 'Equal Employment Opportunity'],
        ]);
    });

    it("keeps JSON-LD's exact title and company", () => {
        expect(result()).toMatchObject({ title: 'Software Engineering Intern', company: 'Meta' });
    });

    it('leaves out navigation, the chat widget and the footer', () => {
        const text = result().sections.flatMap(s => [...s.paragraphs, ...s.bullets]).join(' ');
        expect(text).not.toMatch(/Skip to main content|Recruiters can view|Find your role|Apply now|Technology Teams/);
    });

    it('finds the required languages as Tier 1 keywords', () => {
        const tier1 = result().keywords.filter(k => k.tier === 1).map(k => k.term);
        expect(tier1).toEqual(expect.arrayContaining(['Java', 'Python', 'C++', 'JavaScript']));
    });

    it('keeps JSON-LD when it is as complete as the page', () => {
        const ld = JSON.stringify({ '@type': 'JobPosting', title: 'Engineer',
            description: '<h2>Responsibilities</h2><ul><li>Build</li></ul><h2>Requirements</h2><ul><li>Go</li></ul>' });
        const doc = parseHtml(`<script type="application/ld+json">${ld}</script>
            <div><h1>Engineer</h1><h2>Responsibilities</h2><ul><li>Build things that matter for customers every day</li></ul>
            <h2>Requirements</h2><ul><li>Go and distributed systems experience at scale</li></ul></div>`);
        expect(findJobSource(doc, 'https://example.com/job')?.source).toBe('jsonld');
    });
});

describe('pages with other jobs on them (Google Careers)', () => {
    const URL_ = 'https://www.google.com/about/careers/applications/jobs/results/75184274717713094';
    const result = () => scrapeDocument(parseHtml(fixture(GOOGLE_PAGE)), URL_)!;

    it('reads only the open job, not the hidden results list', () => {
        expect(result().sections.map(s => [s.kind, s.heading])).toEqual([
            ['intro', null],
            ['required', 'Minimum qualifications'],
            ['preferred', 'Preferred qualifications'],
            ['role', 'About the job'],
            ['responsibilities', 'Responsibilities'],
            ['company', 'Legal notices'],
        ]);
    });

    it("doesn't pick up skills from other jobs in the list", () => {
        const terms = result().keywords.map(k => k.term);
        for (const other of ['Python', 'Kotlin', 'Rust', 'Kubernetes', 'LLMs', 'Machine learning']) {
            expect(terms, other).not.toContain(other);
        }
        expect(terms).toEqual(expect.arrayContaining(['Java', 'C++', 'Go', 'SQL']));
    });

    it('finds the title from <title> without the site name', () => {
        const doc = parseHtml(fixture(GOOGLE_PAGE));
        doc.querySelector('meta[property="og:title"]')!.remove();
        expect(readJobFromPage(doc)?.title).toBe('Software Engineer, Knowledge Catalog Data Products');
    });

    it('moves legal boilerplate out of the job sections', () => {
        const responsibilities = result().sections.find(s => s.kind === 'responsibilities')!;
        expect(responsibilities.paragraphs).toEqual([]);
        expect(result().keywords.map(k => k.term.toLowerCase())).not.toContain('resumes');
    });

    it('refuses a results page instead of mixing jobs together', () => {
        const cards = [1, 2, 3].map(n => `<li><h3>Job ${n}</h3><h4>Minimum qualifications</h4><ul><li>Skill ${n} and more text to read</li></ul></li>`).join('');
        expect(readJobFromPage(parseHtml(`<title>Search Jobs</title><main><ul>${cards}</ul></main>`))).toBeNull();
    });
});

describe('list + details layout (Google Careers on a wide screen)', () => {
    // On a wide screen the job list stays visible on the left: one link card per job,
    // the selected job's card carrying the same title as the job on the right
    const wideLayout = () => {
        const doc = parseHtml(fixture(GOOGLE_PAGE));
        const cards = [
            ['Software Engineer, Knowledge Catalog Data Products', 'Bengaluru, Karnataka, India'],
            ['Senior Software Engineer, AI/ML GenAI, Google Ads', 'Mountain View, CA, USA'],
            ['Software Engineer', 'Belo Horizonte, Minas Gerais, Brazil'],
            ['Software Engineer, Engineering Productivity', 'San Jose, CA, USA'],
        ].map(([title, place]) => `<li><div><a href="#"><h3>${title}</h3><span>${place}</span></a></div></li>`).join('');
        const detail = doc.querySelector('[role="presentation"]')!;
        detail.insertAdjacentHTML('afterbegin', `<ul>${cards}</ul>`);
        return doc;
    };
    const result = () => scrapeDocument(wideLayout(), 'https://www.google.com/about/careers/applications/jobs/results/75184274717713094')!;

    it('reads the selected job, not the job cards on the left', () => {
        const text = result().sections.flatMap(s => [s.heading ?? '', ...s.paragraphs, ...s.bullets]).join(' ');
        expect(text).not.toMatch(/AI\/ML GenAI|Belo Horizonte|Engineering Productivity/);
        expect(result().sections.map(s => s.kind)).toEqual(['intro', 'required', 'preferred', 'role', 'responsibilities', 'company']);
    });

    it('takes the title from the page when og:title still names the previous job', () => {
        const doc = wideLayout();
        // Switching jobs without a reload: <title> and the heading update, og:title doesn't
        doc.querySelector('meta[property="og:title"]')!.setAttribute('content', 'Senior Software Engineer, AI/ML GenAI, Google Ads');
        expect(readJobFromPage(doc)?.title).toBe('Software Engineer, Knowledge Catalog Data Products');
        expect(readJobFromPage(doc)?.descriptionHtml).toContain('Knowledge Catalog engineering');
    });

    it('drops lists that are mostly links, even inside the job area', () => {
        const doc = parseHtml(`<div><h1>Analyst</h1><h3>Responsibilities</h3><ul><li>Build reports for the finance team every week</li></ul>
            <h3>Requirements</h3><ul><li>SQL and Excel experience in a business setting</li></ul>
            <ul><li><a href="#">Similar job one</a></li><li><a href="#">Similar job two</a></li><li><a href="#">Similar job three</a></li></ul></div>`);
        expect(readJobFromPage(doc)!.descriptionHtml).not.toContain('Similar job');
    });
});

describe('isVisible', () => {
    it('treats hidden ancestors, the hidden attribute and display:none as hidden', () => {
        const doc = parseHtml('<div style="visibility:hidden"><p id="a">a</p></div><div hidden><p id="b">b</p></div>'
            + '<p id="c" style="display:none">c</p><div aria-hidden="true"><p id="d">d</p></div>');
        const visible = (id: string) => isVisible(doc.getElementById(id)!);
        expect([visible('a'), visible('b'), visible('c')]).toEqual([false, false, false]);
        expect(visible('d')).toBe(true);   // aria-hidden doesn't hide (Meta sets it on the whole page)
    });
});
