// @vitest-environment jsdom
// axe-core on the interactive states a page scan never reaches: dialogs, mid-quiz, results and
// later onboarding steps, including the error state.
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { defaultState } from '../../src/state/store';
import { seededDemo } from '../../src/state/AppContext';
import { attemptsToday, pickQuestions } from '../../src/core/quiz';
import { questions } from '../../src/data';
import { DEMO_TODAY } from '../../src/data/demo';
import { axeViolations, renderApp } from './setup';

describe('accessibility of interactive states (axe-core, WCAG 2.1 A/AA)', () => {
  it('check-in dialog: both steps', async () => {
    await renderApp('/home');
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));
    const dialog = await screen.findByRole('dialog', { hidden: true });
    expect(await axeViolations(dialog)).toEqual([]);

    fireEvent.click(within(dialog).getByRole('button', { name: 'See next week', hidden: true }));
    await within(dialog).findByRole('button', { name: 'Accept plan', hidden: true });
    expect(await axeViolations(dialog)).toEqual([]);
  });

  it('a quiz in progress, after an answer is checked', async () => {
    await renderApp('/practice/js');
    const form = document.querySelector('form.qcard') as HTMLElement;
    fireEvent.click(within(form).getAllByRole('radio')[0]!);
    fireEvent.click(within(form).getByRole('button', { name: 'Check answer' }));
    await screen.findByRole('button', { name: /next question/i });
    expect(await axeViolations()).toEqual([]);
  });

  it('the quiz result screen, after a failed attempt with resources', async () => {
    const state = seededDemo();
    const shown = pickQuestions(questions, 'js', `${DEMO_TODAY}:${attemptsToday(state, 'js', DEMO_TODAY)}`);
    await renderApp('/practice/js', state);
    for (const [i, q] of shown.entries()) {
      const form = document.querySelector('form.qcard') as HTMLElement;
      // Always pick a wrong option, so the "not passed" screen (with resource links) shows.
      fireEvent.click(within(form).getAllByRole('radio')[(q.answer + 1) % 4]!);
      fireEvent.click(within(form).getByRole('button', { name: 'Check answer' }));
      fireEvent.click(await screen.findByRole('button', { name: i === shown.length - 1 ? /see my score/i : /next question/i }));
    }
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toMatch(/So close/);
    expect(await axeViolations()).toEqual([]);
  });

  it('onboarding: an error message, then the choice steps', async () => {
    await renderApp('/start', defaultState());
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/first name/);
    expect(await axeViolations()).toEqual([]);

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Asha' } });
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByRole('radiogroup')).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });
});
