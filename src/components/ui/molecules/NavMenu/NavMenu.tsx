import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { clsx } from 'clsx';

import { site } from '../../../../content/site.ts';
import { useMenuMotion } from '../../../../lib/motion/menuMotion.ts';
import { holdScroll } from '../../../../lib/smoothScroll.ts';
import { NavMenuItem, RollingText } from '../../atoms';
import { sweepUnderline } from '../../atoms/TextLink/sweepUnderline.ts';
import type { NavMenuProps } from './types.ts';

export const NavMenu = ({ id, isOpen, setIsOpen, links, label = 'Main', footer }: NavMenuProps) => {
    const [hoveredItem, setHoveredItem] = useState<number | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const { pathname } = useLocation();

    useMenuMotion(menuRef, isOpen);

    // While it's open the page behind stays still (only the menu itself may scroll, on a
    // short screen).
    useEffect(() => {
        if (!isOpen) return;
        holdScroll(true, scrollRef.current ?? undefined);
        return () => holdScroll(false);
    }, [isOpen]);

    // Opening the menu takes keyboard focus to its first link.
    useEffect(() => {
        if (isOpen) menuRef.current?.querySelector('a')?.focus();
    }, [isOpen]);

    // The big number behind the list: the row being pointed at, or else the page you're on.
    const current = links.findIndex((link) =>
        link.end === false ? pathname.startsWith(link.to) : link.to === pathname,
    );
    const ghost = hoveredItem ?? (current === -1 ? null : current);

    return (
        <div
            ref={menuRef}
            id={id}
            // Off-screen while closed: keep its links out of the tab order and the accessibility tree.
            inert={!isOpen}
            aria-hidden={!isOpen}
            // Shown and hidden by its class; GSAP plays it in and out (lib/motion/menuMotion).
            className={clsx(
                'fixed inset-0 z-10 bg-ui-background-secondary',
                isOpen ? 'visible' : 'invisible',
            )}
        >
            {/* Clears the navbar at the top, then the list, then the studio's details. */}
            <div
                ref={scrollRef}
                data-menu-inner
                className='relative flex flex-col h-full max-w-380 mx-auto px-6 md:px-8 pt-24 md:pt-[clamp(96px,12vh,116px)] pb-6 [@media(max-height:500px)]:pb-3 overflow-y-auto overscroll-contain'
            >
                <span
                    aria-hidden='true'
                    data-menu-ghost
                    className='hidden md:block absolute right-8 top-1/2 -translate-y-1/2 text-[22vw] leading-none font-extrabold tracking-tighter tabular-nums text-white/[0.03] select-none pointer-events-none'
                >
                    {/* A new number slides in as the pointer moves between rows. */}
                    {ghost !== null && (
                        <span key={ghost} className='block animate-ghost-in'>
                            {links[ghost].num}
                        </span>
                    )}
                </span>

                <nav aria-label={label} className='relative flex-1 flex flex-col justify-center'>
                    <ul className='flex flex-col'>
                        {links.map((link, index) => (
                            <NavMenuItem
                                key={link.to}
                                link={link}
                                setIsOpen={setIsOpen}
                                onHover={() => setHoveredItem(index)}
                                onLeave={() => setHoveredItem(null)}
                            />
                        ))}
                    </ul>
                    <span
                        aria-hidden='true'
                        data-menu-rule
                        className='block h-px bg-white/5 origin-left'
                    />
                </nav>

                <div
                    data-menu-foot
                    className='relative flex flex-wrap items-center justify-between gap-x-8 gap-y-2 pt-6 [@media(max-height:500px)]:pt-3 text-sm text-white/60'
                >
                    {footer ?? (
                        <>
                            {/* The footer's link style: yellow and rolling, with the line
                            sweeping in underneath. The line is on the link; the clipping (the
                            rolling copy waiting below would otherwise count towards the menu's
                            scroll height) is on the text inside, so it doesn't clip the line. */}
                            <a
                                href={`mailto:${site.studioEmail}`}
                                className={clsx(
                                    'group text-white hover:text-brand-primary focus-visible:text-brand-primary transition-colors',
                                    sweepUnderline,
                                )}
                            >
                                <span className='block overflow-hidden'>
                                    <RollingText>{site.studioEmail}</RollingText>
                                </span>
                            </a>
                            <span>{site.location}</span>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
