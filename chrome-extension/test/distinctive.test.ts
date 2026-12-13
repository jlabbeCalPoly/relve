import { describe, expect, it } from 'vitest';
import { findDistinctiveWords, hasRareWord, WORD_STATS } from '@/utils/keywords';
import { scrapeDocument } from '@/utils/scrape';
import type { WordStats } from '@/utils/keywords/words';
import { GREENHOUSE_RMA_PAGE, fixture, parseHtml } from './helpers';

// 100 postings: "experience" and "team" are in nearly all of them, "vendor" in a few
const stats: WordStats = { docs: 100, df: { experience: 98, team: 95, vendor: 2, inventory: 40 } };

describe('findDistinctiveWords', () => {
    const texts = [
        'Experience with warranty claims and vendor warranty terms.',
        'Team experience. Manage vendors and warranty recovery.',
        'Strong experience with the team. Inventory and inventory.',
    ];

    it('finds words rare across postings and counts them', () => {
        const words = findDistinctiveWords(texts, {}, stats);
        expect(words[0]).toMatchObject({ word: 'warranty', count: 3, share: 0 });
    });

    it('folds plurals into the singular', () => {
        expect(findDistinctiveWords(texts, {}, stats).find(w => w.word === 'vendor')?.count).toBe(2);
    });

    it('drops words common across postings, however often they repeat here', () => {
        const words = findDistinctiveWords(texts, {}, stats).map(w => w.word);
        expect(words).not.toContain('experience');   // in 98% of postings
        expect(words).not.toContain('inventory');    // in 40%
    });

    it('skips words seen once, verb forms and excluded words', () => {
        const words = findDistinctiveWords(
            ['Repaired units were repaired. Acme and Acme. Recovery once.'], { exclude: new Set(['acme']) }, stats);
        expect(words).toEqual([]);
    });

    it('keeps the usual spelling for display', () => {
        const words = findDistinctiveWords(['Kubernetes clusters. kubernetes. Kubernetes.'], {}, stats);
        expect(words[0]?.display).toBe('Kubernetes');
    });
});

describe('hasRareWord', () => {
    it('is false when every word is common in job postings', () => {
        expect(hasRareWord('team experience', 0.3, stats)).toBe(false);
        expect(hasRareWord('vendor experience', 0.3, stats)).toBe(true);
    });
});

describe('word stats data', () => {
    it('is built from enough postings to be meaningful', () => {
        expect(WORD_STATS.docs).toBeGreaterThan(500);
        expect(WORD_STATS.df.experience! / WORD_STATS.docs).toBeGreaterThan(0.8);
    });
});

describe('combined with the skill list (Cloudflare posting)', () => {
    const keywords = () => scrapeDocument(
        parseHtml(fixture(GREENHOUSE_RMA_PAGE)), 'https://job-boards.greenhouse.io/cloudflare/jobs/8384330')!.keywords;

    it('adds distinctive words with their counts and a rarity reason', () => {
        const warranty = keywords().find(k => k.term === 'warranty');
        expect(warranty?.count).toBeGreaterThanOrEqual(5);
        expect(warranty?.reasons.some(r => r.startsWith('Rare:'))).toBe(true);
        expect(keywords().find(k => k.term === 'spares')).toMatchObject({ tier: 1, inTitle: true });
    });

    it('leaves out filler, the company name and boilerplate phrases', () => {
        const terms = keywords().map(k => k.term.toLowerCase());
        for (const filler of ['experience', 'team', 'cloudflare', 'repaired', 'reasonable accommodations']) {
            expect(terms).not.toContain(filler);
        }
    });

    it('does not repeat words already covered by skills, phrases or acronyms', () => {
        const terms = keywords().map(k => k.term.toLowerCase());
        expect(terms.filter(t => t === 'rma')).toHaveLength(1);
        expect(terms).not.toContain('center');   // part of "data center"
    });
});
