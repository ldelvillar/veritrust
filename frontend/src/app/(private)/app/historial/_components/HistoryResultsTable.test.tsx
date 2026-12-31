import type { ComponentProps, ReactNode } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import HistoryResultsTable from './HistoryResultsTable';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

type HistoryItem = ComponentProps<
  typeof HistoryResultsTable
>['history'][number];

function doneItem(overrides: Partial<HistoryItem>): HistoryItem {
  return {
    analysis_id: '11111111-1111-1111-1111-111111111111',
    source_type: 'text',
    origin: 'web',
    input_text: 'La vitamina C previene el resfriado',
    status: 'done',
    created_at: '2026-09-01T10:00:00Z',
    verdict: 'uncertain',
    credibility: null,
    confidence_level: null,
    pinned: false,
    ...overrides,
  };
}

function renderRow(
  item: HistoryItem,
  onTogglePin = () => {},
  pinningIds: ReadonlySet<string> = new Set(),
  onDelete = () => {}
) {
  renderWithIntl(
    <HistoryResultsTable
      history={[item]}
      totalCount={1}
      currentPage={1}
      pageSize={10}
      isLoading={false}
      onPageChange={() => {}}
      onDelete={onDelete}
      onTogglePin={onTogglePin}
      pinningIds={pinningIds}
      hasActiveFilters={false}
      onClearFilters={() => {}}
    />
  );
}

describe('HistoryResultsTable', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-01T12:00:00Z'),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // The test zone is America/Mexico_City (UTC-6), set in vitest.config.ts.
  it("dates each analysis in the viewer's own zone", () => {
    renderRow(doneItem({ created_at: '2026-09-02T02:30:00Z' }));

    expect(screen.getByText('1 sept, 20:30')).toBeInTheDocument();
  });

  it('gives the year of an analysis from another year', () => {
    renderRow(doneItem({ created_at: '2025-09-02T02:30:00Z' }));

    expect(screen.getByText('1 sept 2025, 20:30')).toBeInTheDocument();
  });

  it('pins and deletes from the menu of a row too narrow for its buttons', async () => {
    const onTogglePin = vi.fn();
    const onDelete = vi.fn();
    const item = doneItem({});
    renderRow(item, onTogglePin, new Set(), onDelete);

    const more = screen.getByRole('button', { name: /^Más acciones:/ });
    await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Fijar' }));
    expect(onTogglePin).toHaveBeenCalledWith(item);
    expect(more).toHaveFocus();

    await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar' }));
    expect(onDelete).toHaveBeenCalledWith(item);
  });

  it.each([
    { pinned: false, action: 'Fijar análisis' },
    { pinned: true, action: 'Desfijar análisis' },
  ])(
    'offers to $action a row whose pinned is $pinned',
    async ({ pinned, action }) => {
      const onTogglePin = vi.fn();
      const item = doneItem({ pinned });
      renderRow(item, onTogglePin);

      await userEvent.click(screen.getByRole('button', { name: action }));

      expect(onTogglePin).toHaveBeenCalledWith(item);
    }
  );

  function renderEmptiedPage(
    hasActiveFilters: boolean,
    onPageChange = () => {}
  ) {
    renderWithIntl(
      <HistoryResultsTable
        history={[]}
        totalCount={21}
        currentPage={5}
        pageSize={10}
        isLoading={false}
        onPageChange={onPageChange}
        onDelete={() => {}}
        onTogglePin={() => {}}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={() => {}}
      />
    );
  }

  it.each([
    {
      hasActiveFilters: true,
      text: 'Los análisis que coinciden están en páginas anteriores.',
    },
    {
      hasActiveFilters: false,
      text: 'Tus análisis están en páginas anteriores.',
    },
  ])(
    'tells where the results went on an emptied page (filters: $hasActiveFilters)',
    ({ hasActiveFilters, text }) => {
      renderEmptiedPage(hasActiveFilters);

      expect(screen.getByText(text)).toBeInTheDocument();
    }
  );

  it('offers the last page when matches remain only on earlier pages', async () => {
    const onPageChange = vi.fn();
    renderEmptiedPage(false, onPageChange);

    await userEvent.click(
      screen.getByRole('button', { name: 'Ir a la última página' })
    );

    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('ignores clicks on a pin toggle whose request runs, but keeps it focusable', async () => {
    const onTogglePin = vi.fn();
    const item = doneItem({});
    renderRow(item, onTogglePin, new Set([item.analysis_id]));

    const toggle = screen.getByRole('button', { name: 'Fijar análisis' });
    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).toBeEnabled();
    expect(onTogglePin).not.toHaveBeenCalled();
  });

  it.each([
    {
      verdict: 'real',
      label: 'verdadera',
      credibility: 67,
      shown: 'Verdadero',
    },
    { verdict: 'fake', label: 'falsa', credibility: 50, shown: 'Falso' },
  ] as const)(
    'badges a $verdict Verdict as $shown whatever its Credibility ($credibility)',
    ({ verdict, label, credibility, shown }) => {
      renderRow(doneItem({ verdict, label, credibility }));

      expect(screen.getByText(shown)).toBeInTheDocument();
      expect(screen.queryByText('Dudoso')).toBeNull();
      expect(
        screen.getByLabelText(`Credibilidad: ${credibility}/100`)
      ).toBeInTheDocument();
    }
  );

  it('badges an uncertain Verdict as "Dudoso" with no Credibility gauge', () => {
    renderRow(doneItem({ verdict: 'uncertain', label: 'incierta' }));

    expect(screen.getByText('Dudoso')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Credibilidad:/)).toBeNull();
  });

  it('badges a mixed Verdict as "Parcialmente falso" with no Credibility gauge', () => {
    renderRow(doneItem({ verdict: 'mixed', label: 'parcialmente falsa' }));

    expect(screen.getByText('Parcialmente falso')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Credibilidad:/)).toBeNull();
  });
});
