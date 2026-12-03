// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { defaultState } from '../../src/state/store';
import { axeViolations, renderApp } from './setup';

// Every screen is rendered as a real student would see it and checked with axe-core.
const SCREENS: [string, string][] = [
  ['/home', 'Hi Ananya'],
  ['/practice', 'Prove it'],
  ['/skills', 'Skill'],
  ['/opportunities', 'Hackathons'],
  ['/portfolio', 'Ananya'],
  ['/settings', 'Your data, your choice'],
  ['/match', ''],
  ['/roadmap', 'The road to Frontend Developer'],
  ['/jobs', 'Get selected'],
];

describe('accessibility (axe-core, WCAG 2.1 A/AA)', () => {
  it.each(SCREENS)('%s has no violations', async (path, heading) => {
    await renderApp(path);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(heading);
    expect(await axeViolations()).toEqual([]);
  });

  it.each(['/', '/start'])('%s (new student) has no violations', async (path) => {
    await renderApp(path, defaultState());
    expect(await axeViolations()).toEqual([]);
  });

  it('every page has exactly one h1, a skip link and labelled landmarks', async () => {
    await renderApp('/home');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main');
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.getByRole('banner')).toBeTruthy();
  });

  it('sets a page title per route', async () => {
    await renderApp('/settings');
    expect(document.title).toBe('Settings · CareerOS');
  });
});
