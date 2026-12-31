import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import VerdictFilterBar from './VerdictFilterBar';

const counts = { total: 24, real: 9, uncertain: 4, mixed: 3, fake: 6 };

describe('VerdictFilterBar', () => {
  it('offers each Verdict with its count and reports the one picked', async () => {
    const onChange = vi.fn();
    renderWithIntl(
      <VerdictFilterBar value="all" counts={counts} onChange={onChange} />
    );

    expect(screen.getByRole('radio', { name: 'Todos 24' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Falsos 6' }));

    expect(onChange).toHaveBeenCalledWith('fake');
  });

  it('shows no count until the counts arrive', () => {
    renderWithIntl(
      <VerdictFilterBar value="real" counts={null} onChange={() => {}} />
    );

    expect(screen.getByRole('radio', { name: 'Verdaderos –' })).toBeChecked();
  });
});
