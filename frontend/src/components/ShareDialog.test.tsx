import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntlWrapper } from '@/test/intl';
import ShareDialog from './ShareDialog';

const URL = 'https://veritrust.test/r/tok_abc';
const FAILED = /No se ha podido abrir el menú/;

function renderDialog(props: Partial<Parameters<typeof ShareDialog>[0]> = {}) {
  return render(
    <ShareDialog
      open
      reportTitle="Vitamina C y resfriado"
      shareUrl={URL}
      isSharing={false}
      error={null}
      onCreate={vi.fn()}
      onRemove={vi.fn()}
      onClose={vi.fn()}
      {...props}
    />,
    { wrapper: IntlWrapper }
  );
}

function stubShare(share: () => Promise<void>) {
  const mock = vi.fn(share);
  Object.defineProperty(navigator, 'share', {
    value: mock,
    configurable: true,
  });
  return mock;
}

const shareButton = () => screen.queryByRole('button', { name: 'Compartir' });

describe('ShareDialog', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
  });

  it("opens the device's share menu with the report's title and link", async () => {
    const share = stubShare(async () => {});
    renderDialog();

    await userEvent.click(shareButton()!);

    expect(share).toHaveBeenCalledWith({
      title: 'Vitamina C y resfriado',
      url: URL,
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('only offers copying where the browser has no share menu', () => {
    renderDialog();

    expect(shareButton()).toBeNull();
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeVisible();
  });

  it.each([
    ['there is no link yet', { shareUrl: null }],
    ['the plan leaves the link off', { locked: true }],
  ])('does not offer the share menu when %s', (_, props) => {
    stubShare(async () => {});
    renderDialog(props);

    expect(shareButton()).toBeNull();
  });

  it('says nothing when the user closes the share menu', async () => {
    stubShare(async () => {
      throw new DOMException('closed', 'AbortError');
    });
    renderDialog();

    await userEvent.click(shareButton()!);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('points to the link when the share menu cannot open', async () => {
    stubShare(async () => {
      throw new DOMException('blocked', 'NotAllowedError');
    });
    renderDialog();

    await userEvent.click(shareButton()!);

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED);
  });
});
