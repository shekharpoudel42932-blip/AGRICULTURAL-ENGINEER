/**
 * Declarative GSAP animations. Add attributes in markup and no JS is needed per component:
 *
 *   data-reveal[="fade-up" | "fade" | "scale" | "rise"]  + optional data-delay="0.2"
 *   data-stagger           children reveal one after another
 *   data-split[="lines" | "words" | "chars"]   SplitText masked reveal for headings
 *   data-drift="10"        slides sideways (in % of its width) as its section scrolls away
 *   data-counter="1200"    counts up from 0 when visible
 *   data-progress          reading progress bar (scaleX)
 *
 * Everything runs inside a gsap.context() so a single revert() cleans up on page change.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const START = 'top 88%';

const reveals: Record<string, gsap.TweenVars> = {
  'fade-up': { y: 16, autoAlpha: 0 },
  fade: { autoAlpha: 0 },
  scale: { autoAlpha: 0 },
  rise: { yPercent: 14, autoAlpha: 0 },
};

export function initAnimations(scope: ParentNode = document) {
  const q = <T extends Element = HTMLElement>(sel: string) => [...scope.querySelectorAll<T>(sel)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduce) {
    // Show final states immediately
    q('[data-counter]').forEach((el) => (el.textContent = Number(el.dataset.counter).toLocaleString('en-US')));
    return () => {};
  }

  const splits: SplitText[] = [];

  const ctx = gsap.context(() => {
    // ---- reveal --------------------------------------------------------
    q('[data-reveal]').forEach((el) => {
      const from = reveals[el.dataset.reveal || 'fade-up'] ?? reveals['fade-up'];
      gsap.fromTo(el, from, {
        y: 0,
        yPercent: 0,
        scale: 1,
        autoAlpha: 1,
        duration: 0.8,
        ease: 'expo.out',
        delay: Number(el.dataset.delay ?? 0),
        scrollTrigger: { trigger: el, start: START, once: true },
      });
    });

    // ---- stagger -------------------------------------------------------
    q('[data-stagger]').forEach((el) => {
      gsap.fromTo(
        el.children,
        { y: 12, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: START, once: true },
        },
      );
    });

    // ---- split headings -----------------------------------------------
    q('[data-split]').forEach((el) => {
      const type = (el.dataset.split || 'lines') as 'lines' | 'words' | 'chars';
      const split = SplitText.create(el, {
        type: type === 'lines' ? 'lines' : `lines,${type}`,
        mask: 'lines',
        autoSplit: true,
        onSplit(self) {
          gsap.set(el, { visibility: 'visible' });
          const targets = type === 'lines' ? self.lines : type === 'words' ? self.words : self.chars;
          return gsap.from(targets, {
            yPercent: 110,
            duration: type === 'chars' ? 1.2 : 1.1,
            ease: 'expo.out',
            stagger: type === 'chars' ? 0.035 : 0.08,
            scrollTrigger: { trigger: el, start: START, once: true },
          });
        },
      });
      splits.push(split);
    });

    // ---- sideways drift --------------------------------------------------
    q('[data-drift]').forEach((el) => {
      gsap.to(el, {
        xPercent: Number(el.dataset.drift || 10),
        ease: 'none',
        scrollTrigger: { trigger: el.closest('section') ?? el, start: 'top top', end: 'bottom top', scrub: 0.4 },
      });
    });

    // ---- counters ------------------------------------------------------
    q('[data-counter]').forEach((el) => {
      const target = Number(el.dataset.counter);
      const obj = { v: 0 };
      el.textContent = '0';
      gsap.to(obj, {
        v: target,
        duration: 2,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: START, once: true },
        onUpdate: () => (el.textContent = Math.round(obj.v).toLocaleString('en-US')),
      });
    });

    // ---- reading progress -------------------------------------------------
    q('[data-progress]').forEach((el) => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 } },
      );
    });
  });

  // Layout can shift once web fonts settle
  document.fonts?.ready.then(() => ScrollTrigger.refresh());

  return () => {
    splits.forEach((s) => s.revert());
    ctx.revert();
  };
}
