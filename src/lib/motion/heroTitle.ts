import type { Motion } from './loadMotion.ts';

/** How far the letters drift apart as the hero scrolls away, as a share of their distance from
 * the line's middle. */
const SPREAD = 0.14;
/** And how far the lines part, in ems of the heading's size per line from the middle. */
const PART = 0.35;
/** Each letter, a beat after the last. */
const LETTER_GAP = 0.028;

type SplitResult = { lines: Element[]; chars: Element[]; masks: Element[] };

/**
 * The hero's heading (`data-motion='hero-title'`) and its lede (`hero-lede`): the heading's
 * letters rise one by one from behind their lines, settling from a tilt, and the lede follows
 * line by line. As the hero scrolls away the heading opens up: its lines part and its letters
 * drift apart from the middle, while the hero lifts and fades (`hero-out`).
 *
 * The heading stays split into letters (re-split if it rewraps) for the scroll; it's labelled
 * with its text and its letters are hidden from screen readers, so it reads as one heading.
 * Null where splitting would change its size (how it wraps): then it's left alone.
 */
export const heroTitle = (
    { gsap, SplitText }: Motion,
    title: HTMLElement,
    lede: HTMLElement | null,
    hero: Element,
) => {
    const [width, height] = [title.offsetWidth, title.offsetHeight];
    let revealed = false;
    // Its lines' room for descenders (below) is taken back with a negative margin; this keeps
    // the last line's inside the heading, so its height doesn't change.
    gsap.set(title, { display: 'flow-root' });

    /** Opening up as the hero leaves, from where each letter and line sits now. */
    const scrollAway = ({ lines, masks }: SplitResult) => {
        const timeline = gsap.timeline({
            scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 },
        });
        const size = parseFloat(getComputedStyle(title).fontSize) || 16;
        const middle = (lines.length - 1) / 2;

        lines.forEach((line, index) => {
            const chars = [...line.querySelectorAll('.hero-char')];
            if (!chars.length) return;
            const first = chars[0].getBoundingClientRect();
            const last = chars[chars.length - 1].getBoundingClientRect();
            const centre = (first.left + last.right) / 2;
            const offsets = chars.map((char) => {
                const box = char.getBoundingClientRect();
                return (box.left + box.width / 2 - centre) * SPREAD;
            });

            timeline
                .to(chars, { x: (at: number) => offsets[at], ease: 'none' }, 0)
                .to(masks[index], { y: (index - middle) * PART * size, ease: 'none' }, 0);
        });

        return timeline;
    };

    const split = SplitText.create(title, {
        type: 'lines,words,chars',
        mask: 'lines',
        charsClass: 'hero-char',
        aria: 'auto',
        autoSplit: true,
        onSplit: (self) => {
            // Room below each line for descenders as they rise; none needed once in place.
            gsap.set(self.masks, {
                paddingBottom: '0.15em',
                marginBottom: '-0.15em',
                ...(revealed && { overflow: 'visible' }),
            });
            return scrollAway(self);
        },
    });

    if (title.offsetHeight !== height || title.offsetWidth !== width) {
        split.revert();
        return null;
    }

    let ledeSplit: InstanceType<typeof SplitText> | undefined;

    return {
        /** Hides the heading and lede, ready to play in. */
        hide: () => {
            gsap.set(split.chars, { yPercent: 120, rotate: 12, transformOrigin: '0% 100%' });
            if (!lede) return;
            const ledeHeight = lede.offsetHeight;
            ledeSplit = SplitText.create(lede, { type: 'lines', mask: 'lines', aria: 'none' });
            if (lede.offsetHeight !== ledeHeight) {
                ledeSplit.revert();
                ledeSplit = undefined;
                gsap.set(lede, { y: 24, opacity: 0 });
            } else {
                gsap.set(ledeSplit.lines, { yPercent: 105 });
            }
        },
        /** Plays them in, after `delay` seconds. */
        reveal: (delay = 0) => {
            const timeline = gsap.timeline({
                delay,
                onComplete: () => {
                    revealed = true;
                    // Letters may now drift past their line's edges.
                    gsap.set(split.masks, { overflow: 'visible' });
                },
            });
            timeline.to(
                split.chars,
                {
                    yPercent: 0,
                    rotate: 0,
                    duration: 1.5,
                    ease: 'expo.out',
                    stagger: LETTER_GAP,
                },
                0,
            );
            if (ledeSplit) {
                const made = ledeSplit;
                timeline.to(
                    made.lines,
                    {
                        yPercent: 0,
                        duration: 1.2,
                        ease: 'expo.out',
                        stagger: 0.1,
                        onComplete: () => made.revert(),
                    },
                    0.55,
                );
            } else if (lede) {
                timeline.to(
                    lede,
                    { y: 0, opacity: 1, duration: 1, ease: 'power3.out', clearProps: 'all' },
                    0.55,
                );
            }
            return timeline;
        },
        /** Already in view and staying put: only the scroll-away applies. */
        settle: () => {
            revealed = true;
            gsap.set(split.masks, { overflow: 'visible' });
        },
    };
};
