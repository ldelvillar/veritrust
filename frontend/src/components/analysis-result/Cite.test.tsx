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

const card = () => screen.queryByRole('tooltip');

// Puts the cite's centre at a point on screen, since jsdom lays nothing out.
const moveCite = (link: HTMLElement, top: number) =>
  vi.spyOn(link, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + 16,
    left: 100,
    right: 116,
    width: 16,
    height: 16,
    x: 100,
    y: top,
    toJSON: () => ({}),
  });

describe('Cite', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens its source in a new tab and is described by its card', () => {
    render(<Cite reference={reference} />);

    const link = screen.getByRole('link', {
      name: 'Fuente 2: Cochrane Database Syst Rev, 2013 (se abre en una pestaña nueva)',
    });
    expect(link).toHaveAttribute('href', reference.source.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAccessibleDescription(/Vitamin C for preventing/);
  });

  describe('rule 1: opens on hover or focus', () => {
    it('shows the source and its stance on focus', async () => {
      render(<Cite reference={reference} stance="contradicts" />);

      await userEvent.tab();

      expect(card()).toHaveTextContent('Revisión sistemática · 2013');
      expect(card()).toHaveTextContent(reference.source.title);
      expect(card()).toHaveTextContent('Contradice');
    });

    it('shows no stance when it has none', async () => {
      render(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));

      expect(card()).not.toHaveTextContent(/Contradice|Respalda/);
    });
  });

  describe('rule 2: stays while the pointer or focus is on it', () => {
    it('closes a moment after the pointer leaves, unless it comes back', () => {
      vi.useFakeTimers();
      render(<Cite reference={reference} />);
      const cite = screen.getByRole('link').parentElement!;
      const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

      fireEvent.mouseEnter(cite);
      fireEvent.mouseLeave(cite);
      wait(100);
      expect(card()).toBeVisible();
      fireEvent.mouseEnter(cite);
      wait(200);
      expect(card()).toBeVisible();

      fireEvent.mouseLeave(cite);
      wait(200);
      expect(card()).toBeNull();
    });

    it('stays while the pointer rests on the number after focus leaves', async () => {
      render(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      await userEvent.tab();
      await userEvent.tab();

      expect(card()).toBeVisible();
    });

    it('stays while the pointer is on the card after focus leaves', async () => {
      render(<Cite reference={reference} />);

      await userEvent.tab();
      await userEvent.hover(card()!);
      await userEvent.tab();

      expect(card()).toBeVisible();
    });
  });

  describe('rule 3: Escape dismisses it until pointer and focus leave', () => {
    it('closes a card opened by hover', async () => {
      render(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      await userEvent.keyboard('{Escape}');

      expect(card()).toBeNull();
    });

    it('keeps a card closed while focus stays, and opens it on the next focus', async () => {
      render(<Cite reference={reference} />);

      await userEvent.tab();
      await userEvent.keyboard('{Escape}');
      expect(card()).toBeNull();

      await userEvent.tab();
      await userEvent.tab({ shift: true });
      expect(card()).toBeVisible();
    });
  });

  describe('rule 4: one card at a time', () => {
    const renderTwo = () => {
      render(
        <>
          <Cite reference={reference} />
          <Cite reference={{ ...reference, number: 3 }} />
        </>
      );
      return screen.getAllByRole('link');
    };
    const shownFor = (link: HTMLElement) =>
      screen.getByRole('tooltip').id === link.getAttribute('aria-describedby');

    it('closes the open card when another opens', async () => {
      const [first, second] = renderTwo();

      await userEvent.hover(first);
      await userEvent.hover(second);

      expect(screen.getAllByRole('tooltip')).toHaveLength(1);
      expect(shownFor(second)).toBe(true);
    });

    it('hides a focused card while another shows, and brings it back after', () => {
      vi.useFakeTimers();
      const [first, second] = renderTwo();

      act(() => first.focus());
      fireEvent.mouseEnter(second.parentElement!);
      expect(shownFor(second)).toBe(true);
      expect(screen.getAllByRole('tooltip')).toHaveLength(1);

      fireEvent.mouseLeave(second.parentElement!);
      act(() => vi.advanceTimersByTime(200));
      expect(shownFor(first)).toBe(true);
    });
  });

  describe('rule 5: follows its cite while it is visible', () => {
    it('stays open while the page scrolls', async () => {
      render(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      fireEvent.scroll(window);

      expect(card()).toBeVisible();
    });

    it('hides while its cite is off screen and comes back after', async () => {
      render(<Cite reference={reference} />);
      const link = screen.getByRole('link');

      await userEvent.tab();
      moveCite(link, -100);
      fireEvent.scroll(window);
      expect(card()).toBeNull();

      moveCite(link, 300);
      fireEvent.scroll(window);
      expect(card()).toBeVisible();
    });
  });
});
