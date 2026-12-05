import { render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { menuUncoverDelay, useMenuMotion } from './menuMotion.ts';

// Real GSAP: the menu's motion only sets styles, which jsdom has (no layout needed).
vi.mock('./loadMotion.ts', async () => {
    const { gsap } = await import('gsap');
    const motion = { gsap, ScrollTrigger: {}, SplitText: {} };
    return {
        loadedMotion: () => motion,
        loadMotion: async () => motion,
        motionAllowed: () => true,
    };
});

const Menu = ({ isOpen }: { isOpen: boolean }) => {
    const ref = useRef<HTMLDivElement>(null);
    useMenuMotion(ref, isOpen);
    return (
        <div ref={ref} data-testid='menu'>
            <div data-menu-inner>
                <span data-menu-rule />
                <span data-menu-label>Home</span>
                <span data-menu-fade>00</span>
                <span data-menu-ghost />
            </div>
            <div data-menu-foot />
        </div>
    );
};

const marked = () => document.documentElement.hasAttribute('data-menu-open');
/** No styles left on it (GSAP's clearProps may leave an empty attribute). */
const unstyled = (el: HTMLElement) => (el.getAttribute('style') ?? '') === '';

describe('the menu’s motion', () => {
    afterEach(() => {
        delete document.documentElement.dataset.menuOpen;
    });

    it('does nothing as the page first renders, with the menu closed', () => {
        render(<Menu isOpen={false} />);

        expect(unstyled(screen.getByTestId('menu'))).toBe(true);
        expect(marked()).toBe(false);
    });

    it('shows the panel as it starts to wipe down, and marks the document', () => {
        const { rerender } = render(<Menu isOpen={false} />);
        rerender(<Menu isOpen />);

        const menu = screen.getByTestId('menu');
        expect(menu.style.visibility).toBe('visible');
        expect(menu.style.clipPath).not.toBe('');
        expect(marked()).toBe(true);
    });

    it('keeps the document marked until it has finished closing, then puts the menu back as rendered', async () => {
        const { rerender } = render(<Menu isOpen={false} />);
        rerender(<Menu isOpen />);
        // Let it come down.
        await new Promise((resolve) => setTimeout(resolve, 1000));

        rerender(<Menu isOpen={false} />);
        // A page reached from the menu waits a moment, until the panel starts to uncover it.
        expect(menuUncoverDelay()).toBeGreaterThan(0);
        expect(marked()).toBe(true);

        await waitFor(() => expect(marked()).toBe(false));
        expect(unstyled(screen.getByTestId('menu'))).toBe(true);
        expect(unstyled(screen.getByText('Home'))).toBe(true);
    });

    it('turns round when it’s closed while still coming down', async () => {
        const { rerender } = render(<Menu isOpen={false} />);
        rerender(<Menu isOpen />);
        rerender(<Menu isOpen={false} />);

        // Back the way it came, and put back as rendered.
        await waitFor(() => expect(marked()).toBe(false));
        expect(unstyled(screen.getByTestId('menu'))).toBe(true);
    });

    it('stays open when it’s opened again as it goes back up', async () => {
        const { rerender } = render(<Menu isOpen={false} />);
        rerender(<Menu isOpen />);
        rerender(<Menu isOpen={false} />);
        rerender(<Menu isOpen />);

        await new Promise((resolve) => setTimeout(resolve, 1500));
        expect(marked()).toBe(true);
        expect(screen.getByTestId('menu').style.visibility).toBe('visible');
    });
});
