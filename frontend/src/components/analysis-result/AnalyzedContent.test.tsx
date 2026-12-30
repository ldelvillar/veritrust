import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchBlobWithAuth } from '@/lib/apiClient';
import { annotate } from '@/lib/claimSpans';
import { renderWithIntl } from '@/test/intl';
import AnalyzedContent from './AnalyzedContent';
import JumpLink from './JumpLink';
import type { ClaimType, ReportView } from './types';

// Clerk's getToken keeps its identity across renders, so the stub does too.
const getToken = vi.fn();
vi.mock('@clerk/nextjs', () => ({ useAuth: () => ({ getToken }) }));
vi.mock('@/lib/apiClient', () => ({
  fetchBlobWithAuth: vi.fn(() => new Promise(() => {})),
}));
vi.mock('@/components/PdfViewer', () => ({ default: () => null }));

const TEXT =
  'La vitamina C previene el resfriado y el zinc lo cura, según un blog.';

const claim = (
  excerpt: string | null,
  verdict: ClaimType['verdict']
): ClaimType => ({
  text: `Afirmación sobre ${excerpt}`,
  excerpt,
  label: verdict,
  confidence: 0.8,
  verdict,
});

const report: ReportView = {
  source_type: 'text',
  input_text: TEXT,
  input_url: null,
  title: 'Vitamina C y zinc',
  headline: null,
  searched_databases: null,
  label: 'falsa',
  confidence: 0.8,
  evidence_coverage: 1,
  verdict: 'fake',
  credibility: 20,
  confidence_level: 'medium',
  status: 'done',
  created_at: '2026-12-18T00:00:00+00:00',
  analysis_id: 'a1',
};

function renderContent(
  claims: ClaimType[],
  overrides: Partial<ReportView> = {},
  isPublic = false
) {
  const result = { ...report, claims, ...overrides };
  const { segments } = annotate(result.input_text ?? '', claims);
  return renderWithIntl(
    <AnalyzedContent result={result} isPublic={isPublic} segments={segments} />
  );
}

// jsdom has no layout, so the text's height is stubbed and the observer never fires on its own.
function stubTextHeight(height: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
    height
  );
}

