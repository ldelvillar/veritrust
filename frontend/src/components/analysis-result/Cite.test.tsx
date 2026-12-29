import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import { renderWithIntl } from '@/test/intl';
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
    renderWithIntl(<Cite reference={reference} />);

    const link = screen.getByRole('link', {
      name: 'Fuente 2: Cochrane Database Syst Rev, 2013 (se abre en una pestaña nueva)',
    });
    expect(link).toHaveAttribute('href', reference.source.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAccessibleDescription(/Vitamin C for preventing/);
  });

  describe('opening on hover or focus', () => {
    it('shows the source and its stance on focus', async () => {
      renderWithIntl(<Cite reference={reference} stance="contradicts" />);

      await userEvent.tab();

      expect(card()).toHaveTextContent('Revisión sistemática · 2013');
      expect(card()).toHaveTextContent(reference.source.title);
      expect(card()).toHaveTextContent('Contradice');
    });

    it('shows no stance when it has none', async () => {
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));

      expect(card()).not.toHaveTextContent(/Contradice|Respalda/);
    });
  });

  describe('staying while the pointer or focus is on it', () => {
    it('closes a moment after the pointer leaves, unless it comes back', () => {
      vi.useFakeTimers();
      renderWithIntl(<Cite reference={reference} />);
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
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      await userEvent.tab();
      await userEvent.tab();

      expect(card()).toBeVisible();
    });

    it('stays while the pointer is on the card after focus leaves', async () => {
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.tab();
      await userEvent.hover(card()!);
      await userEvent.tab();

      expect(card()).toBeVisible();
    });
  });

  describe('dismissing with Escape until pointer and focus leave', () => {
    it('closes a card opened by hover', async () => {
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      await userEvent.keyboard('{Escape}');

      expect(card()).toBeNull();
    });

    it('keeps a card closed while focus stays, and opens it on the next focus', async () => {
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.tab();
      await userEvent.keyboard('{Escape}');
      expect(card()).toBeNull();

      await userEvent.tab();
      await userEvent.tab({ shift: true });
      expect(card()).toBeVisible();
    });

    it('opens on focus that arrives while the dismissed hover is still leaving', () => {
      vi.useFakeTimers();
      renderWithIntl(<Cite reference={reference} />);
      const link = screen.getByRole('link');

      fireEvent.mouseEnter(link.parentElement!);
      fireEvent.keyDown(document, { key: 'Escape' });
      fireEvent.mouseLeave(link.parentElement!);
      act(() => link.focus());
      act(() => vi.advanceTimersByTime(200));

      expect(card()).toBeVisible();
    });

    it('opens on focus that arrives while the pointer still rests on the cite', async () => {
      renderWithIntl(<Cite reference={reference} />);
      const link = screen.getByRole('link');

      await userEvent.hover(link);
      await userEvent.keyboard('{Escape}');
      act(() => link.focus());

      expect(card()).toBeVisible();
    });

    it('ignores Escape while its card is off screen', async () => {
      renderWithIntl(<Cite reference={reference} />);
      const link = screen.getByRole('link');

      await userEvent.tab();
      moveCite(link, -100);
      fireEvent.scroll(window);
      await userEvent.keyboard('{Escape}');
      moveCite(link, 300);
      fireEvent.scroll(window);

      expect(card()).toBeVisible();
    });
  });

  describe('showing one card at a time', () => {
    const renderTwo = () => {
      renderWithIntl(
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
    it('leaves no card on screen after Escape, the hidden focused one included', async () => {
      const [first, second] = renderTwo();

      act(() => first.focus());
      await userEvent.hover(second);
      await userEvent.keyboard('{Escape}');

      expect(screen.queryAllByRole('tooltip')).toHaveLength(0);
    });

    it('keeps the focused card through quick moves across other cites', () => {
      vi.useFakeTimers();
      renderWithIntl(
        <>
          <Cite reference={{ ...reference, number: 1 }} />
          <Cite reference={{ ...reference, number: 2 }} />
          <Cite reference={{ ...reference, number: 3 }} />
        </>
      );
      const [one, two, three] = screen.getAllByRole('link');

      act(() => three.focus());
      fireEvent.mouseEnter(one.parentElement!);
      fireEvent.mouseLeave(one.parentElement!);
      fireEvent.mouseEnter(two.parentElement!);
      fireEvent.mouseLeave(two.parentElement!);
      act(() => vi.advanceTimersByTime(200));

      expect(shownFor(three)).toBe(true);
    });
  });

  describe('following its cite while it is visible', () => {
    it('does not count another cite card over it as covering its cite', () => {
      vi.useFakeTimers();
      renderWithIntl(
        <>
          <Cite reference={reference} />
          <Cite reference={{ ...reference, number: 3 }} />
        </>
      );
      const [first, second] = screen.getAllByRole('link');
      const firstCard = document.getElementById(
        first.getAttribute('aria-describedby')!
      );
      const secondCard = document.getElementById(
        second.getAttribute('aria-describedby')!
      )!;
      moveCite(first, 100);
      moveCite(second, 300);
      Object.defineProperty(document, 'elementsFromPoint', {
        configurable: true,
        value: (_x: number, y: number) =>
          y < 200 ? [secondCard, first] : [second],
      });
      onTestFinished(() => {
        delete (document as Partial<Document>).elementsFromPoint;
      });

      act(() => first.focus());
      fireEvent.mouseEnter(second.parentElement!);
      expect(secondCard).toBeVisible();
      fireEvent.scroll(window);
      fireEvent.mouseLeave(second.parentElement!);
      act(() => vi.advanceTimersByTime(200));

      expect(firstCard).toBeVisible();
    });

    it('stays open while the page scrolls', async () => {
      renderWithIntl(<Cite reference={reference} />);

      await userEvent.hover(screen.getByRole('link'));
      fireEvent.scroll(window);

      expect(card()).toBeVisible();
    });

    it('hides while its cite is off screen and comes back after', async () => {
      renderWithIntl(<Cite reference={reference} />);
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
