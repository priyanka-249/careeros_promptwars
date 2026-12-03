// Colour contrast, checked from the design tokens themselves. axe cannot measure contrast in
// jsdom (no layout), so instead every text colour is checked against every surface it can sit on.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(__dirname, '../../src/styles/tokens.css'), 'utf8');

/** Reads a hex colour token (e.g. --muted) from tokens.css. */
function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(css);
  if (!m?.[1]) throw new Error(`Token --${name} is missing or not a 6-digit hex colour`);
  return m[1];
}

/** WCAG 2.1 relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG 2.1 contrast ratio between two colours (1–21). */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ['bg', 'surface-1', 'surface-2', 'surface-3'];
const TEXT = ['text', 'muted', 'faint', 'ember', 'ember-hi', 'bone', 'danger'];
const AA_TEXT = 4.5;

describe('colour contrast (WCAG 2.1 AA)', () => {
  it('computes known ratios correctly', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it.each(TEXT.flatMap((fg) => SURFACES.map((bg) => [fg, bg] as const)))('--%s text on --%s is at least 4.5:1', (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(['ember', 'ember-hi'])('dark text on a --%s button is at least 4.5:1', (fill) => {
    expect(contrast(token('ember-ink'), token(fill))).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
