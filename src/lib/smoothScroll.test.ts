import { createEvent, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdScroll, scrollToHash } from './smoothScroll.ts';

const setUp = (href: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.addEventListener('click', (event) =>
        scrollToHash(event as unknown as Parameters<typeof scrollToHash>[0]),
    );
    const section = document.createElement('section');
    section.id = 'our-story';
    document.body.append(link, section);
    return { link, section };
};

describe('scrollToHash', () => {
    const scrollIntoView = vi.fn();

    beforeEach(() => {
        Element.prototype.scrollIntoView = scrollIntoView;
        window.matchMedia = vi.fn().mockReturnValue({ matches: false });
        window.history.replaceState({ idx: 3 }, '', '/about');
    });

    afterEach(() => {
        document.body.innerHTML = '';
        scrollIntoView.mockReset();
    });

    it('glides to the section, puts its hash in the address and focuses it', () => {
        const { link, section } = setUp('#our-story');
        const click = createEvent.click(link, { button: 0 });

        fireEvent(link, click);

        expect(click.defaultPrevented).toBe(true);
        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
        expect(window.location.hash).toBe('#our-story');
        expect(window.history.state).toEqual({ idx: 3 });
        expect(section).toHaveAttribute('tabindex', '-1');
        expect(section).toHaveFocus();
    });

    it('leaves a modified click to the browser, as for a new tab', () => {
        const { link } = setUp('#our-story');
        const click = createEvent.click(link, { button: 0, metaKey: true });

        fireEvent(link, click);

        expect(click.defaultPrevented).toBe(false);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('leaves a link whose section is not on the page to the browser', () => {
        const { link } = setUp('#nowhere');
        const click = createEvent.click(link, { button: 0 });

        fireEvent(link, click);

        expect(click.defaultPrevented).toBe(false);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});

describe('holdScroll', () => {
    /** A box whose content is taller than it is, or not. */
    const box = (scrolls: boolean) => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'clientHeight', { value: 300 });
        Object.defineProperty(el, 'scrollHeight', { value: scrolls ? 900 : 300 });
        const inside = document.createElement('a');
        el.append(inside);
        document.body.append(el);
        return { el, inside };
    };

    afterEach(() => {
        holdScroll(false);
        document.body.innerHTML = '';
    });

    it('holds the page still: the wheel, touch and scrolling keys are cancelled', () => {
        holdScroll(true);

        expect(fireEvent.wheel(document.body, { deltaY: 100 })).toBe(false);
        expect(fireEvent.touchMove(document.body)).toBe(false);
        expect(fireEvent.keyDown(document.body, { key: 'PageDown' })).toBe(false);
        // Other keys are left alone: Tab, Esc and typing still work.
        expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(true);
    });

    it('lets the page scroll again once released', () => {
        holdScroll(true);
        holdScroll(false);

        expect(fireEvent.wheel(document.body, { deltaY: 100 })).toBe(true);
        expect(fireEvent.keyDown(document.body, { key: 'PageDown' })).toBe(true);
    });

    it('lets a box that has more to show scroll itself (the menu, on a short screen)', () => {
        const { el, inside } = box(true);
        holdScroll(true, el);

        expect(fireEvent.wheel(inside, { deltaY: 100 })).toBe(true);
        expect(fireEvent.touchMove(inside)).toBe(true);
        // Still not the page around it.
        expect(fireEvent.wheel(document.body, { deltaY: 100 })).toBe(false);
    });

    it('holds a box with nothing more to show, so the page behind it never moves', () => {
        const { el, inside } = box(false);
        holdScroll(true, el);

        expect(fireEvent.wheel(inside, { deltaY: 100 })).toBe(false);
    });

    it('lets the scrolling keys move a box that has the focus and more to show', () => {
        const { el, inside } = box(true);
        inside.href = '#';
        holdScroll(true, el);
        inside.focus();

        expect(fireEvent.keyDown(inside, { key: 'ArrowDown' })).toBe(true);
    });
});
