import { useEffect, type RefObject } from 'react';

import { loadedMotion, type Motion } from './loadMotion.ts';

/**
 * Plays `play` once as an element appears after the page has loaded (a form's sent message, an
 * error), with the page's GSAP. Nothing happens if GSAP isn't there (people who ask for less
 * motion, the first moments of a visit): the element is simply shown as rendered. Undone if
 * the element goes before it has finished.
 */
export const usePlayIn = (
    ref: RefObject<HTMLElement | null>,
    play: (motion: Motion, el: HTMLElement) => void,
) => {
    useEffect(() => {
        const el = ref.current;
        const motion = loadedMotion();
        if (!el || !motion) return;
        const context = motion.gsap.context(() => play(motion, el), el);
        return () => context.revert();
        // Once, as it appears.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
};