beforeEach(() => {
  stubTextHeight(0);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('AnalyzedContent', () => {
  it('links each located claim to its card, numbered and named by its verdict', () => {
    renderContent([
      claim('previene el resfriado', 'fake'),
      claim('el zinc lo cura', 'uncertain'),
    ]);

    const section = screen.getByRole('region', { name: 'Texto analizado' });
    expect(section).toHaveTextContent(/La vitamina C previene el resfriado/);
    expect(
      within(section).getByRole('link', {
        name: /^previene el resfriado ?\(afirmación 1: Falso. Ir a su evidencia\)$/,
      })
    ).toHaveAttribute('href', '#claim-0');
    expect(
      within(section).getByRole('link', {
        name: /^el zinc lo cura ?\(afirmación 2: Dudoso. Ir a su evidencia\)$/,
      })
    ).toHaveAttribute('href', '#claim-1');
  });

  it('lists only the verdicts of the marked claims in the legend', () => {
    renderContent([
      claim('previene el resfriado', 'fake'),
      claim('una frase que el texto no tiene', 'real'),
    ]);

    expect(screen.getByText('Falso')).toBeInTheDocument();
    expect(screen.queryByText('Verdadero')).toBeNull();
    expect(
      screen.getByText('Pulsa una afirmación para ver su evidencia')
    ).toBeInTheDocument();
  });

  it('shows the plain text with no legend when no claim is located', () => {
    renderContent([claim(null, 'fake')]);

    expect(screen.getByText(TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
    expect(
      screen.queryByText('Pulsa una afirmación para ver su evidencia')
    ).toBeNull();
  });

  it('renders nothing without an analysed text', () => {
    const { container } = renderContent([], { input_text: null });

    expect(container).toBeEmptyDOMElement();
  });

  it("names the page a URL's text was extracted from", () => {
    renderContent([], {
      source_type: 'url',
      input_url: 'https://www.example.org/salud/nota',
    });

    expect(screen.getByRole('link', { name: 'example.org' })).toHaveAttribute(
      'href',
      'https://www.example.org/salud/nota'
    );
    expect(screen.getByText(/texto extraído/)).toBeInTheDocument();
    // The printed report names the whole page, not only its site.
    expect(
      screen.getByText('https://www.example.org/salud/nota')
    ).toBeInTheDocument();
  });

  it('fetches the original PDF once, on first opening its viewer', () => {
    renderContent([], { source_type: 'file', file_filename: 'informe.pdf' });

    const toggle = screen.getByRole('button', { name: 'Ver PDF original' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(fetchBlobWithAuth).not.toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(
      screen.getByRole('button', { name: 'Ocultar PDF original' })
    ).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(
      screen.getByRole('button', { name: 'Ocultar PDF original' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ver PDF original' }));

    expect(fetchBlobWithAuth).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Descargar original' })
    ).toBeInTheDocument();
  });

  it('offers the download but no viewer for a text file', () => {
    renderContent([], { source_type: 'file', file_filename: 'notas.txt' });

    expect(
      screen.getByRole('button', { name: 'Descargar original' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /PDF original/ })).toBeNull();
  });

  it('offers neither the viewer nor the download in the public view', () => {
    renderContent(
      [],
      {
        source_type: 'file',
        file_filename: 'informe.pdf',
        analysis_id: undefined,
      },
      true
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows a text of up to eight lines whole, with no toggle', () => {
    renderContent([claim('previene el resfriado', 'fake')]);

    expect(screen.queryByRole('button', { name: /texto completo/ })).toBeNull();
    expect(screen.getByText(/La vitamina C/).parentElement).toHaveAttribute(
      'data-clamped',
      'false'
    );
  });

  it('clips a long text and toggles it open and closed', () => {
    stubTextHeight(600);
    renderContent([
      claim('previene el resfriado', 'fake'),
      claim('el zinc lo cura', 'uncertain'),
    ]);

    const toggle = screen.getByRole('button', {
      name: 'Ver texto completo · 2 afirmaciones marcadas',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const paragraph = document.getElementById(
      toggle.getAttribute('aria-controls') ?? ''
    );
    expect(paragraph?.parentElement).toHaveAttribute('data-clamped', 'true');

    fireEvent.click(toggle);

    const close = screen.getByRole('button', { name: 'Mostrar menos' });
    expect(close).toHaveAttribute('aria-expanded', 'true');
    expect(paragraph?.parentElement).toHaveAttribute('data-clamped', 'false');
  });

  it('opens the clipped text when a link jumps to one of its marks, and on print', () => {
    stubTextHeight(600);
    renderContent([claim('previene el resfriado', 'fake')]);
    const section = screen.getByRole('region', { name: 'Texto analizado' });
    const toggle = within(section).getByRole('button', {
      name: /Ver texto completo/,
    });
    const mark = within(section).getByRole('link');
    mark.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false }))
    );
    renderWithIntl(<JumpLink to="claim-0-text">Ver en el texto</JumpLink>);

    fireEvent.click(screen.getByRole('link', { name: 'Ver en el texto' }));

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(mark.scrollIntoView).toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    act(() => {
      window.dispatchEvent(new Event('beforeprint'));
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('counts the claims located in the text and says the rest are still evaluated', () => {
    renderContent([
      claim('previene el resfriado', 'fake'),
      claim('una frase que el texto no tiene', 'real'),
      claim(null, 'uncertain'),
    ]);

    expect(
      screen.getByText(/1 de 3 afirmaciones localizadas en el texto/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Las demás se evalúan igualmente/)
    ).toBeInTheDocument();
  });

  it('hides the located count when every claim is marked', () => {
    renderContent([claim('previene el resfriado', 'fake')]);

    expect(screen.queryByText(/localizadas en el texto/)).toBeNull();
  });
});
