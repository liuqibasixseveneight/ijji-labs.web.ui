import { useRef } from 'react';

import { usePlayIn } from '../../../../lib/motion/usePlayIn.ts';
import { ArtisticFrame, Button } from '../../atoms';
import type { FormErrorProps, FormSuccessProps } from './types.ts';

/**
 * Shown in place of a form once it has been sent. It plays in: the card wipes open, the
 * circle pops in and its tick draws itself, then the words and the button follow.
 */
export const FormSuccess = ({ title, message, actionLabel, onAction }: FormSuccessProps) => {
    const ref = useRef<HTMLDivElement>(null);
    usePlayIn(ref, ({ gsap }, el) => {
        const tick = el.querySelector<SVGPathElement>('[data-success-tick]');
        const length = tick?.getTotalLength?.() ?? 0;
        gsap.timeline({ defaults: { ease: 'expo.out' } })
            .from(el, {
                clipPath: 'inset(0% 0% 100% 0%)',
                y: 24,
                duration: 1,
                clearProps: 'clipPath,transform',
            })
            .from(
                '[data-success-circle]',
                { scale: 0, rotate: -90, duration: 0.9, ease: 'back.out(1.8)', clearProps: 'all' },
                0.25,
            )
            .fromTo(
                tick,
                { strokeDasharray: length, strokeDashoffset: length },
                {
                    strokeDashoffset: 0,
                    duration: 0.6,
                    ease: 'power2.inOut',
                    clearProps: 'strokeDasharray,strokeDashoffset',
                },
                0.6,
            )
            .from(
                '[data-success-text] > *',
                { y: 20, opacity: 0, duration: 0.9, stagger: 0.1, clearProps: 'all' },
                0.5,
            )
            .from(
                '[data-success-action]',
                { y: 16, opacity: 0, duration: 0.9, clearProps: 'all' },
                0.75,
            );
    });

    return (
        <div ref={ref}>
            <ArtisticFrame className='flex flex-col gap-6 py-16 items-center text-center bg-white/50 p-8 shadow-sm backdrop-blur-sm'>
                <div
                    aria-hidden='true'
                    data-success-circle
                    className='w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-2'
                >
                    <svg
                        className='w-10 h-10'
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                    >
                        <path
                            data-success-tick
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            strokeWidth='2.5'
                            d='M5 13l4 4L19 7'
                        />
                    </svg>
                </div>
                <div role='status' data-success-text className='space-y-2'>
                    <h3 className='text-3xl font-extrabold text-ui-background-primary mb-6'>
                        {title}
                    </h3>
                    <p className='text-neutral-500 text-base leading-relaxed max-w-120 mx-auto'>
                        {message}
                    </p>
                </div>
                {actionLabel && onAction && (
                    <div data-success-action className='mt-6'>
                        <Button onClick={onAction} label={actionLabel} />
                    </div>
                )}
            </ArtisticFrame>
        </div>
    );
};

/**
 * Shown under a form when sending failed; what was typed stays in the form. It drops in, and
 * its icon gives a small shake.
 */
export const FormError = ({ title, message }: FormErrorProps) => {
    const ref = useRef<HTMLDivElement>(null);
    usePlayIn(ref, ({ gsap }, el) => {
        gsap.timeline()
            .from(el, { y: -10, opacity: 0, duration: 0.6, ease: 'power3.out', clearProps: 'all' })
            .from(
                'svg',
                {
                    rotate: -20,
                    duration: 0.7,
                    ease: 'elastic.out(1.2, 0.35)',
                    transformOrigin: '50% 50%',
                    clearProps: 'all',
                },
                0.15,
            );
    });

    return (
        <div
            ref={ref}
            role='alert'
            className='flex items-start gap-3 p-4 mt-2 bg-red-50 text-red-800 rounded-lg border border-red-200'
        >
            <svg
                aria-hidden='true'
                className='w-5 h-5 mt-0.5 shrink-0 text-red-500'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
            >
                <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                    d='M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                />
            </svg>
            <div className='flex flex-col'>
                <span className='font-semibold text-sm'>{title}</span>
                <span className='text-sm mt-1'>{message}</span>
            </div>
        </div>
    );
};
