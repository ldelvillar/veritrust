const FLASH_CLASS = 'animate-flash';

// Asks the clipped analysed text to open, so a mark inside it can be scrolled to.
export const EXPAND_TEXT_EVENT = 'expand-analyzed-text';

// Scrolls to the element, focuses it and flashes it, without smooth scrolling when the user asks for reduced motion.
export function jumpTo(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  // The listener opens the text synchronously, so the scroll below lands on the laid-out mark.
  if (target.closest('[data-clamped="true"]')) {
    window.dispatchEvent(new Event(EXPAND_TEXT_EVENT));
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 'auto' would follow the page's smooth scroll-behavior, so reduced motion asks for 'instant'.
  target.scrollIntoView({
    block: 'center',
    behavior: reduce ? 'instant' : 'smooth',
  });
  target.focus({ preventScroll: true });
  target.classList.remove(FLASH_CLASS);
  // Reading the layout between removing and re-adding the class restarts the animation.
  void target.offsetWidth;
  target.classList.add(FLASH_CLASS);
  const onEnd = (event: AnimationEvent) => {
    // A descendant's animation bubbles here too, and must not end the flash.
    if (event.target !== target) return;
    target.classList.remove(FLASH_CLASS);
    target.removeEventListener('animationend', onEnd);
  };
  target.addEventListener('animationend', onEnd);
}
