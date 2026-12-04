import { useEffect, useRef, useState } from 'react';

import { useHydrated } from '../../../../lib/useHydrated.ts';
import {
    isOpeningPage,
    runIntroLift,
    whenHeroReady,
    whenMotionReady,
} from '../../../../lib/intro.ts';
import { motionAllowed } from '../../../../lib/motion/loadMotion.ts';
import { holdScroll } from '../../../../lib/smoothScroll.ts';

/** Remembered for the tab, so a reload or a return to Home gets a quicker curtain. */
const SEEN_KEY = 'ijji-intro-seen';
/** The curtain stays at least this long (ms from the page opening), shorter once seen. */
const MIN_TIME = 1400;
const REPEAT_MIN_TIME = 500;
/** And lifts by this time whatever is still loading. */
const MAX_TIME = 3200;
/** How long the logo takes to fly into the navbar. */
const LIFT = 1100;
/** Slow, fast, slow: for things travelling from one place to another. */
const TRAVEL = 'cubic-bezier(0.76, 0, 0.24, 1)';
/** Quick off the mark, then a long, soft settle. */
const SETTLE = 'cubic-bezier(0.16, 1, 0.3, 1)';

const seenBefore = () => {
    try {
        return sessionStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
};

const rememberSeen = () => {
    try {
        sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
        // Storage refused (private browsing): it plays in full again next time.
    }
};

/**
 * Home's opening: a dark curtain with the studio's name and a loading line that follows what
 * the page is really doing (fonts, the page, the hero's fluid). Once ready, the name flies up
 * into the navbar as the curtain wipes away, the hero settles from a slight zoom, its words
 * rise into place and the navbar's buttons drop in.
 *
 * Only on the page a visit opens with, and never for people who ask for less motion (CSS
 * hides it before any script runs). It's in the pre-rendered HTML, so it covers the page from
 * the first paint; if the script never runs, CSS fades it away on its own. The hero is drawn
 * underneath all along, at full strength, so its heading still counts as painted at once.
 */
export const IntroCurtain = () => {
    const [playing, setPlaying] = useState(isOpeningPage);
    const hydrated = useHydrated();
    const backdropRef = useRef<HTMLDivElement>(null);
    const layerRef = useRef<HTMLDivElement>(null);
    const logoRef = useRef<HTMLSpanElement>(null);
    const meterRef = useRef<HTMLDivElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    const countRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const layers = [backdropRef.current, layerRef.current];
        const bar = barRef.current;
        if (!playing || !bar || !motionAllowed()) return;

        // The script has it from here: no CSS fallback, and the line goes on from where
        // CSS had drawn it.
        layers.forEach((layer) => layer?.style.setProperty('animation', 'none'));
        let shown = new DOMMatrixReadOnly(getComputedStyle(bar).transform).a || 0;
        bar.style.animation = 'none';
        holdScroll(true);

        let cancelled = false;
        let frame = 0;
        const animations: Animation[] = [];
        const minTime = seenBefore() ? REPEAT_MIN_TIME : MIN_TIME;

        // How much has really loaded. The line eases towards it, and never finishes before
        // the minimum time.
        let loaded = 0.2;
        const add = (amount: number) => () => {
            loaded = Math.min(1, loaded + amount);
        };
        void document.fonts?.ready.then(add(0.2));
        if (document.readyState === 'complete') add(0.15)();
        else window.addEventListener('load', add(0.15), { once: true });
        void whenHeroReady().then(add(0.3));
        void whenMotionReady().then(add(0.15));

        const play = (
            element: Element | null,
            keyframes: Keyframe[],
            options: KeyframeAnimationOptions,
        ) => {
            if (element) animations.push(element.animate(keyframes, { fill: 'both', ...options }));
        };

        const lift = () => {
            rememberSeen();
            // GSAP plays the hero's heading in (see heroTitle); it marks what it has taken.
            runIntroLift();

            play(
                meterRef.current,
                [
                    { opacity: 1, transform: 'none' },
                    { opacity: 0, transform: 'translateY(0.5rem)' },
                ],
                { duration: 400, easing: 'ease-in' },
            );

            // The name flies to the navbar's logo, centre to centre, growing or shrinking to
            // its size; the real logo appears as it lands. (Its colour looks after itself: see
            // the layer it's drawn on.)
            const logo = logoRef.current;
            const target = document.querySelector<HTMLElement>(
                'nav[aria-label="Site"] a[aria-label="ijji labs home"]',
            );
            if (logo && target) {
                const from = logo.getBoundingClientRect();
                const to = target.getBoundingClientRect();
                const x = to.left + to.width / 2 - (from.left + from.width / 2);
                const y = to.top + to.height / 2 - (from.top + from.height / 2);
                play(
                    logo,
                    [
                        { transform: 'none' },
                        { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width})` },
                    ],
                    { duration: LIFT, delay: 150, easing: TRAVEL },
                );
                play(logo, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: LIFT + 150 });
                play(target, [{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], {
                    duration: LIFT + 151,
                    easing: 'steps(1, end)',
                });
            }

            // The curtain wipes up, a beat behind the name, and is gone before the name lands.
            play(
                backdropRef.current,
                [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }],
                { duration: 800, delay: 180, easing: TRAVEL },
            );

            // Underneath, the hero settles and its words rise into place.
            document.querySelectorAll('[data-intro-zoom]').forEach((element) =>
                play(element, [{ transform: 'scale(1.12)' }, { transform: 'none' }], {
                    duration: 1800,
                    delay: 250,
                    easing: SETTLE,
                }),
            );
            document
                .querySelectorAll('[data-intro-rise]:not([data-intro-taken])')
                .forEach((element) =>
                    play(element, [{ transform: 'translateY(14vh)' }, { transform: 'none' }], {
                        duration: 1400,
                        delay: 420,
                        easing: SETTLE,
                    }),
                );
            document.querySelectorAll('[data-intro-fade]').forEach((element, index) =>
                play(
                    element,
                    [
                        { opacity: 0, transform: 'translateY(-0.75rem)' },
                        { opacity: 1, transform: 'none' },
                    ],
                    { duration: 900, delay: 900 + index * 90, easing: SETTLE },
                ),
            );

            void Promise.all(animations.map((animation) => animation.finished))
                .then(() => {
                    if (cancelled) return;
                    // Out of sight first, so dropping the animations can't flash anything.
                    layers.forEach((layer) => layer?.style.setProperty('visibility', 'hidden'));
                    animations.forEach((animation) => animation.cancel());
                    holdScroll(false);
                    setPlaying(false);
                })
                .catch(() => {});
        };

        const tick = () => {
            const now = performance.now();
            const goal = now >= MAX_TIME ? 1 : Math.min(loaded, now / minTime);
            shown += (goal - shown) * 0.09;
            if (goal === 1 && shown > 0.995) shown = 1;

            bar.style.transform = `scaleX(${shown})`;
            if (countRef.current) countRef.current.textContent = String(Math.round(shown * 100));

            if (shown === 1) lift();
            else frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);

        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
            animations.forEach((animation) => animation.cancel());
            holdScroll(false);
        };
    }, [playing]);

    // Gone at once where nothing animates (in tests; CSS already hides it for reduced motion).
    if (!playing || (hydrated && !motionAllowed())) return null;

    return (
        <>
            <div
                ref={backdropRef}
                data-intro
                aria-hidden='true'
                className='fixed inset-0 z-100 bg-ui-background-primary'
            />

            {/* Drawn as a difference, so the white name reads white over the curtain and
            dark over a light hero as it flies, whatever the palette, and lands in the navbar
            logo's colour. */}
            <div
                ref={layerRef}
                data-intro
                aria-hidden='true'
                className='fixed inset-0 z-101 flex flex-col items-center justify-center gap-8 pointer-events-none mix-blend-difference'
            >
                <span
                    ref={logoRef}
                    className='whitespace-nowrap font-newsreader font-extrabold text-white text-6xl md:text-8xl'
                >
                    ijji labs
                </span>

                <div ref={meterRef} className='flex flex-col items-center gap-3'>
                    <div className='h-px w-40 md:w-56 bg-white/15 overflow-hidden'>
                        <div
                            ref={barRef}
                            data-intro-bar
                            className='h-full w-full origin-left bg-brand-primary'
                        />
                    </div>
                    <span className='text-xs font-bold tracking-[0.2em] text-neutral-400 tabular-nums'>
                        <span ref={countRef}>0</span>%
                    </span>
                </div>
            </div>
        </>
    );
};
