import type { ReactNode } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import Mcp from './Mcp';

let isSignedIn = false;

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isSignedIn }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

let isReduced = false;
let isInView = true;
const writeText = vi.fn();

const chosen = () => screen.getByRole('button', { pressed: true }).textContent;

describe('Mcp', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({
      matches: isReduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private notify: (entries: object[]) => void) {}
        observe() {
          this.notify([{ isIntersecting: isInView }]);
        }
        disconnect() {}
      }
    );
    vi.stubGlobal('navigator', { clipboard: { writeText } });
  });

  afterEach(() => {
    isSignedIn = false;
    isReduced = false;
    isInView = true;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('moves on to the next example by itself', () => {
    renderWithIntl(<Mcp />);
    expect(chosen()).toBe('Verificar una frase');

    act(() => void vi.advanceTimersByTime(16_000));

    expect(chosen()).toBe('Buscar estudios');
  });

  it('stays on the chosen example once paused', () => {
    renderWithIntl(<Mcp />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Pausar la animación' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Revisar un texto' }));

    act(() => void vi.advanceTimersByTime(60_000));

    expect(chosen()).toBe('Revisar un texto');
  });

  it('does not play when the visitor asks for less motion', () => {
    isReduced = true;
    renderWithIntl(<Mcp />);

    act(() => void vi.advanceTimersByTime(60_000));

    expect(chosen()).toBe('Verificar una frase');
  });

  it('shows the result of an example picked with the demo off screen', () => {
    isInView = false;
    renderWithIntl(<Mcp />);
    fireEvent.click(screen.getByRole('button', { name: 'Buscar estudios' }));

    expect(chosen()).toBe('Buscar estudios');
    expect(screen.getByText('Buscando estudios').parentElement).toHaveClass(
      'invisible'
    );
  });

  it.each([
    [false, '/registro?redirect_url=%2Fapp%2Fcuenta%23mcp'],
    [true, '/app/cuenta#mcp'],
  ])('links to the MCP card (signed in: %s)', (signedIn, href) => {
    isSignedIn = signedIn;
    renderWithIntl(<Mcp />);

    expect(
      screen.getByRole('link', { name: 'Conectar mi asistente' })
    ).toHaveAttribute('href', href);
  });

  it('gives screen readers the whole reply while it is being written', () => {
    renderWithIntl(<Mcp />);
    act(() => void vi.advanceTimersByTime(1000));

    const replies = screen.getAllByText(/^Falso en los dos casos/);
    expect(replies.some(reply => !reply.closest('[aria-hidden]'))).toBe(true);
  });

  it('says so when the address cannot be copied', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    renderWithIntl(<Mcp />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Copiar la dirección del servidor' })
      );
    });

    expect(screen.getByRole('status')).toHaveTextContent('No se pudo copiar');
  });

  it('copies the server address', async () => {
    renderWithIntl(<Mcp />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Copiar la dirección del servidor' })
      );
    });

    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/mcp$/));
    expect(screen.getByRole('status')).toHaveTextContent('Copiado');
  });
});
