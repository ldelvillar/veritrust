import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jumpTo } from './jumpTo';

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
    }))
  );
}

describe('jumpTo', () => {
  let target: HTMLElement;
  let scrollIntoView: ReturnType<typeof vi.fn<HTMLElement['scrollIntoView']>>;

  beforeEach(() => {
    target = document.createElement('article');
    target.id = 'claim-0';
    target.tabIndex = -1;
    document.body.append(target);
    scrollIntoView = vi.fn<HTMLElement['scrollIntoView']>();
    target.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    target.remove();
    vi.unstubAllGlobals();
  });

  it.each([
    [false, 'smooth'],
    [true, 'instant'],
  ])(
    'scrolls the target to the center (reduced motion: %s)',
    (reduce, behavior) => {
      stubReducedMotion(reduce);

      jumpTo('claim-0');

      expect(scrollIntoView).toHaveBeenCalledWith({
        block: 'center',
        behavior,
      });
    }
  );

  it('moves focus to the target and flashes it until its animation ends', () => {
    stubReducedMotion(false);

    jumpTo('claim-0');

    expect(document.activeElement).toBe(target);
    expect(target).toHaveClass('animate-flash');
    target.dispatchEvent(new Event('animationend'));
    expect(target).not.toHaveClass('animate-flash');
  });

  it('keeps flashing when a descendant animation ends', () => {
    stubReducedMotion(false);
    const child = document.createElement('span');
    target.append(child);

    jumpTo('claim-0');
    child.dispatchEvent(new Event('animationend', { bubbles: true }));

    expect(target).toHaveClass('animate-flash');
  });

  it('restarts the flash when jumping again before it ends', () => {
    stubReducedMotion(false);

    jumpTo('claim-0');
    jumpTo('claim-0');
    target.dispatchEvent(new Event('animationend'));

    expect(target).not.toHaveClass('animate-flash');
  });

  it('does nothing when no element has the id', () => {
    stubReducedMotion(false);

    expect(() => jumpTo('claim-9')).not.toThrow();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
