import type { Motion } from './loadMotion.ts';

/**
 * What an element marked `data-motion` does as it comes into view:
 * - `lines`: a heading rises line by line from behind a mask, settling from a slight tilt.
 * - `text`: running text arrives line by line.
 * - `rise`: fades up as one.
 * - `stagger`: its children come in one after another. A child (a card, a row) rises, then
 *   plays its own parts (`data-motion-part`) in the order they read.
 * - `frame`: a large image wipes open from the bottom as the picture settles, then drifts
 *   gently as the page scrolls.
 * - In a hero (`data-motion-hero`), as it scrolls away: `hero-out` lifts and fades, `hero-drift`
 *   sinks the other way, `hero-fade` fades first.
 *
 * Parts (`data-motion-part`, inside a `stagger` child) are `lines`, `text`, `fade`, `rule`
 * (a line drawn from the left), `items` (its children one by one), `pop` (grows into place)
 * and `media` (its pictures wipe open).
 */
export type MotionKind =
    | 'lines'
    | 'text'
    | 'rise'
    | 'stagger'
    | 'frame'
    | 'hero-out'
    | 'hero-drift'
    | 'hero-fade';
export type MotionPart = 'lines' | 'text' | 'fade' | 'rule' | 'items' | 'pop' | 'media';

type Effect = 'lines' | 'text' | 'rise' | 'fade' | 'rule' | 'items' | 'pop' | 'media' | 'frame';

/** Where a reveal starts: once the element's top is a little way up the screen. */
const START = 'top 88%';
/** Quick off the mark, then a long, soft settle. */
const SETTLE = 'expo.out';
/** Gentler, for text and small things. */
const EASE = 'power3.out';
/** Between items revealed together, and between a card's parts. */
const STAGGER = 0.1;
const PART_GAP = 0.08;
/** How far a large image is zoomed while it drifts, so its edges never show. */
const DRIFT_SCALE = 1.1;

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

type Unit = { el: HTMLElement; effect: Effect; parts: { el: HTMLElement; effect: Effect }[] };

const HERO_KINDS = new Set<MotionKind>(['hero-out', 'hero-drift', 'hero-fade']);

/**
 * Prepares a page's motion: hides what will be revealed and plays an entrance at once, then,
 * from `start` (once the page has moved to where it's going), reveals the rest as it scrolls
 * into view. `revert` undoes all of it, leaving the page as rendered.
 */
export const animatePage = (
    { gsap, ScrollTrigger, SplitText }: Motion,
    root: HTMLElement,
    { entrance, scrollTop }: Options,
) => {
    const screenBottom = (entrance ? scrollTop : window.scrollY) + window.innerHeight;
    const onFirstScreen = (el: Element) =>
        el.getBoundingClientRect().top + window.scrollY < screenBottom;

    const splits = new Map<HTMLElement, InstanceType<typeof SplitText>>();
    const intro: Unit[][] = [];
    const later: Unit[][] = [];
    const heroes: { el: HTMLElement; kind: MotionKind }[] = [];
    const drifting: HTMLElement[] = [];

    const imagesOf = (el: HTMLElement) => [...el.querySelectorAll('img')];
    /** Splits text into lines, whole again once it's in place (so it rewraps with the screen). */
    const split = (el: HTMLElement, mask: boolean) => {
        // ARIA left alone: the text stays in place, only wrapped by line, so it reads as
        // before. (SplitText's own labelling isn't allowed on a paragraph, and would hide a
        // link inside from screen readers while it's still focusable.)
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
            case 'frame':
                gsap.set(el, { y: 60 });
                gsap.set(imagesOf(el), { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.35 });
                break;
        }
    };

    const show = (el: HTMLElement, effect: Effect, timeline: gsap.core.Timeline, at: number) => {
        switch (effect) {
            case 'lines':
                timeline.to(
                    splits.get(el)?.lines ?? [],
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
                    splits.get(el)?.lines ?? [],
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
        group.forEach((unit, index) => showUnit(unit, timeline, index * STAGGER));
        return timeline;
    };

    const context = gsap.context(() => {
        root.querySelectorAll<HTMLElement>('[data-motion]').forEach((el) => {
            const kind = el.dataset.motion as MotionKind;

            if (HERO_KINDS.has(kind)) {
                heroes.push({ el, kind });
                return;
            }

            const units: Unit[] =
                kind === 'stagger'
                    ? [...el.children].map((child) => {
                          const parts = [
                              ...child.querySelectorAll<HTMLElement>('[data-motion-part]'),
                          ].map((part) => ({
                              el: part,
                              effect: part.dataset.motionPart as MotionPart,
                          }));
                          return { el: child as HTMLElement, effect: 'rise', parts };
                      })
                    : [{ el, effect: kind as Effect, parts: [] }];

            const onScreen = units.filter((unit) => onFirstScreen(unit.el));
            const below = units.filter((unit) => !onFirstScreen(unit.el));

            if (entrance && onScreen.length) intro.push(onScreen);
            if (below.length) later.push(below);
        });

        const moving = [...intro, ...later].flat();
        moving.forEach(hideUnit);
        drifting.push(...moving.filter((unit) => unit.effect === 'frame').map((unit) => unit.el));

        // The first screen of a new page, in the order it reads.
        const entranceTimeline = gsap.timeline({ delay: 0.05 });
        intro.forEach((group, index) => entranceTimeline.add(showGroup(group), index * 0.14));
    }, root);

    return {
        /** Reveals the rest as it comes into view, and starts the drifts. */
        start: () => {
            context.add(() => {
                later.forEach((group) => {
                    ScrollTrigger.batch(
                        group.map((unit) => unit.el),
                        {
                            start: START,
                            once: true,
                            onEnter: (entered) =>
                                showGroup(group.filter((unit) => entered.includes(unit.el))),
                        },
                    );
                });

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
                                scrub: true,
                            },
                        },
                    );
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
        },
        revert: () => {
            context.revert();
            splits.forEach((made) => made.revert());
        },
    };
};
