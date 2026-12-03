// @vitest-environment jsdom
// End-to-end student journeys through the real UI (jsdom + Testing Library), with the AI offline.
import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { defaultState, DEMO_KEY, STORAGE_KEY } from '../../src/state/store';
import { seededDemo } from '../../src/state/AppContext';
import { attemptsToday, pickQuestions } from '../../src/core/quiz';
import { questions } from '../../src/data';
import { DEMO_TODAY } from '../../src/data/demo';
import { addDays } from '../../src/core/date';
import { renderApp } from './setup';

const next = () => fireEvent.click(screen.getByRole('button', { name: /^(next|see my matches)/i }));

describe('student journeys', () => {
  it('onboarding: validates each step, then lands on ranked matches', async () => {
    await renderApp('/start', defaultState());

    next();
    expect((await screen.findByRole('alert')).textContent).toMatch(/first name/i);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ravi Kumar' } });
    next();

    // Answer every remaining step with its first choice (two for "pick two") until the wizard ends.
    for (let guard = 0; guard < 20 && window.location.pathname === '/start'; guard++) {
      const fieldset = document.querySelector('fieldset.step') as HTMLElement;
      const boxes = within(fieldset).queryAllByRole('checkbox');
      if (boxes.length) boxes.slice(0, 2).forEach((b) => fireEvent.click(b));
      for (const group of fieldset.querySelectorAll('fieldset')) {
        const first = group.querySelector('input[type=radio]');
        if (first) fireEvent.click(first);
      }
      const radio = within(fieldset).queryAllByRole('radio')[0];
      if (radio && !fieldset.querySelector('fieldset')) fireEvent.click(radio);
      next();
      await act(async () => {});
    }

    await waitFor(() => expect(window.location.pathname).toBe('/match'));
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY)!);
    expect(saved.profile.name).toBe('Ravi'); // first name only, as the privacy note promises
  });

  it('check-in: mark the week, review what changed, accept, and the next week starts', async () => {
    const state = seededDemo();
    await renderApp('/home', state);
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));
    const dialog = await screen.findByRole('dialog', { hidden: true });
    expect(dialog.hasAttribute('open')).toBe(true);

    // Mark everything Done.
    for (const group of within(dialog).getAllByRole('group', { hidden: true })) {
      fireEvent.click(within(group).getByLabelText('Done'));
    }
    expect(within(dialog).getByText(/100% of this week's hours, enough to keep your streak/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'See next week', hidden: true }));

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Accept plan', hidden: true }));

    await waitFor(() => expect(dialog.hasAttribute('open')).toBe(false));
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY)!);
    expect(saved.weeks).toHaveLength(state.weeks.length + 1);
    expect(saved.weeks.at(-2).checkedIn).toBe(true);
    expect(saved.weeks.at(-2).completion).toBe(1);
    expect(await screen.findByText(/Plan accepted/)).toBeTruthy();
  });

  it('exam week: ticking it shrinks next week to one small task', async () => {
    await renderApp('/home');
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));
    const dialog = await screen.findByRole('dialog', { hidden: true });
    fireEvent.click(within(dialog).getByRole('button', { name: 'See next week', hidden: true }));
    const exam = await within(dialog).findByRole('checkbox', { hidden: true });
    fireEvent.click(exam);
    await waitFor(() => expect(dialog.querySelectorAll('.proposal > li')).toHaveLength(1));
    expect(within(dialog).getByText(/1 of \d+ h|of 1 h/)).toBeTruthy();
  });

  it('skill quiz: answering 5 of 5 verifies JavaScript and raises its level', async () => {
    const state = seededDemo();
    const shown = pickQuestions(questions, 'js', `${DEMO_TODAY}:${attemptsToday(state, 'js', DEMO_TODAY)}`);
    await renderApp('/practice/js', state);

    for (const [i, q] of shown.entries()) {
      const form = document.querySelector('form.qcard') as HTMLElement;
      fireEvent.click(within(form).getAllByRole('radio')[q.answer]!);
      fireEvent.click(within(form).getByRole('button', { name: 'Check answer' }));
      fireEvent.click(await screen.findByRole('button', { name: i === shown.length - 1 ? /see my score/i : /next question/i }));
    }

    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('JavaScript verified.');
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY)!);
    expect(saved.verified.js).toBe(DEMO_TODAY);
    expect(saved.profile.skills.js).toBe(state.profile!.skills.js! + 1);
  });

  it('a week left open for 14+ days lapses, carries work over and says so', async () => {
    const state = seededDemo();
    const last = state.weeks.at(-1)!;
    state.weeks[state.weeks.length - 1] = { ...last, start: addDays(DEMO_TODAY, -15) };
    await renderApp('/home', state);
    expect(await screen.findByText(/you missed a check-in/i)).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY)!);
    expect(saved.weeks).toHaveLength(state.weeks.length + 1);
  });

  it('Settings → Reset all data deletes the profile and the demo copy after a confirm step', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seededDemo()));
    localStorage.setItem(DEMO_KEY, JSON.stringify(seededDemo()));
    await renderApp('/settings');
    // Leave demo mode first so the button deletes real data.
    fireEvent.click(screen.getAllByRole('button', { name: 'Exit demo' })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Reset all data' }));
    const confirm = screen.getByRole('button', { name: 'Yes, delete everything' });
    expect(document.activeElement).toBe(confirm); // focus moves to the confirm button
    fireEvent.click(confirm);
    // The demo copy is gone, and the saved student is back to an empty profile.
    await waitFor(() => expect(localStorage.getItem(DEMO_KEY)).toBeNull());
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')?.profile ?? null).toBeNull();
    expect(window.location.pathname).toBe('/');
  });
});
