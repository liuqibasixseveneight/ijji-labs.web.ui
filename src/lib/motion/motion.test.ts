import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadedMotion, loadMotion, motionAllowed } from './loadMotion.ts';

const matchMedia = (reduce: boolean) =>
    vi.fn().mockImplementation((query: string) => ({
        matches: reduce && query.includes('reduce'),
    })) as unknown as typeof window.matchMedia;

describe('site motion', () => {
    const original = window.matchMedia;
    afterEach(() => {
        window.matchMedia = original;
    });

    it('never loads GSAP for people who ask for less motion', async () => {
        window.matchMedia = matchMedia(true);

        expect(motionAllowed()).toBe(false);
        expect(await loadMotion()).toBeNull();
        expect(loadedMotion()).toBeUndefined();
    });

    it('stays still in tests, where there is no layout to animate', async () => {
        window.matchMedia = matchMedia(false);

        expect(motionAllowed()).toBe(false);
        expect(await loadMotion()).toBeNull();
    });
});
