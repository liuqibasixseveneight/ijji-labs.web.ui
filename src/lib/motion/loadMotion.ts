import type { gsap as Gsap } from 'gsap';
import type { ScrollTrigger as ScrollTriggerType } from 'gsap/ScrollTrigger';
import type { SplitText as SplitTextType } from 'gsap/SplitText';

import { syncSmoothScroll } from '../smoothScroll.ts';

export type Motion = {
    gsap: typeof Gsap;
    ScrollTrigger: typeof ScrollTriggerType;
    SplitText: typeof SplitTextType;
};

let motion: Motion | undefined;
let loading: Promise<Motion> | undefined;

/**
 * Whether the site animates: not for people who ask for less motion, and not outside a real
 * browser (the prerender, and tests in jsdom, which has no layout to animate).
 */
export const motionAllowed = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !/jsdom/i.test(navigator.userAgent);

/** GSAP once it has loaded, for animating straight away (a new page, before it's painted). */
export const loadedMotion = () => motion;

/**
 * GSAP, ScrollTrigger and SplitText, loaded on demand like three.js, so no page waits for
 * them; null when the site doesn't animate. GSAP's ticker drives Lenis's smooth scrolling.
 */
export const loadMotion = async (): Promise<Motion | null> => {
    if (!motionAllowed()) return null;

    loading ??= Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
        import('gsap/SplitText'),
    ]).then(([{ gsap }, { ScrollTrigger }, { SplitText }]) => {
        gsap.registerPlugin(ScrollTrigger, SplitText);
        // One clock: GSAP's ticker moves Lenis, then ScrollTrigger, in the same frame. With
        // lag smoothing off, a slow frame never makes the scroll and its motion fall out of step.
        syncSmoothScroll(
            () => ScrollTrigger.update(),
            (step) => gsap.ticker.add((seconds) => step(seconds * 1000)),
        );
        gsap.ticker.lagSmoothing(0);
        motion = { gsap, ScrollTrigger, SplitText };
        return motion;
    });

    return loading;
};
