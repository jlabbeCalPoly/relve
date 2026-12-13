import { describe, expect, it } from 'vitest';
import { matchSkills } from '@/utils/keywords';
import { scrapeDocument } from '@/utils/scrape';
import { GREENHOUSE_PEOPLE_OPS_PAGE, fixture, parseHtml } from './helpers';

const terms = (text: string) => [...matchSkills(text).keys()].map(entry => entry.term);

describe('business tools', () => {
    it('matches Excel and Google Sheets written with a slash', () => {
        expect(terms('You are proficient using Excel/Google Sheets.').sort()).toEqual(['Excel', 'Google Sheets']);
    });

    it('does not mistake "excellent" or "excellence" for Excel', () => {
        expect(terms('Excellent communication. Drive operational excellence.')).not.toContain('Excel');
    });

    it('matches ambiguous tool names only when capitalized', () => {
        expect(terms('We use Slack and Greenhouse daily.').sort()).toEqual(['Greenhouse', 'Slack']);
        expect(terms('Some slack in the schedule; a greenhouse gas report.')).toEqual([]);
    });

    it('makes the tools in a non-technical posting Tier 1 requirements', () => {
        const keywords = scrapeDocument(
            parseHtml(fixture(GREENHOUSE_PEOPLE_OPS_PAGE)), 'https://job-boards.greenhouse.io/cloudflare/jobs/8462535')!.keywords;
        for (const tool of ['Excel', 'Google Sheets', 'Workday', 'Greenhouse', 'Zendesk', 'HRIS']) {
            expect(keywords.find(k => k.term === tool), tool).toMatchObject({ tier: 1 });
        }
    });
});
