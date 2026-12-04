import { clsx } from 'clsx';

import type { SectionIntroProps } from './types.ts';

const TITLE_SIZES = {
    /** The big band headings: Our services, Our work. */
    display: 'text-5xl sm:text-7xl lg:text-8xl font-extrabold leading-none mb-10',
    /** Headings within running text: Our story, Why independent? */
    heading: 'text-3xl md:text-4xl font-medium mb-10',
} as const;

/** A section's heading and the line under it, coloured for a dark or white band. */
export const SectionIntro = ({
    title,
    lede,
    tone = 'dark',
    size = 'display',
    level = 2,
    id,
    align = 'start',
}: SectionIntroProps) => {
    const Heading = `h${level}` as const;

    return (
        // Centred, it still fills the row: a block sized to its text would narrow while the text
        // is split into lines for its reveal, and widen again after.
        <div
            className={clsx(
                'flex flex-col',
                align === 'center' && 'w-full items-center text-center',
            )}
        >
            <Heading
                id={id}
                data-motion='lines'
                data-motion-depth={size === 'display' ? '' : undefined}
                className={clsx(
                    TITLE_SIZES[size],
                    align === 'center' && 'w-full',
                    tone === 'dark' ? 'text-white' : 'text-ui-background-primary',
                )}
            >
                {title}
            </Heading>

            {lede && (
                <p
                    data-motion='text'
                    className={clsx(
                        'w-full text-lg sm:text-xl max-w-2xl leading-relaxed mb-16',
                        tone === 'dark' ? 'text-neutral-400' : 'text-neutral-600',
                    )}
                >
                    {lede}
                </p>
            )}
        </div>
    );
};
