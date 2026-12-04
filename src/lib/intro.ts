/**
 * What the intro (Home's opening curtain) waits on, what it hands over as it lifts, and
 * whether it still has to play: only on the page the visit opened with, never on a page
 * reached from another.
 */

let started = false;

const signal = () => {
    let mark: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
        mark = resolve;
    });
    return { mark: () => mark(), ready: () => ready };
};

const hero = signal();
const motion = signal();
const liftHandlers = new Set<() => void>();
let lifted = false;

/** Called once the app is running: from then on, Home opens without its curtain. */
export const markAppStarted = () => {
    started = true;
};

/** Whether this is the page the visit opened with (true while pre-rendering). */
export const isOpeningPage = () => !started;

/** Whether the curtain is up right now. */
export const introShowing = () =>
    typeof document !== 'undefined' && document.querySelector('[data-intro]') !== null;

/** Whether the curtain is up and hasn't begun to lift: there's still time to hand over. */
export const introWaiting = () => introShowing() && !lifted;

/** The hero has what it will show: the moving fluid, or its still gradient for good. */
export const markHeroReady = hero.mark;
export const whenHeroReady = hero.ready;

/** The page's motion is set up, so the curtain can hand the hero's heading over to it. */
export const markMotionReady = motion.mark;
export const whenMotionReady = motion.ready;

/**
 * Calls `handler` as the curtain lifts, to play something in underneath it. Returns a
 * function that cancels it.
 */
export const onIntroLift = (handler: () => void) => {
    liftHandlers.add(handler);
    return () => {
        liftHandlers.delete(handler);
    };
};

/** The curtain is lifting (IntroCurtain calls this). */
export const runIntroLift = () => {
    lifted = true;
    liftHandlers.forEach((handler) => handler());
};
