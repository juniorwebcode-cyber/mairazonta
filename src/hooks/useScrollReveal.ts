import { useEffect } from 'react';

export function useScrollReveal(deps: unknown[] = []) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (els.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.02, rootMargin: '0px 0px 90px 0px' }
    );

    els.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        observer.observe(el);
      }
    });

    // Safety fallback so nothing ever stays invisible during rapid scroll
    const fallback = window.setTimeout(() => {
      els.forEach((el) => el.classList.add('is-visible'));
    }, 650);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, deps);
}
