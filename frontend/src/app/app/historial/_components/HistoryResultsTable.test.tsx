import type { ComponentProps, ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
  pinningId: string | null = null
) {
  render(
    <HistoryResultsTable
      history={[item]}
      totalCount={1}
      currentPage={1}
      pageSize={10}
      isLoading={false}
      onPageChange={() => {}}
      onDelete={() => {}}
      onTogglePin={onTogglePin}
      pinningId={pinningId}
      hasActiveFilters={false}
      onClearFilters={() => {}}
    />
  );
}

describe('HistoryResultsTable', () => {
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

  it('disables the pin toggle while its own request runs', () => {
    const item = doneItem({});
    renderRow(item, () => {}, item.analysis_id);

    expect(
      screen.getByRole('button', { name: 'Fijar análisis' })
    ).toBeDisabled();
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
