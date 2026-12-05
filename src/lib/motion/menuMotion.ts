import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

import { loadedMotion, loadMotion, motionAllowed, type Motion } from './loadMotion.ts';

/**
 * The full-screen menu's motion, in the site's GSAP style. Opening, the panel wipes down
 * from the top like a curtain falling, its contents settling as it does; each row's rule
 * draws in from the left and its label rises from behind its line, then the numbers,
 * descriptions and arrows, the big number and the studio's details. Closing, the labels lift
 * out of their lines and the panel wipes back up, uncovering the page from the bottom.
 * Changing your mind halfway reverses it from where it is.
 *
 * Marked in the menu with `data-menu-*`: `inner` (what settles), `rule`, `label` (inside a
 * line that clips it), `fade` (the small things), `ghost` and `foot`.
 *
 * Without GSAP (people who ask for less motion, or the first moment of a visit before it has
 * loaded) the menu simply appears and goes.
 */

/**
 * `data-menu-open` on the document while the menu is on the screen: from when it starts to
 * open until it has finished closing. The navbar's logo and button stay white meanwhile
 * (`in-data-menu-open:`), over the dark panel, rather than turning dark as it closes.
 */
const markShown = (shown: boolean) => {
    if (shown) document.documentElement.dataset.menuOpen = '';
    else delete document.documentElement.dataset.menuOpen;
};

/** How long after closing starts the page underneath begins to show. */
const UNCOVERING = 0.4;
/** How long the panel takes to come down. */
const OPEN_WIPE = 0.85;
const SHUT = 'inset(0% 0% 100% 0%)';
const OPEN = 'inset(0% 0% 0% 0%)';

let uncoveredAt = 0;

/**
 * Seconds until a closing menu has started to uncover the page: a page reached from the
 * menu waits this long to play in, so its first screen rises as it's uncovered rather than
 * unseen beneath the menu.
 */
export const menuUncoverDelay = () => Math.max(0, (uncoveredAt - performance.now()) / 1000);

const partsOf = (menu: HTMLElement) => {
    const all = (name: string) => [...menu.querySelectorAll<HTMLElement>(`[data-menu-${name}]`)];
    return {
        inner: all('inner'),
        rules: all('rule'),
        labels: all('label'),
        fades: all('fade'),
        ghost: all('ghost'),
        foot: all('foot'),
    };
};

const open = ({ gsap }: Motion, menu: HTMLElement) => {
    const { inner, rules, labels, fades, ghost, foot } = partsOf(menu);
    const timeline = gsap.timeline({
        // Reversed all the way (closed again before it had opened): as it was.
        onReverseComplete: () => {
            gsap.set([menu, ...inner, ...rules, ...labels, ...fades, ...ghost, ...foot], {
                clearProps: 'all',
            });
            markShown(false);
        },
    });

    gsap.set(menu, { visibility: 'visible', clipPath: SHUT });
    gsap.set(inner, { y: -56 });
    gsap.set(rules, { scaleX: 0, transformOrigin: '0% 50%' });
    gsap.set(labels, { yPercent: 115, rotate: 3, transformOrigin: '0% 100%' });
    gsap.set(fades, { opacity: 0, y: 10 });
    gsap.set(ghost, { opacity: 0, xPercent: 8 });
    gsap.set(foot, { opacity: 0, y: 12 });

    return timeline
        .to(menu, { clipPath: OPEN, duration: OPEN_WIPE, ease: 'expo.inOut' }, 0)
        .to(inner, { y: 0, duration: 1.3, ease: 'expo.out' }, 0.12)
        .to(rules, { scaleX: 1, duration: 1.1, ease: 'expo.out', stagger: 0.05 }, 0.35)
        .to(
            labels,
            { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.055 },
            0.38,
        )
        .to(fades, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.02 }, 0.5)
        .to(ghost, { opacity: 1, xPercent: 0, duration: 1.4, ease: 'expo.out' }, 0.45)
        .to(foot, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 0.75);
};

const close = ({ gsap }: Motion, menu: HTMLElement) => {
    const { inner, rules, labels, fades, ghost, foot } = partsOf(menu);
    uncoveredAt = performance.now() + UNCOVERING * 1000;

    return gsap
        .timeline({
            // Closed: back to how it's rendered (hidden by its class), ready to open.
            onComplete: () => {
                gsap.set([menu, ...inner, ...rules, ...labels, ...fades, ...ghost, ...foot], {
                    clearProps: 'all',
                });
                markShown(false);
            },
        })
        .set(menu, { visibility: 'visible' }, 0)
        .to(
            labels,
            // Fading as they go, so a label still rolling back from its hover never shows.
            {
                yPercent: -115,
                rotate: -2,
                opacity: 0,
                duration: 0.42,
                ease: 'power2.in',
                stagger: 0.025,
            },
            0,
        )
        .to([...fades, ...ghost, ...foot], { opacity: 0, duration: 0.3, ease: 'power2.out' }, 0)
        .to(
            rules,
            {
                scaleX: 0,
                transformOrigin: '100% 50%',
                duration: 0.5,
                ease: 'power3.in',
                stagger: 0.03,
            },
            0,
        )
        .to(inner, { y: -40, duration: 0.8, ease: 'power3.in' }, 0.1)
        .to(menu, { clipPath: SHUT, duration: 0.75, ease: 'expo.inOut' }, 0.15);
};

/** Plays the menu (`ref`) open and closed with `isOpen`. */
export const useMenuMotion = (ref: RefObject<HTMLElement | null>, isOpen: boolean) => {
    const timeline = useRef<gsap.core.Timeline | null>(null);
    const rendered = useRef(false);

    // Ready for the first open: GSAP loads once the page is idle (the admin dashboard, which
    // has no page motion, loads it here).
    useEffect(() => {
        if (!motionAllowed() || loadedMotion()) return;
        const timer = setTimeout(() => void loadMotion().catch(() => {}), 1500);
        return () => clearTimeout(timer);
    }, []);

    // Before the browser paints, so the open menu never flashes fully drawn first.
    useLayoutEffect(() => {
        const menu = ref.current;
        // The first render is the closed menu, as rendered: nothing to play.
        if (!rendered.current) {
            rendered.current = true;
            return;
        }
        const motion = loadedMotion();
        if (isOpen) markShown(true);
        if (!menu || !motion) {
            if (!isOpen) markShown(false);
            return;
        }

        // A change of mind while it's moving: turn round from where it is.
        const playing = timeline.current;
        if (playing?.isActive()) {
            const reversing = playing.data === 'open' ? !isOpen : isOpen;
            // Already heading that way: nothing to do.
            if (playing.reversed() === reversing) return;
            // Turned round before, and now back again: on as it was.
            if (playing.reversed()) {
                playing.timeScale(1).play();
                return;
            }
            // Closed while the panel is still coming down, or opened again as it goes up: back
            // the way it came, briskly. Once the panel is down, though, the opening's long tail
            // (the details settling) would take too long to undo: it closes as usual instead,
            // from wherever everything is.
            if (reversing && (playing.data === 'close' || playing.time() < OPEN_WIPE)) {
                playing.timeScale(1.4).reverse();
                if (!isOpen) uncoveredAt = performance.now();
                return;
            }
        }

        playing?.kill();
        const next = isOpen ? open(motion, menu) : close(motion, menu);
        next.data = isOpen ? 'open' : 'close';
        timeline.current = next;
    }, [isOpen, ref]);

    useEffect(
        () => () => {
            timeline.current?.kill();
            markShown(false);
        },
        [],
    );
};
