/**
 * What the intro (Home's opening curtain) waits on, and whether it still has to play: only on
 * the page the visit opened with, never on a page reached from another.
 */

let started = false;
let markReady: () => void = () => {};
const heroReady = new Promise<void>((resolve) => {
    markReady = resolve;
});

/** Called once the app is running: from then on, Home opens without its curtain. */
export const markAppStarted = () => {
    started = true;
};

/** Whether this is the page the visit opened with (true while pre-rendering). */
export const isOpeningPage = () => !started;

/** The hero has what it will show: the moving fluid, or its still gradient for good. */
export const markHeroReady = () => markReady();

/** Resolves once the hero is ready (see markHeroReady). */
export const whenHeroReady = () => heroReady;
