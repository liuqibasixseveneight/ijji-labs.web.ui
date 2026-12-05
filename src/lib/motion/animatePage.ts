import { introWaiting, onIntroLift } from '../intro.ts';
import { heroTitle } from './heroTitle.ts';
import type { Motion } from './loadMotion.ts';
import { menuUncoverDelay } from './menuMotion.ts';
import { replayOnReturn, showNow } from './replay.ts';

/**
 * What an element marked `data-motion` does as it comes into view:
 * - `lines`: a heading rises line by line from behind a mask, settling from a slight tilt.
 * - `text`: running text arrives line by line.
 * - `rise`: fades up as one.
 * - `stagger`: its children come in one after another. A child (a card, a row) rises, then
 *   plays its own parts (`data-motion-part`) in the order they read; one marked
 *   `data-motion-unit='still'` stays put and only plays its parts.
 * - `frame`: a large image wipes open from the bottom as the picture settles, then drifts
 *   gently as the page scrolls.
 * - In a hero (`data-motion-hero`), as it scrolls away: `hero-out` lifts and fades, `hero-drift`
 *   sinks the other way, `hero-fade` fades first.
 *
 * Parts (`data-motion-part`, inside a `stagger` child) are `lines`, `text`, `fade`, `rule`
 * (a line drawn from the left), `items` (its children one by one), `pop` (grows into place)
 * `media` (its pictures wipe open) and `field` (a form field draws open from the left).
 *
 * Forms, and anything inside `data-motion-once` (a policy, read and re-read), are revealed once
 * and never hidden again: what someone typed, or is reading, stays put as they scroll back.
 *
 * Tied to the scroll: `data-motion-focus` (the element gets `is-focused` while it crosses the
 * reading line, for CSS to style: a step in a sequence lighting up as it's read). Headings
 * never move with the scroll: once revealed, they sit still with the page.
 */
export type MotionKind =
    | 'lines'
    | 'text'
    | 'rise'
    | 'stagger'
    | 'frame'
    | 'hero-out'
    | 'hero-drift'
    | 'hero-fade'
    | 'hero-title'
    | 'hero-lede';
export type MotionPart = 'lines' | 'text' | 'fade' | 'rule' | 'items' | 'pop' | 'media' | 'field';

export type Effect =
    | 'lines'
    | 'text'
    | 'rise'
    | 'fade'
    | 'rule'
    | 'items'
    | 'pop'
    | 'media'
    | 'field'
    | 'frame'
    /** Doesn't move itself; only its parts play. */
    | 'still';

/** Where a reveal starts: once the element's top is this far down the screen (88%). */
const START = 0.88;
/** Quick off the mark, then a long, soft settle. */
const SETTLE = 'expo.out';
/** Gentler, for text and small things. */
const EASE = 'power3.out';
/** Between items revealed together, and between a card's parts. */
const STAGGER = 0.1;
const PART_GAP = 0.08;
/** How far a large image is zoomed while it drifts, so its edges never show. */
const DRIFT_SCALE = 1.1;
/** A form field draws open from the left, its rounded box wiping in. */
export const FIELD_SHUT = 'inset(0% 100% 0% 0% round 0.75rem)';
export const FIELD_OPEN = 'inset(0% 0% 0% 0% round 0.75rem)';
/** Scroll-linked motion trails the scroll by this many seconds, so it glides rather than ticks. */
const SCRUB = 0.5;
/** Where a step comes into focus (`data-motion-focus`): a little above the middle. */
const READING_LINE = '58%';
/** How long the page's height must hold still before scroll positions are measured again. */
const REMEASURE_DELAY = 150;
/** After the opening curtain starts to lift, when the hero's heading begins to rise. */
const INTRO_DELAY = 0.45;
/**
 * How long, in ms, hiding what's below the first screen may hold the main thread at a time.
 * Splitting text measures the page, so done all at once it blocked a phone for over half a
 * second; in slices like this, taps and scrolling are never kept waiting.
 */
const SLICE = 12;

type Options = {
    /**
     * A page arrived at from another: what's on its first screen plays in, in order. On the
     * first load that is left as it was rendered (it's what the visitor already sees, and its
     * main heading and image must paint at once); only what's below it waits to be revealed.
     */
    entrance: boolean;
    /** Where the page will be once it has moved to its top or a section (for an entrance). */
    scrollTop: number;
};

export type Unit = {
    el: HTMLElement;
    effect: Effect;
    parts: { el: HTMLElement; effect: Effect }[];
};

const HERO_KINDS = new Set<MotionKind>(['hero-out', 'hero-drift', 'hero-fade']);

