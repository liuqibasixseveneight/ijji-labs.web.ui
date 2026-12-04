import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';

import { introShowing, markMotionReady } from '../intro.ts';
import { animatePage } from './animatePage.ts';
import { loadedMotion, loadMotion, motionAllowed, type Motion } from './loadMotion.ts';

/** Calls `run` once the browser is idle after loading, so the page's own work comes first. */
const whenIdle = (run: () => void) => {
    if ('requestIdleCallback' in window) {
        const id = window.requestIdleCallback(run, { timeout: 1500 });
        return () => window.cancelIdleCallback(id);
    }
    const timer = globalThis.setTimeout(run, 200);
    return () => globalThis.clearTimeout(timer);
};

/** Where a page will sit once it has moved to its section (`hash`) or its top. */
const destination = (hash: string) => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return 0;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    return target.getBoundingClientRect().top + window.scrollY - margin;
};

/**
 * The site's motion (`data-motion` in `root`): from the first visit, what's below the first
 * screen is revealed as it scrolls into view; on each page after, its first screen plays in
 * too. GSAP loads once the first page is idle, and never for people who ask for less motion.
 */
export const useMotion = (root: RefObject<HTMLElement | null>) => {
    const { pathname, hash } = useLocation();
    const isFirstPage = useRef(true);

    // Before the browser paints a new page, so what's about to play in never flashes first.
    useLayoutEffect(() => {
        const entrance = !isFirstPage.current;
        isFirstPage.current = false;
        const element = root.current;
        if (!element || !motionAllowed()) return;

        let revert: (() => void) | undefined;
        let cancelled = false;

        const run = (motion: Motion) => {
            if (cancelled) return;
            const page = animatePage(motion, element, {
                entrance,
                scrollTop: entrance ? destination(hash) : window.scrollY,
            });
            revert = page.revert;
            markMotionReady();
            // A frame later: by then the page has moved to its top or its section.
            requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && page.start()));
        };

        const motion = loadedMotion();
        let cancelIdle: (() => void) | undefined;
        if (motion) {
            run(motion);
        } else {
            // The first page: split headings into lines only once the fonts are in. Behind
            // Home's curtain, straight away (the curtain waits for it, to hand over the hero's
            // heading); otherwise once the page is idle, so it waits for nothing.
            const load = () => {
                void Promise.all([loadMotion(), document.fonts?.ready])
                    .then(([loaded]) => loaded && run(loaded))
                    .catch(() => {});
            };
            if (introShowing()) load();
            else cancelIdle = whenIdle(load);
        }

        return () => {
            cancelled = true;
            cancelIdle?.();
            revert?.();
        };
        // Only a new page restarts it; a section link on the same page just scrolls.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);
};
