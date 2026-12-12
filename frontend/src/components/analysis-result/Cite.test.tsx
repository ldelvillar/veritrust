import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import Cite from './Cite';

const reference: NumberedSource = {
  number: 2,
  source: {
    title: 'Vitamin C for preventing and treating the common cold',
    url: 'https://doi.org/10.1002/14651858.CD000980.pub4',
    database: 'pubmed',
    source: 'Cochrane Database Syst Rev',
    year: '2013',
    study_type: 'systematic_review',
    quote: null,
    quote_es: null,
    statements: null,
  },
};

describe('Cite', () => {
  it('opens its source in a new tab', () => {
    render(<Cite reference={reference} />);

    const link = screen.getByRole('link', {
      name: 'Fuente 2: Cochrane Database Syst Rev, 2013 (se abre en una pestaña nueva)',
    });
    expect(link).toHaveAttribute('href', reference.source.url);
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows the source and its stance on focus, and hides them on Escape', async () => {
    render(<Cite reference={reference} stance="contradicts" />);

    await userEvent.tab();
    const card = screen.getByRole('tooltip');
    expect(card).toHaveTextContent('Revisión sistemática · 2013');
    expect(card).toHaveTextContent(reference.source.title);
    expect(card).toHaveTextContent('Contradice');

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('closes a card opened by hover on Escape', async () => {
    render(<Cite reference={reference} />);

    await userEvent.hover(screen.getByRole('link'));
    expect(screen.getByRole('tooltip')).toBeVisible();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('closes a card a moment after the pointer leaves, unless it comes back', () => {
    vi.useFakeTimers();
    render(<Cite reference={reference} />);
    const cite = screen.getByRole('link').parentElement!;
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

    fireEvent.mouseEnter(cite);
    fireEvent.mouseLeave(cite);
    wait(100);
    expect(screen.getByRole('tooltip')).toBeVisible();
    fireEvent.mouseEnter(cite);
    wait(200);
    expect(screen.getByRole('tooltip')).toBeVisible();

    fireEvent.mouseLeave(cite);
    wait(200);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('stays open while the page scrolls', async () => {
    render(<Cite reference={reference} />);

    await userEvent.hover(screen.getByRole('link'));
    fireEvent.scroll(window);

    expect(screen.getByRole('tooltip')).toBeVisible();
  });

  it('keeps the card while the pointer rests on the number after focus leaves', async () => {
    render(<Cite reference={reference} />);

    await userEvent.hover(screen.getByRole('link'));
    await userEvent.tab();
    await userEvent.tab();

    expect(screen.getByRole('tooltip')).toBeVisible();
  });

  it('closes an open card when another opens', async () => {
    render(
      <>
        <Cite reference={reference} />
        <Cite reference={{ ...reference, number: 3 }} />
      </>
    );
    const [first, second] = screen.getAllByRole('link');

    await userEvent.hover(first);
    await userEvent.hover(second);

    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(second).toHaveAccessibleDescription(/Vitamin C/);
    expect(screen.getByRole('tooltip').id).toBe(
      second.getAttribute('aria-describedby')
    );
  });

  it('keeps the card while the pointer is on it after the link loses focus', async () => {
    render(<Cite reference={reference} />);

    await userEvent.tab();
    await userEvent.hover(screen.getByRole('tooltip'));
    await userEvent.tab();

    expect(screen.getByRole('tooltip')).toBeVisible();
  });

  it('describes its link with the card', () => {
    render(<Cite reference={reference} />);

    expect(screen.getByRole('link')).toHaveAccessibleDescription(
      /Vitamin C for preventing and treating the common cold/
    );
  });

  it('shows no stance when it has none', async () => {
    render(<Cite reference={reference} />);

    await userEvent.hover(screen.getByRole('link'));
    expect(screen.getByRole('tooltip')).not.toHaveTextContent('Contradice');
    expect(screen.getByRole('tooltip')).not.toHaveTextContent('Respalda');
  });
});
