import { describe, expect, it } from 'vitest';
import { displayUrl, getAnalysisTitle } from './format';

describe('displayUrl', () => {
  it('quita el protocolo y la barra final', () => {
    expect(displayUrl('https://doi.org/10.3390/nu9111211')).toBe(
      'doi.org/10.3390/nu9111211'
    );
    expect(displayUrl('http://pubmed.ncbi.nlm.nih.gov/123/')).toBe(
      'pubmed.ncbi.nlm.nih.gov/123'
    );
  });

  it('deja tal cual un enlace sin protocolo', () => {
    expect(displayUrl('doi.org/10.1000/x')).toBe('doi.org/10.1000/x');
  });
});

describe('getAnalysisTitle', () => {
  const untitled = 'Análisis sin título';
  const base = {
    source_type: 'url' as const,
    input_url: 'https://ejemplo.es/articulo',
    file_filename: null,
    input_text: null,
  };

  it('prefiere el título del Extractor', () => {
    expect(
      getAnalysisTitle({ ...base, title: 'Ayuno y diabetes' }, untitled)
    ).toBe('Ayuno y diabetes');
  });

  it('sin título, vuelve a la entrada', () => {
    expect(getAnalysisTitle({ ...base, title: null }, untitled)).toBe(
      'https://ejemplo.es/articulo'
    );
    expect(
      getAnalysisTitle({ ...base, input_url: null, title: undefined }, untitled)
    ).toBe(untitled);
  });
});
