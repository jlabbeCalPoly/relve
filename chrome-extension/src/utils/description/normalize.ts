import type { Block } from '../types';
import { cleanText } from './text';

const BLOCK_TAGS = new Set([
    'P', 'DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'BLOCKQUOTE',
    'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'PRE',
    'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
]);
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const BOLD_TAGS = new Set(['STRONG', 'B', 'U']);
/** "• Go", "- Go", "* Go", "1. Go", "2) Go" */
const BULLET_GLYPH = /^(?:[•·▪◦‣●○■□–—*-]|\d{1,2}[.)])\s+/;

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

type Ctx =
    | { type: 'paragraph' }
    | { type: 'heading'; level: number }
    | { type: 'bullet'; depth: number; lines: number };

const visibleLength = (s: string) => s.replace(/\s/g, '').length;

/**
 * Turn any description HTML into a flat list of headings, paragraphs and bullets.
 *
 * Walks the whole DOM tree, collecting text into the current line. A line ends at a
 * block boundary (entering/leaving p, div, li, h2…) or a <br>. Inline tags (a, span,
 * strong…) are unwrapped; bold is kept only as a hint for heading detection.
 */
export function normalizeDescription(html: string): Block[] {
    // Full document wrapper: Chrome handles bare fragments, but some test DOMs don't.
    const doc = new DOMParser().parseFromString(
        `<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');

    const blocks: Block[] = [];
    let buf = '';
    let total = 0;   // visible characters in the current line
    let bold = 0;    // visible characters inside <strong>/<b>/<u>

    function flush(ctx: Ctx) {
        const text = cleanText(buf);
        const emphasized = total > 0 && bold === total;
        buf = ''; total = 0; bold = 0;
        if (!text) return;

        if (ctx.type === 'heading') {
            blocks.push({ type: 'heading', text, level: ctx.level });
        } else if (ctx.type === 'bullet' && ctx.lines++ === 0) {
            // Only the first line of an <li> is the bullet. Lines after a <br> inside it
            // become paragraphs so a heading hidden in a bullet can still be detected
            // (OpenAI's postings do this).
            blocks.push({ type: 'bullet', text: text.replace(BULLET_GLYPH, ''), depth: ctx.depth });
        } else if (BULLET_GLYPH.test(text)) {
            blocks.push({ type: 'bullet', text: text.replace(BULLET_GLYPH, ''), depth: 1 });
        } else {
            blocks.push({ type: 'paragraph', text, emphasized });
        }
    }

    function walkChildren(node: Node, ctx: Ctx, inBold: boolean, depth: number) {
        node.childNodes.forEach(child => walk(child, ctx, inBold, depth));
    }

    function walk(node: Node, ctx: Ctx, inBold: boolean, depth: number) {
        if (node.nodeType === TEXT_NODE) {
            const t = node.textContent ?? '';
            buf += t;
            total += visibleLength(t);
            if (inBold) bold += visibleLength(t);
            return;
        }
        if (node.nodeType !== ELEMENT_NODE) return;   // comments etc.

        const tag = (node as Element).tagName.toUpperCase();
        if (SKIP_TAGS.has(tag)) return;
        if (tag === 'BR') return flush(ctx);

        if (/^H[1-6]$/.test(tag)) {
            flush(ctx);
            const heading: Ctx = { type: 'heading', level: Number(tag[1]) };
            walkChildren(node, heading, inBold, depth);
            return flush(heading);
        }
        if (tag === 'UL' || tag === 'OL') {
            flush(ctx);
            walkChildren(node, ctx, inBold, depth + 1);
            return flush(ctx);
        }
        if (tag === 'LI') {
            flush(ctx);
            const bullet: Ctx = { type: 'bullet', depth: Math.max(depth, 1), lines: 0 };
            walkChildren(node, bullet, inBold, depth);
            return flush(bullet);
        }
        if (BLOCK_TAGS.has(tag)) {
            flush(ctx);
            walkChildren(node, ctx, inBold, depth);
            return flush(ctx);
        }

        // Inline tag: keep collecting into the same line
        walkChildren(node, ctx, inBold || BOLD_TAGS.has(tag), depth);
    }

    const root: Ctx = { type: 'paragraph' };
    walkChildren(doc.body, root, false, 0);
    flush(root);
    return blocks;
}
