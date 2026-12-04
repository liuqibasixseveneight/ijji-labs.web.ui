import { FIELD_OPEN, FIELD_SHUT, type Effect, type Unit } from './animatePage.ts';
import type { Motion } from './loadMotion.ts';

/** Which way something comes back in: from below (scrolling down) or above (scrolling up). */
type Direction = 1 | -1;

/** How far each effect travels as it comes back (pixels, or a share of the height for lines). */
const TRAVEL = { rise: 40, lines: 35, text: 18, fade: 14, items: 12, frame: 60 } as const;
const SETTLE = 'expo.out';
const EASE = 'power3.out';
/** Between units coming back together, and between a unit's parts. */
const GAP = 0.08;
const PART_GAP = 0.06;

type Options = {
    /** Whether a unit has had its first reveal (only then is it played again). */
    ready: (unit: Unit) => boolean;
    /** Finishes anything still playing on an element, and puts split text back whole. */
    settle: (el: HTMLElement) => void;
    /** Runs `fn` in the page's GSAP context, so leaving the page undoes what it set. */
    inContext: (fn: () => void) => void;
    /** The zoom a large image rests at (for its drift). */
    driftScale: number;
};

/**
 * Every reveal plays again when its element comes back into view: once something has gone
 * fully off the screen it's quietly hidden, and as it returns it comes in from the side it's
 * returning from (from above when scrolling back up), a little quicker than the first time.
 * Text that was split for its first reveal comes back whole, wiped and lifted as one.
 */
export const replayOnReturn = (
    { gsap, ScrollTrigger }: Motion,
    groups: Unit[][],
    { ready, settle, inContext, driftScale }: Options,
) => {
    const stowed = new Map<HTMLElement, Direction>();
    const imagesOf = (el: HTMLElement) => [...el.querySelectorAll('img')];
    /** A wipe that opens from the edge it's coming in from. */
    const shut = (direction: Direction) =>
        direction === 1 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)';

    const stowOne = (el: HTMLElement, effect: Effect, direction: Direction) => {
        settle(el);
        switch (effect) {
            case 'rise':
            case 'text':
            case 'fade':
                gsap.set(el, { y: TRAVEL[effect] * direction, opacity: 0 });
                break;
            case 'lines':
                gsap.set(el, {
                    yPercent: TRAVEL.lines * direction,
                    opacity: 0,
                    clipPath: shut(direction),
                });
                break;
            case 'rule':
                gsap.set(el, {
                    scaleX: 0,
                    transformOrigin: direction === 1 ? '0% 50%' : '100% 50%',
                });
                break;
            case 'items':
                gsap.set(el.children, { y: TRAVEL.items * direction, opacity: 0 });
                break;
            case 'pop':
                gsap.set(el, { scale: 0.86, opacity: 0 });
                break;
            case 'media':
                gsap.set(imagesOf(el), { clipPath: shut(direction), scale: 1.3 });
                break;
            case 'field':
                gsap.set(el, { clipPath: FIELD_SHUT, opacity: 0 });
                break;
            case 'frame':
                gsap.set(el, { y: TRAVEL.frame * direction });
                gsap.set(imagesOf(el), { clipPath: shut(direction), scale: 1.35 });
                break;
        }
    };

    const playOne = (el: HTMLElement, effect: Effect, timeline: gsap.core.Timeline, at: number) => {
        switch (effect) {
            case 'rise':
            case 'text':
            case 'fade':
                timeline.to(
                    el,
                    { y: 0, opacity: 1, duration: effect === 'rise' ? 1 : 0.85, ease: EASE },
                    at,
                );
                break;
            case 'lines':
                timeline.to(
                    el,
                    {
                        yPercent: 0,
                        opacity: 1,
                        clipPath: 'inset(0% 0% 0% 0%)',
                        duration: 1.1,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
            case 'rule':
                timeline.to(el, { scaleX: 1, duration: 1.2, ease: SETTLE }, at);
                break;
            case 'items':
                timeline.to(
                    el.children,
                    { y: 0, opacity: 1, duration: 0.7, ease: EASE, stagger: 0.045 },
                    at,
                );
                break;
            case 'pop':
                timeline.to(el, { scale: 1, opacity: 1, duration: 1, ease: SETTLE }, at);
                break;
            case 'media':
                timeline.to(
                    imagesOf(el),
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: 1,
                        duration: 1.4,
                        ease: SETTLE,
                        clearProps: 'clipPath',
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
                        duration: 0.9,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
            case 'frame':
                timeline.to(el, { y: 0, duration: 1.2, ease: SETTLE }, at).to(
                    imagesOf(el),
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: driftScale,
                        duration: 1.5,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
        }
    };

    groups.forEach((group) => {
        const units = new Map(group.map((unit) => [unit.el, unit]));
        const unitsOf = (elements: Element[]) =>
            elements.flatMap((el) => units.get(el as HTMLElement) ?? []);

        const stow = (direction: Direction) => (elements: Element[]) =>
            inContext(() =>
                unitsOf(elements).forEach((unit) => {
                    if (!ready(unit) || stowed.has(unit.el)) return;
                    stowOne(unit.el, unit.effect, direction);
                    unit.parts.forEach((part) => stowOne(part.el, part.effect, direction));
                    stowed.set(unit.el, direction);
                }),
            );

        const bringBack = (elements: Element[]) =>
            inContext(() => {
                const returning = unitsOf(elements).filter((unit) => stowed.has(unit.el));
                if (!returning.length) return;
                const timeline = gsap.timeline();
                returning.forEach((unit, index) => {
                    stowed.delete(unit.el);
                    const at = index * GAP;
                    playOne(unit.el, unit.effect, timeline, at);
                    unit.parts.forEach((part, partIndex) =>
                        playOne(part.el, part.effect, timeline, at + 0.12 + partIndex * PART_GAP),
                    );
                });
            });

        ScrollTrigger.batch([...units.keys()], {
            // Hidden only once wholly off the screen, so nothing visible ever vanishes.
            start: 'top bottom',
            end: 'bottom top',
            onLeave: stow(-1),
            onLeaveBack: stow(1),
            onEnter: bringBack,
            onEnterBack: bringBack,
        });
    });
};
