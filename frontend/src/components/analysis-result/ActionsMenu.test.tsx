import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import TrashIcon from '@/assets/Trash';
import { renderWithIntl } from '@/test/intl';
import ActionsMenu from './ActionsMenu';

const open = () =>
  userEvent.click(screen.getByRole('button', { name: 'Más acciones' }));
const deleteItem = () => screen.queryByRole('button', { name: 'Eliminar' });

describe('ActionsMenu', () => {
  it('runs the chosen action and closes', async () => {
    const onSelect = vi.fn();
    renderWithIntl(
      <ActionsMenu
        actions={[{ label: 'Eliminar', Icon: TrashIcon, onSelect }]}
      />
    );

    await open();
    await userEvent.click(deleteItem()!);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(deleteItem()).toBeNull();
  });

  it('closes on Escape and gives focus back to its button', async () => {
    renderWithIntl(
      <ActionsMenu
        actions={[{ label: 'Eliminar', Icon: TrashIcon, onSelect: vi.fn() }]}
      />
    );

    await open();
    await userEvent.keyboard('{Escape}');

    expect(deleteItem()).toBeNull();
    expect(screen.getByRole('button', { name: 'Más acciones' })).toHaveFocus();
  });

  it('closes on a click outside it', async () => {
    renderWithIntl(
      <ActionsMenu
        actions={[{ label: 'Eliminar', Icon: TrashIcon, onSelect: vi.fn() }]}
      />
    );

    await open();
    await userEvent.click(document.body);

    expect(deleteItem()).toBeNull();
  });

  it('renders a link action as a link', async () => {
    renderWithIntl(
      <ActionsMenu
        actions={[{ label: 'Exportar PDF', Icon: TrashIcon, href: '/precios' }]}
      />
    );

    await open();

    expect(screen.getByRole('link', { name: 'Exportar PDF' })).toHaveAttribute(
      'href',
      '/precios'
    );
  });
});
