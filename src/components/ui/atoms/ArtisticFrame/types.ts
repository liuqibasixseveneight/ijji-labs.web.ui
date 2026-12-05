import type { ReactNode } from 'react';

export interface ArtisticFrameProps {
    children: ReactNode;
    className?: string;
    cutSize?: number;
    /** `frame`: rises into view as the picture inside settles (see `useMotion`). */
    motion?: 'frame';
    /** As one part of a card's reveal: `media` wipes its picture open, `fade` fades it up. */
    motionPart?: 'media' | 'fade';
}
