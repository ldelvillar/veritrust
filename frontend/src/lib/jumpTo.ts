const FLASH_CLASS = 'animate-flash';

// Scrolls to the element, focuses it and flashes it, without smooth scrolling when the user asks for reduced motion.
export function jumpTo(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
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
