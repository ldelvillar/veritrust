import { describe, expect, it } from 'vitest';
import { formatDuration, getAnalysisTitle } from './format';

describe('formatDuration', () => {
  it('redondea a minutos los análisis que pasan del minuto', () => {
    expect(
      formatDuration('2026-06-13T10:52:00.000Z', '2026-06-13T10:55:00.000Z')
    ).toBe('3 min');
  });

  it('usa segundos por debajo del minuto', () => {
    expect(
      formatDuration('2026-06-13T10:52:00.000Z', '2026-06-13T10:52:42.000Z')
    ).toBe('42 s');
  });

  it('no informa duración sin fecha de fin (informes antiguos)', () => {
    expect(formatDuration('2026-06-13T10:52:00.000Z', null)).toBeNull();
    expect(formatDuration('2026-06-13T10:52:00.000Z')).toBeNull();
  });

  it('descarta un fin anterior al inicio o una fecha inválida', () => {
    expect(
      formatDuration('2026-06-13T10:55:00.000Z', '2026-06-13T10:52:00.000Z')
    ).toBeNull();
    expect(
      formatDuration('2026-06-13T10:52:00.000Z', 'no-es-fecha')
    ).toBeNull();
  });
});

describe('getAnalysisTitle', () => {
  const base = {
    source_type: 'url' as const,
    input_url: 'https://ejemplo.es/articulo',
    file_filename: null,
    input_text: null,
  };

  it('prefiere el título del Extractor', () => {
    expect(getAnalysisTitle({ ...base, title: 'Ayuno y diabetes' })).toBe(
      'Ayuno y diabetes'
    );
  });

  it('sin título, vuelve a la entrada', () => {
    expect(getAnalysisTitle({ ...base, title: null })).toBe(
      'https://ejemplo.es/articulo'
    );
    expect(
      getAnalysisTitle({ ...base, input_url: null, title: undefined })
    ).toBe('Análisis sin título');
  });
});
