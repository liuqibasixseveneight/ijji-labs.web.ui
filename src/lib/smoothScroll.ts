import Lenis from 'lenis';
import type { MouseEvent } from 'react';

let lenis: Lenis | undefined;

/**
 * The site's smooth scrolling (Lenis), shared by the public site and the admin dashboard so
 * both scroll the same way. Off when the device asks for less motion.
 */
export const startSmoothScroll = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
    });

    const raf = (time: number) => {
        if (clock) return;
        lenis?.raf(time);
        requestAnimationFrame(raf);
    };

    requestAnimationFrame(raf);
};

let clock = false;

const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp']);
/** A box that may still scroll while the page is held (the menu, on a short screen). */
let scrollable: HTMLElement | undefined;
/** Whether an event belongs to `scrollable`, and it has anything to scroll. */
const inScrollable = (target: EventTarget | null) =>
    !!scrollable &&
    target instanceof Node &&
    scrollable.contains(target) &&
    scrollable.scrollHeight > scrollable.clientHeight;
const stopScroll = (event: Event) => {
    if (!inScrollable(event.target)) event.preventDefault();
};
const stopScrollKeys = (event: Event) => {
    if (!(event instanceof KeyboardEvent) || !SCROLL_KEYS.has(event.key)) return;
    if (!inScrollable(document.activeElement)) event.preventDefault();
};

/**
 * Holds the page still (Home's intro, the open menu), or lets it scroll again. By catching
 * the wheel, touch and scrolling keys rather than hiding the overflow: that can take the
 * scrollbar away and back, changing the page's width and moving whatever is sized to it, and
 * Lenis would go on scrolling the page anyway. `within` may still scroll itself, if it can.
 */
export const holdScroll = (hold: boolean, within?: HTMLElement) => {
    scrollable = hold ? within : undefined;
    const method = hold ? 'addEventListener' : 'removeEventListener';
    window[method]('wheel', stopScroll, { passive: false });
    window[method]('touchmove', stopScroll, { passive: false });
    window[method]('keydown', stopScrollKeys);
    if (hold) lenis?.stop();
    else lenis?.start();
};

/**
 * Calls `listener` as Lenis scrolls the page (never, when smooth scrolling is off), and from
 * then on lets `tick` drive Lenis instead of its own frame loop: once GSAP has loaded, its
 * ticker moves the page and everything tied to the scroll in the same frame, so scroll-linked
 * motion never lags the page by a frame.
 */
export const syncSmoothScroll = (
    listener: () => void,
    tick: (step: (milliseconds: number) => void) => void,
) => {
    if (!lenis) return;
    lenis.on('scroll', listener);
    clock = true;
    tick((milliseconds) => lenis?.raf(milliseconds));
};

/**
 * Ends any glide and tells Lenis where the page really is, so what comes next starts from
 * here. (Lenis keeps its own idea of the position: it misses jumps made while it was busy,
 * and mid-glide it can think it's still where it set off.)
 */
const resync = (instance: Lenis) => {
    instance.stop();
    instance.start();
};

/**
 * Puts a new page at its top, or at a section (`target`), at once. Through Lenis when it's
 * running, which also stops any glide still going: a plain window.scrollTo is ignored while
 * Lenis glides (say, the wheel's last flick when a link is clicked), and the glide would then
 * carry the new page down to where the old one was heading.
 */
export const jumpTo = (target?: HTMLElement) => {
    if (lenis) {
        resync(lenis);
        // Measure the page first: on a first load Lenis can still think it's empty, and would
        // clamp a section's position to 0.
        lenis.resize();
        lenis.scrollTo(target ?? 0, { immediate: true, force: true });
        return;
    }
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
};

/** Glides back to the top of the page (jumps, for people who ask for less motion). */
export const scrollToTop = () => {
    if (lenis) {
        resync(lenis);
        lenis.scrollTo(0);
        return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
};

/**
 * Click handler for an in-page link (`href='#our-story'`): glides to the section rather than
 * jumping, landing below the navbar (Lenis and the browser both honour `scroll-margin-top`).
 * Like a plain anchor it puts the hash in the address bar and moves focus to the section, so
 * the next Tab carries on from there. Modified clicks, and links whose target isn't on the
 * page, are left to the browser.
 */
export const scrollToHash = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }

    const hash = event.currentTarget.hash;
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (!target) return;

    event.preventDefault();

    if (lenis) {
        resync(lenis);
        lenis.scrollTo(target);
    } else {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        target.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    // Keep the router's state, so its history entry stays its own.
    window.history.replaceState(window.history.state, '', hash);

    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
};