/**
 * Prepares a page's motion: hides what will be revealed and plays an entrance at once, then,
 * from `start` (once the page has moved to where it's going), reveals the rest as it scrolls
 * into view. `revert` undoes all of it, leaving the page as rendered.
 */
export const animatePage = (
    motion: Motion,
    root: HTMLElement,
    { entrance, scrollTop }: Options,
) => {
    const { gsap, ScrollTrigger, SplitText } = motion;

    /**
     * The scroll position a reveal starts at: when the element's top (where it rests, not where
     * it's hidden) reaches START, or just before the very bottom of the page for things too
     * near the end to ever get that far, like the footer's last row.
     */
    const revealAt = ({ trigger }: ScrollTrigger) => {
        const el = trigger as HTMLElement;
        const top =
            el.getBoundingClientRect().top + window.scrollY - Number(gsap.getProperty(el, 'y'));
        return Math.max(
            0,
            Math.min(top - window.innerHeight * START, ScrollTrigger.maxScroll(window) - 1),
        );
    };
    const screenBottom = (entrance ? scrollTop : window.scrollY) + window.innerHeight;
    const onFirstScreen = (el: Element) =>
        el.getBoundingClientRect().top + window.scrollY < screenBottom;

    const splits = new Map<HTMLElement, InstanceType<typeof SplitText>>();
    /** Each split element's size as rendered, to check splitting it moved nothing. */
    const sizes = new Map<HTMLElement, [number, number]>();
    const sizeOf = (el: HTMLElement): [number, number] => [el.offsetWidth, el.offsetHeight];
    const intro: Unit[][] = [];
    const later: Unit[][] = [];
    /** On the first screen of a first visit: shown as rendered, and replayed from then on. */
    const resting: Unit[][] = [];
    /** Units that have had their first reveal (or never needed one). */
    const revealed = new Set<HTMLElement>();
    const heroes: { el: HTMLElement; kind: MotionKind }[] = [];
    const drifting: HTMLElement[] = [];
    const heroText: Partial<Record<'hero-title' | 'hero-lede', HTMLElement>> = {};
    let stopLift: (() => void) | undefined;
    let stopWatching: (() => void) | undefined;
    /** Set once everything below the first screen is hidden, ready to be revealed. */
    let prepared = false;
    let startWhenPrepared: (() => void) | undefined;
    let preparing: ReturnType<typeof setTimeout> | undefined;

    const imagesOf = (el: HTMLElement) => [...el.querySelectorAll('img')];
    /** Splits text into lines, whole again once it's in place (so it rewraps with the screen). */
    const split = (el: HTMLElement, mask: boolean) => {
        // ARIA left alone: the text stays in place, only wrapped by line, so it reads as
        // before. (SplitText's own labelling isn't allowed on a paragraph, and would hide a
        // link inside from screen readers while it's still focusable.)
        sizes.set(el, sizeOf(el));
        const made = SplitText.create(el, {
            type: 'lines',
            aria: 'none',
            ...(mask && { mask: 'lines' as const }),
        });
        splits.set(el, made);
        return made;
    };
    const unsplit = (el: HTMLElement) => () => splits.get(el)?.revert();

    const hide = (el: HTMLElement, effect: Effect) => {
        switch (effect) {
            case 'lines': {
                const { masks, lines } = split(el, true);
                // Room below each line, so tight headings keep their descenders as they rise.
                gsap.set(masks, { paddingBottom: '0.2em', marginBottom: '-0.2em' });
                gsap.set(lines, { yPercent: 120, rotate: 2.5, transformOrigin: '0% 100%' });
                break;
            }
            case 'text':
                gsap.set(split(el, false).lines, { y: 18, opacity: 0 });
                break;
            case 'rise':
                gsap.set(el, { y: 40, opacity: 0 });
                break;
            case 'fade':
                gsap.set(el, { y: 14, opacity: 0 });
                break;
            case 'rule':
                gsap.set(el, { scaleX: 0, transformOrigin: '0% 50%' });
                break;
            case 'items':
                gsap.set(el.children, { y: 12, opacity: 0 });
                break;
            case 'pop':
                gsap.set(el, { scale: 0.86, opacity: 0 });
                break;
            case 'media':
                gsap.set(imagesOf(el), { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.3 });
                break;
            case 'field':
                gsap.set(el, { clipPath: FIELD_SHUT, opacity: 0 });
                break;
            case 'frame':
                gsap.set(el, { y: 60 });
                gsap.set(imagesOf(el), { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.35 });
                break;
        }
    };

    const show = (el: HTMLElement, effect: Effect, timeline: gsap.core.Timeline, at: number) => {
        const lines = splits.get(el)?.lines;
        if ((effect === 'lines' || effect === 'text') && !lines) {
            show(el, 'fade', timeline, at);
            return;
        }
        switch (effect) {
            case 'lines':
                timeline.to(
                    lines ?? [],
                    {
                        yPercent: 0,
                        rotate: 0,
                        duration: 1.3,
                        ease: SETTLE,
                        stagger: 0.1,
                        onComplete: unsplit(el),
                    },
                    at,
                );
                break;
            case 'text':
                timeline.to(
                    lines ?? [],
                    {
                        y: 0,
                        opacity: 1,
                        duration: 1,
                        ease: EASE,
                        stagger: 0.07,
                        onComplete: unsplit(el),
                    },
                    at,
                );
                break;
            case 'rise':
            case 'fade':
                timeline.to(
                    el,
                    {
                        y: 0,
                        opacity: 1,
                        duration: effect === 'rise' ? 1.1 : 0.9,
                        ease: EASE,
                        clearProps: 'transform,opacity',
                    },
                    at,
                );
                break;
            case 'rule':
                timeline.to(
                    el,
                    { scaleX: 1, duration: 1.4, ease: SETTLE, clearProps: 'transform' },
                    at,
                );
                break;
            case 'items':
                timeline.to(
                    el.children,
                    {
                        y: 0,
                        opacity: 1,
                        duration: 0.8,
                        ease: EASE,
                        stagger: 0.05,
                        clearProps: 'transform,opacity',
                    },
                    at,
                );
                break;
            case 'pop':
                timeline.to(
                    el,
                    {
                        scale: 1,
                        opacity: 1,
                        duration: 1.2,
                        ease: SETTLE,
                        clearProps: 'transform,opacity',
                    },
                    at,
                );
                break;
            case 'media':
                timeline.to(
                    imagesOf(el),
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: 1,
                        duration: 1.6,
                        ease: SETTLE,
                        clearProps: 'clipPath,transform',
                    },
                    at,
                );
                break;
            case 'field':
                timeline.to(
                    el,
                    {
                        clipPath: FIELD_OPEN,
                        opacity: 1,
                        duration: 1.1,
                        ease: SETTLE,
                        clearProps: 'clipPath,opacity',
                    },
                    at,
                );
                break;
            case 'frame':
                timeline
                    .to(el, { y: 0, duration: 1.4, ease: SETTLE, clearProps: 'transform' }, at)
                    // Settles on a slight zoom, which its drift needs (see start).
                    .to(
                        imagesOf(el),
                        {
                            clipPath: 'inset(0% 0% 0% 0%)',
                            scale: DRIFT_SCALE,
                            duration: 1.8,
                            ease: SETTLE,
                            clearProps: 'clipPath',
                        },
                        at,
                    );
                break;
        }
    };

    /**
     * Text that splitting reflowed (SplitText measures word by word, so a line can break a word
     * sooner than the browser would) would jump once the split is undone. It's put back whole
     * and simply fades up instead, so nothing moves after its reveal.
     */
    const keepLayout = (only?: Set<HTMLElement>) => {
        splits.forEach((made, el) => {
            if (only && !only.has(el)) return;
            const [width, height] = sizes.get(el) ?? sizeOf(el);
            const [nowWidth, nowHeight] = sizeOf(el);
            if (Math.abs(nowWidth - width) < 1 && Math.abs(nowHeight - height) < 1) return;
            made.revert();
            splits.delete(el);
            hide(el, 'fade');
        });
    };

    const hideUnit = ({ el, effect, parts }: Unit) => {
        hide(el, effect);
        parts.forEach((part) => hide(part.el, part.effect));
    };

    const showUnit = (unit: Unit, timeline: gsap.core.Timeline, at: number) => {
        show(unit.el, unit.effect, timeline, at);
        unit.parts.forEach((part, index) =>
            show(part.el, part.effect, timeline, at + 0.15 + index * PART_GAP),
        );
    };

    /** Plays a group in, each unit a beat after the last. */
    const showGroup = (group: Unit[]) => {
        const timeline = gsap.timeline();
        group.forEach((unit, index) => {
            revealed.add(unit.el);
            showUnit(unit, timeline, index * STAGGER);
        });
        return timeline;
    };

    /**
     * Stops a reveal where it is and puts split text back whole, without touching a large
     * image's drift tied to the scroll (its `yPercent`).
     */
    const settle = (el: HTMLElement) => {
        const made = splits.get(el);
        gsap.killTweensOf(el, 'y,yPercent,opacity,clipPath,scale,scaleX');
        gsap.killTweensOf([...el.children, ...(made?.lines ?? [])]);
        gsap.killTweensOf(imagesOf(el), 'clipPath,scale');
        made?.revert();
        splits.delete(el);
    };

    /** Whether a unit plays again on its return: not in a form, nor in `data-motion-once`. */
    const replays = (el: HTMLElement) =>
        !el.closest('form, [data-motion-once]') && !el.querySelector('form');

    const context = gsap.context(() => {
        root.querySelectorAll<HTMLElement>('[data-motion]').forEach((el) => {
            const kind = el.dataset.motion as MotionKind;

            if (HERO_KINDS.has(kind)) {
                heroes.push({ el, kind });
                return;
            }
            if (kind === 'hero-title' || kind === 'hero-lede') {
                heroText[kind] = el;
                return;
            }

            const units: Unit[] =
                kind === 'stagger'
                    ? [...el.children].map((child) => {
                          const parts = [
                              ...child.querySelectorAll<HTMLElement>('[data-motion-part]'),
                          ]
                              // Not the parts of a list inside it, which plays its own.
                              .filter((part) => part.closest('[data-motion="stagger"]') === el)
                              .map((part) => ({
                                  el: part,
                                  effect: part.dataset.motionPart as MotionPart,
                              }));
                          // A child marked `data-motion-unit='still'` stays put while its parts
                          // play (a card whose backdrop shouldn't show through as it fades).
                          const effect: Effect =
                              (child as HTMLElement).dataset.motionUnit === 'still'
                                  ? 'still'
                                  : 'rise';
                          return { el: child as HTMLElement, effect, parts };
                      })
                    : [{ el, effect: kind as Effect, parts: [] }];

            const onScreen = units.filter((unit) => onFirstScreen(unit.el));
            const below = units.filter((unit) => !onFirstScreen(unit.el));

            if (entrance && onScreen.length) intro.push(onScreen);
            if (!entrance && onScreen.length) {
                resting.push(onScreen);
                onScreen.forEach((unit) => revealed.add(unit.el));
            }
            if (below.length) later.push(below);
        });

        // The first screen of a new page is hidden at once, before it's painted.
        intro.flat().forEach(hideUnit);
        keepLayout();
        drifting.push(
            ...[...intro, ...later]
                .flat()
                .filter((unit) => unit.effect === 'frame')
                .map((unit) => unit.el),
        );

        // The first screen of a new page, in the order it reads.
        // Reached from the menu: once the closing menu starts to uncover it.
        const entranceTimeline = gsap.timeline({ delay: 0.05 + menuUncoverDelay() });
        intro.forEach((group, index) => entranceTimeline.add(showGroup(group), index * 0.14));

        // Home's heading: plays in with the page, or as the opening curtain lifts (handed over
        // from the curtain, which then leaves it alone), or, already in view, stays put.
        const title = heroText['hero-title'];
        const lede = heroText['hero-lede'] ?? null;
        const heading =
            title && heroTitle(motion, title, lede, title.closest('[data-motion-hero]') ?? title);
        if (!title || !heading) return;
        if (entrance) {
            heading.hide();
            entranceTimeline.add(heading.reveal(), 0);
        } else if (introWaiting()) {
            heading.hide();
            [title, lede].forEach((el) => el?.setAttribute('data-intro-taken', ''));
            // In step with the curtain's wipe, as the heading comes out from under it.
            stopLift = onIntroLift(() => context.add(() => heading.reveal(INTRO_DELAY)));
        } else {
            heading.settle();
        }
    }, root);

    /**
     * What's below the first screen is hidden a slice at a time (see SLICE), out of sight.
     * Anything someone has already scrolled to, or moved the focus into, meanwhile stays as
     * it is, counted as revealed.
     */
    const queue = later.flat();
    const prepareSlice = () => {
        const until = performance.now() + SLICE;
        const done = new Set<HTMLElement>();
        context.add(() => {
            while (queue.length && performance.now() < until) {
                const unit = queue.shift() as Unit;
                const { top, bottom } = unit.el.getBoundingClientRect();
                const inView = bottom > 0 && top < window.innerHeight;
                if (inView || unit.el.contains(document.activeElement)) {
                    revealed.add(unit.el);
                    continue;
                }
                hideUnit(unit);
                [unit, ...unit.parts].forEach(({ el }) => done.add(el));
            }
            keepLayout(done);
        });
        if (queue.length) {
            preparing = setTimeout(prepareSlice, 0);
            return;
        }
        prepared = true;
        startWhenPrepared?.();
    };
    prepareSlice();

    const startNow = () => {
        context.add(() => {
            later.forEach((group) => {
                const waiting = group.filter((unit) => !revealed.has(unit.el));
                if (!waiting.length) return;
                ScrollTrigger.batch(
                    waiting.map((unit) => unit.el),
                    {
                        start: revealAt,
                        once: true,
                        onEnter: (entered) =>
                            showGroup(waiting.filter((unit) => entered.includes(unit.el))),
                    },
                );
            });

            // And again each time they come back into view, scrolling down or up; not a
            // form or a policy (see above).
            const all = [...intro, ...later, ...resting];
            const replay = replayOnReturn(
                motion,
                all
                    .map((group) => group.filter((unit) => replays(unit.el)))
                    .filter((group) => group.length),
                {
                    ready: (unit) => revealed.has(unit.el),
                    settle,
                    inContext: (fn) => context.add(fn),
                    driftScale: DRIFT_SCALE,
                },
            );

            // Whatever takes the focus is shown at once, revealed or not: a field reached
            // with the keyboard's Next, a link tabbed to, the section the skip link lands on.
            const units = all.flat();
            const onFocus = (event: FocusEvent) => {
                const target = event.target;
                if (!(target instanceof Node)) return;
                units.forEach((unit) => {
                    if (!unit.el.contains(target)) return;
                    context.add(() => {
                        [unit, ...unit.parts].forEach(({ el, effect }) => {
                            settle(el);
                            showNow(motion, el, effect, DRIFT_SCALE);
                        });
                    });
                    revealed.add(unit.el);
                    replay.forget(unit.el);
                });
            };
            root.addEventListener('focusin', onFocus);

            // When the page changes height (an answer opens, a message replaces a form, a
            // picture loads), where everything sits is measured again.
            let timer: ReturnType<typeof setTimeout> | undefined;
            const observer = new ResizeObserver(() => {
                clearTimeout(timer);
                timer = setTimeout(() => ScrollTrigger.refresh(), REMEASURE_DELAY);
            });
            observer.observe(root);
            stopWatching = () => {
                root.removeEventListener('focusin', onFocus);
                observer.disconnect();
                clearTimeout(timer);
            };

            // Large images drift a little slower than the page as it scrolls past.
            drifting.forEach((frame) => {
                gsap.fromTo(
                    imagesOf(frame),
                    { yPercent: -4 },
                    {
                        yPercent: 4,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: frame,
                            start: 'top bottom',
                            end: 'bottom top',
                            scrub: SCRUB,
                        },
                    },
                );
            });

            // A step in a sequence is in focus while it crosses the reading line.
            root.querySelectorAll<HTMLElement>('[data-motion-focus]').forEach((el) => {
                ScrollTrigger.create({
                    trigger: el,
                    start: `top ${READING_LINE}`,
                    end: `bottom ${READING_LINE}`,
                    toggleClass: { targets: el, className: 'is-focused' },
                });
            });

            heroes.forEach(({ el, kind }) => {
                const trigger = el.closest('[data-motion-hero]') ?? el;
                const scroll = { trigger, start: 'top top', scrub: true };

                if (kind === 'hero-out') {
                    gsap.to(el, {
                        yPercent: -22,
                        scale: 0.96,
                        opacity: 0,
                        ease: 'none',
                        scrollTrigger: { ...scroll, end: 'bottom top' },
                    });
                } else if (kind === 'hero-drift') {
                    gsap.to(el, {
                        y: () => window.innerHeight * 0.25,
                        ease: 'none',
                        scrollTrigger: { ...scroll, end: 'bottom top' },
                    });
                } else {
                    gsap.to(el, {
                        opacity: 0,
                        ease: 'none',
                        scrollTrigger: { ...scroll, end: '+=240' },
                    });
                }
            });
        });
        ScrollTrigger.refresh();
    };

    return {
        /**
         * Reveals the rest as it comes into view, and starts the drifts: at once, or as soon
         * as everything below the first screen is ready.
         */
        start: () => {
            if (prepared) startNow();
            else startWhenPrepared = startNow;
        },
        revert: () => {
            clearTimeout(preparing);
            startWhenPrepared = undefined;
            stopLift?.();
            stopWatching?.();
            root.querySelectorAll('[data-intro-taken]').forEach((el) =>
                el.removeAttribute('data-intro-taken'),
            );
            context.revert();
            splits.forEach((made) => made.revert());
        },
    };
};
