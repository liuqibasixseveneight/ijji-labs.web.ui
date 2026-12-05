import { FIELD_OPEN, FIELD_SHUT, type Effect, type Unit } from './animatePage.ts';
import type { Motion } from './loadMotion.ts';

/** Which way something comes back in: from below (scrolling down) or above (scrolling up). */
type Direction = 1 | -1;

/** How far each effect travels as it comes back (pixels, or a share of the height for lines). */
const TRAVEL = { rise: 32, lines: 30, text: 16, fade: 12, items: 10, frame: 48 } as const;
const SETTLE = 'expo.out';
const EASE = 'power3.out';
/** Between units coming back together, and between a unit's parts. */
const GAP = 0.06;
const PART_GAP = 0.04;
/**
 * How far beyond the screen (a share of its height) things are hidden, and start coming back:
 * a replay is already under way as its element scrolls in, so nothing ever arrives blank.
 */
const MARGIN = 0.2;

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

const imagesOf = (el: HTMLElement) => [...el.querySelectorAll('img')];

/** Puts an element where it rests, straight away (it has the focus, or must be seen now). */
export const showNow = ({ gsap }: Motion, el: HTMLElement, effect: Effect, driftScale: number) => {
    switch (effect) {
        case 'items':
            gsap.set(el.children, { clearProps: 'transform,opacity' });
            break;
        case 'media':
            gsap.set(imagesOf(el), { clearProps: 'clipPath,transform' });
            break;
        case 'frame':
            gsap.set(el, { clearProps: 'transform' });
            gsap.set(imagesOf(el), { clipPath: 'inset(0% 0% 0% 0%)', scale: driftScale });
            break;
        case 'still':
            break;
        default:
            // A big heading keeps its drift (`y`); everything else of a reveal goes.
            gsap.set(el, { yPercent: 0, opacity: 1, scale: 1, scaleX: 1, clipPath: 'none' });
            if (!el.hasAttribute('data-motion-depth')) gsap.set(el, { y: 0 });
            gsap.set(el, { clearProps: 'opacity,clipPath' });
    }
};

/**
 * Every reveal plays again when its element comes back into view: once something is well off
 * the screen it's quietly hidden, and it starts coming back just before it returns, from the
 * side it's returning from (from above when scrolling back up), a little quicker than the first
 * time. Text that was split for its first reveal comes back whole, wiped and lifted as one.
 * Returns `forget`, for an element shown at once some other way (it took the focus).
 */
export const replayOnReturn = (
    motion: Motion,
    groups: Unit[][],
    { ready, settle, inContext, driftScale }: Options,
) => {
    const { gsap, ScrollTrigger } = motion;
    const stowed = new Map<HTMLElement, Direction>();
    /** A wipe that opens from the edge it's coming in from. */
    const shut = (direction: Direction) =>
        direction === 1 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)';
    /**
     * Whether an element is truly out of sight. ScrollTrigger's positions can lag behind the
     * page (an answer opening above, a message replacing a form), so this is checked on the
     * spot: nothing on the screen is ever hidden.
     */
    const outOfSight = (el: HTMLElement) => {
        const { top, bottom } = el.getBoundingClientRect();
        return bottom < 0 || top > window.innerHeight;
    };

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
                    { y: 0, opacity: 1, duration: effect === 'rise' ? 0.9 : 0.75, ease: EASE },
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
                        duration: 1,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
            case 'rule':
                timeline.to(el, { scaleX: 1, duration: 1.1, ease: SETTLE }, at);
                break;
            case 'items':
                timeline.to(
                    el.children,
                    { y: 0, opacity: 1, duration: 0.6, ease: EASE, stagger: 0.035 },
                    at,
                );
                break;
            case 'pop':
                timeline.to(el, { scale: 1, opacity: 1, duration: 0.9, ease: SETTLE }, at);
                break;
            case 'media':
                timeline.to(
                    imagesOf(el),
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: 1,
                        duration: 1.2,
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
                        duration: 0.8,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
            case 'frame':
                timeline.to(el, { y: 0, duration: 1.1, ease: SETTLE }, at).to(
                    imagesOf(el),
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: driftScale,
                        duration: 1.3,
                        ease: SETTLE,
                        clearProps: 'clipPath',
                    },
                    at,
                );
                break;
        }
    };

    const margin = () => Math.round(window.innerHeight * MARGIN);

    groups.forEach((group) => {
        const units = new Map(group.map((unit) => [unit.el, unit]));
        const unitsOf = (elements: Element[]) =>
            elements.flatMap((el) => units.get(el as HTMLElement) ?? []);

        const stow = (direction: Direction) => (elements: Element[]) =>
            inContext(() =>
                unitsOf(elements).forEach((unit) => {
                    if (!ready(unit) || stowed.has(unit.el) || !outOfSight(unit.el)) return;
                    // Never while it holds the focus (a field scrolled away from mid-typing).
                    if (unit.el.contains(document.activeElement)) return;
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
                        playOne(part.el, part.effect, timeline, at + 0.08 + partIndex * PART_GAP),
                    );
                });
            });

        ScrollTrigger.batch([...units.keys()], {
            // Hidden once a little way off the screen; back as it nears it again.
            start: () => `top bottom+=${margin()}`,
            end: () => `bottom top-=${margin()}`,
            onLeave: stow(-1),
            onLeaveBack: stow(1),
            onEnter: bringBack,
            onEnterBack: bringBack,
        });
    });

    return {
        /** Takes an element out of the stowed list once it has been shown some other way. */
        forget: (el: HTMLElement) => stowed.delete(el),
    };
};
