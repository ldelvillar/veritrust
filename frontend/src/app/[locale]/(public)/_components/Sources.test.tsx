import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import Sources from './Sources';

describe('Sources', () => {
  it('lists each source with what it holds and who runs it', () => {
    renderWithIntl(<Sources />);

    expect(
      screen.getAllByRole('listitem').map(item => item.textContent)
    ).toEqual([
      'PubMedEstudios biomédicos · Biblioteca Nacional de Medicina de EE. UU.',
      'Europe PMCEstudios biomédicos · Instituto Europeo de Bioinformática',
      'openFDAFichas de medicamentos · Agencia del medicamento de EE. UU.',
      'CIMA (AEMPS)Fichas de medicamentos · Agencia del medicamento de España',
    ]);
  });
});
