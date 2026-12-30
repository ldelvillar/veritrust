import type { ReactNode } from 'react';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HistoryItem } from '@/lib/historyQuery';
import { renderWithIntl } from '@/test/intl';
import MenuAnalyses from './MenuAnalyses';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const item = (overrides: Partial<HistoryItem>): HistoryItem => ({
  analysis_id: 'id',
  source_type: 'text',
  origin: 'web',
  input_text: 'Texto analizado',
  status: 'done',
  created_at: '2026-10-21T10:00:00Z',
  verdict: 'fake',
  credibility: 12,
  confidence_level: null,
  pinned: false,
  ...overrides,
});

const actions = () => ({
  onPin: vi.fn(),
  onShare: vi.fn(),
  onDelete: vi.fn(),
});

describe('MenuAnalyses', () => {
  it('shows its empty text without analyses', () => {
    renderWithIntl(
      <MenuAnalyses
        label="Recientes"
        items={[]}
        actions={actions()}
        emptyText="Aún no hay análisis recientes."
      />
    );

    expect(
      screen.getByText('Aún no hay análisis recientes.')
    ).toBeInTheDocument();
  });

  it('links each analysis to its report and names its status', () => {
    renderWithIntl(
      <MenuAnalyses
        label="Recientes"
        actions={actions()}
        items={[
          item({ analysis_id: 'a', input_text: 'El 5G debilita' }),
          item({ analysis_id: 'b', status: 'pending', input_text: 'Ayuno' }),
          item({
            analysis_id: 'c',
            status: 'failed',
            error_code: 'NO_MEDICAL_CLAIMS',
            input_text: 'Receta de tarta',
          }),
        ]}
      />
    );

    expect(
      screen.getByRole('link', { name: 'Falso: El 5G debilita' })
    ).toHaveAttribute('href', '/app/analisis/a');
    expect(
      screen.getByRole('link', { name: 'En curso: Ayuno' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Sin afirmaciones: Receta de tarta' })
    ).toBeInTheDocument();
  });

  it('offers pin, share and delete on a done analysis', async () => {
    const user = userEvent.setup();
    const handlers = actions();
    const done = item({ input_text: 'El 5G debilita' });
    renderWithIntl(
      <MenuAnalyses label="Recientes" items={[done]} actions={handlers} />
    );

    await user.click(
      screen.getByRole('button', { name: 'Más acciones: El 5G debilita' })
    );
    const menu = screen.getByRole('menu', { name: 'Acciones: El 5G debilita' });
    expect(screen.getByRole('menuitem', { name: 'Fijar' })).toHaveFocus();

    await user.click(screen.getByRole('menuitem', { name: 'Compartir' }));

    expect(handlers.onShare).toHaveBeenCalledWith(done);
    expect(menu).not.toBeInTheDocument();
  });

  it('offers unpin and no share on a pinned pending analysis', async () => {
    const user = userEvent.setup();
    const handlers = actions();
    const pending = item({
      status: 'pending',
      pinned: true,
      input_text: 'Ayuno',
    });
    renderWithIntl(
      <MenuAnalyses label="Fijados" items={[pending]} actions={handlers} />
    );

    await user.click(
      screen.getByRole('button', { name: 'Más acciones: Ayuno' })
    );

    expect(
      screen.queryByRole('menuitem', { name: 'Compartir' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Desfijar' }));
    expect(handlers.onPin).toHaveBeenCalledWith(pending);
  });

  it('closes on Escape and returns focus to its button', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <MenuAnalyses
        label="Recientes"
        items={[item({ input_text: 'El 5G debilita' })]}
        actions={actions()}
      />
    );
    const button = screen.getByRole('button', {
      name: 'Más acciones: El 5G debilita',
    });

    await user.click(button);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Eliminar' })).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('leaves arrow keys outside the menu alone and closes on Tab', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <>
        <textarea aria-label="Texto" />
        <MenuAnalyses
          label="Recientes"
          items={[item({ input_text: 'El 5G debilita' })]}
          actions={actions()}
        />
      </>
    );
    const button = screen.getByRole('button', {
      name: 'Más acciones: El 5G debilita',
    });

    await user.click(button);
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Eliminar' })).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    const textarea = screen.getByRole('textbox', { name: 'Texto' });
    await user.click(textarea);
    await user.keyboard('{ArrowDown}');
    expect(textarea).toHaveFocus();
  });

  it('closes when focus moves to another control, but not on a click that focuses nothing', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <>
        <textarea aria-label="Texto" />
        <MenuAnalyses
          label="Recientes"
          items={[item({ input_text: 'El 5G debilita' })]}
          actions={actions()}
        />
      </>
    );

    const button = screen.getByRole('button', {
      name: 'Más acciones: El 5G debilita',
    });

    await user.click(button);
    act(() => screen.getByRole('textbox', { name: 'Texto' }).focus());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(button);
    act(() => (document.activeElement as HTMLElement).blur());
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });
});
