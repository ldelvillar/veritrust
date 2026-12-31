import type { ComponentProps } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import HistoryToolbar from './HistoryToolbar';

function renderToolbar(
  overrides: Partial<ComponentProps<typeof HistoryToolbar>> = {}
) {
  renderWithIntl(
    <HistoryToolbar
      searchQuery=""
      onSearchChange={() => {}}
      sourceTypeFilter="all"
      onSourceTypeChange={() => {}}
      statusFilter="all"
      onStatusChange={() => {}}
      dateRangeFilter="all"
      onDateRangeChange={() => {}}
      pinnedFilter="all"
      onPinnedChange={() => {}}
      sortOrder="recent"
      onSortChange={() => {}}
      {...overrides}
    />
  );
}

const filters = () => screen.getByRole('button', { name: /^Filtros/ });
const typeFilter = () =>
  screen.queryByRole('button', { name: /^Filtrar por tipo/ });

describe('HistoryToolbar', () => {
  // jsdom does not implement it.
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  it('counts the active filters kept behind the button', () => {
    renderToolbar({ statusFilter: 'done', pinnedFilter: 'pinned' });

    expect(filters()).toHaveAccessibleName('Filtros 2');
  });

  it('picks a filter and leaves the panel open for another', async () => {
    const onSourceTypeChange = vi.fn();
    renderToolbar({ onSourceTypeChange });
    expect(typeFilter()).toBeNull();

    await userEvent.click(filters());
    await userEvent.click(typeFilter()!);
    await userEvent.click(screen.getByRole('option', { name: 'Enlace' }));

    expect(onSourceTypeChange).toHaveBeenCalledWith('url');
    expect(typeFilter()).toBeVisible();
  });

  it('closes an open list first on Escape, then the panel', async () => {
    renderToolbar();
    await userEvent.click(filters());
    await userEvent.click(typeFilter()!);

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(typeFilter()).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(typeFilter()).toBeNull();
    expect(filters()).toHaveFocus();
  });

  it('closes the panel on a click outside it', async () => {
    renderToolbar();
    await userEvent.click(filters());
    await userEvent.click(screen.getByRole('textbox'));

    expect(typeFilter()).toBeNull();
  });

  it('keeps only the pinned filter usable when the Plan locks the tools', async () => {
    renderToolbar({ disabled: true });
    await userEvent.click(filters());

    expect(typeFilter()).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /^Filtrar por fijados/ })
    ).toBeEnabled();
  });
});
