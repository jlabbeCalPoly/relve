// Main UI
import { useState } from 'react';
import type { Keyword, ScrapeResult, Section, Tier } from '@/utils/types';

type Status = 'idle' | 'loading' | 'done' | 'error';

const SOURCE_LABELS: Record<ScrapeResult['source'], string> = {
    greenhouse: 'Greenhouse page',
    jsonld: 'JSON-LD (structured data)',
    page: 'Page content',
};

const TIER_LABELS: Record<Tier, string> = {
    1: 'Tier 1 · Highest',
    2: 'Tier 2 · High',
    3: 'Tier 3 · Moderate',
    4: 'Tier 4 · Low',
};

export default function App() {
    const [status, setStatus] = useState<Status>('idle');
    const [result, setResult] = useState<ScrapeResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function scrape() {
        setStatus('loading');
        setError(null);
        try {
            const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
            if (tab?.id == null) throw new Error('No active tab found.');

            const [injection] = await browser.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['/scrape.js'],
            });
            setResult((injection?.result as ScrapeResult | null | undefined) ?? null);
            setStatus('done');
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            setStatus('error');
        }
    }

    return (
        <main className="popup">
            <header className="header">
                <h1>Relve</h1>
                <button onClick={scrape} disabled={status === 'loading'}>
                    {status === 'loading' ? 'Scraping…' : 'Scrape this job'}
                </button>
            </header>

            {status === 'error' && <p className="message error">Couldn't scrape this page: {error}</p>}
            {status === 'done' && !result && (
                <p className="message">No job posting found on this page. The page needs section headings like "Requirements" or "Responsibilities", or job data in JSON-LD.</p>
            )}
            {status === 'done' && result && <Results result={result} />}
        </main>
    );
}

function Results({ result }: { result: ScrapeResult }) {
    const stated = result.keywords.filter(k => !k.implicit);
    const implied = result.keywords.filter(k => k.implicit);
    const tiers: Tier[] = [1, 2, 3, 4];

    return (
        <>
            <section className="job">
                <h2>{result.title ?? 'Untitled job'}</h2>
                {result.company && <p className="company">{result.company}</p>}
                <p className="source">Read from: {SOURCE_LABELS[result.source]}</p>
            </section>

            <section>
                <h3 className="section-title">Keywords</h3>
                {stated.length === 0 && <p className="message">No keywords found.</p>}
                {tiers.map(tier => {
                    const inTier = stated.filter(k => k.tier === tier);
                    if (inTier.length === 0) return null;
                    return (
                        <div key={tier} className="tier">
                            <h4 className={`tier-label tier-${tier}`}>{TIER_LABELS[tier]}</h4>
                            <KeywordChips keywords={inTier} />
                        </div>
                    );
                })}
                {implied.length > 0 && (
                    <div className="tier">
                        <h4 className="tier-label">Related skills (implied, not stated)</h4>
                        <KeywordChips keywords={implied} />
                    </div>
                )}
            </section>

            <details className="sections">
                <summary>Parsed sections ({result.sections.length})</summary>
                {result.sections.map((s, i) => <SectionView key={i} section={s} />)}
            </details>
        </>
    );
}

function KeywordChips({ keywords }: { keywords: Keyword[] }) {
    return (
        <ul className="chips">
            {keywords.map(k => (
                <li key={k.term} className={`chip ${k.category}`} title={k.reasons.join(' · ')}>
                    {k.term}
                    {k.count >= 2 && <span className="count">{k.count}</span>}
                </li>
            ))}
        </ul>
    );
}

function SectionView({ section }: { section: Section }) {
    return (
        <div className="parsed-section">
            <span className="kind">{section.kind}</span>
            <h4>{section.heading ?? '(intro)'}</h4>
            {section.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            {section.bullets.length > 0 && (
                <ul>{section.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
            )}
        </div>
    );
}
