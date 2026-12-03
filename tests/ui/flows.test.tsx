// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { DEMO_KEY } from '../../src/state/store';
import { renderApp } from './setup';

describe('user flows', () => {
  it('Settings → Text size → Larger scales the page text and is saved', async () => {
    await renderApp('/settings');
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'large' } });
    await waitFor(() => expect(document.documentElement.dataset.text).toBe('large'));
    expect(JSON.parse(localStorage.getItem(DEMO_KEY)!).settings.textSize).toBe('large');
  });

  it('"Add to calendar" downloads an .ics file with this week and announces it', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = (b: Blob | MediaSource) => (blobs.push(b as Blob), 'blob:test');
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = vi.fn();
    await renderApp('/home');
    fireEvent.click(screen.getByRole('button', { name: /add to calendar/i }));
    expect(blobs).toHaveLength(1);
    expect(blobs[0]!.type).toBe('text/calendar');
    // jsdom's Blob has no .text(): read it the way a browser page would.
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blobs[0]!);
    });
    expect(text).toContain('BEGIN:VCALENDAR');
    expect(text).toContain('Learn JavaScript');
    expect(screen.getByText(/calendar file downloaded/i)).toBeTruthy();
  });

  it('"Why?" expands with a rule-based explanation when the AI is unavailable', async () => {
    await renderApp('/home');
    const week = screen.getByRole('region', { name: /this week/i });
    const why = within(week).getAllByRole('button', { name: /^why\?/i })[0]!;
    expect(why.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('true');
    const panel = document.getElementById(why.getAttribute('aria-controls')!)!;
    await waitFor(() => expect(within(panel).getByText(/AI is offline/i)).toBeTruthy());
  });

  it('ticking a task updates the hours done', async () => {
    await renderApp('/home');
    const week = screen.getByRole('region', { name: /this week/i });
    const meter = within(week).getByLabelText(/hours done/);
    expect(meter.getAttribute('aria-label')).toMatch(/^0 of/);
    fireEvent.click(within(week).getAllByRole('checkbox')[0]!);
    await waitFor(() => expect(within(week).getByLabelText(/hours done/).getAttribute('aria-label')).not.toMatch(/^0 of/));
  });

  it('opportunity tabs follow the ARIA tabs keyboard pattern', async () => {
    await renderApp('/opportunities');
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    tabs[0]!.focus();
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    await waitFor(() => expect(tabs[1]!.getAttribute('aria-selected')).toBe('true'));
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[0]!.tabIndex).toBe(-1);
  });

  it('screens that need a plan send a new student to the start', async () => {
    const { defaultState } = await import('../../src/state/store');
    await renderApp('/home', defaultState());
    expect(window.location.pathname).toBe('/start');
  });
});
