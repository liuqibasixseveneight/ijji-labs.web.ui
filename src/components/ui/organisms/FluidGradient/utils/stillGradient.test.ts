import { describe, expect, it } from 'vitest';

import { palettes } from './config';
import { fluidColour, stillGradient } from './stillGradient';

type Rgb = [number, number, number];
const luminance = (rgb: Rgb) => {
    const [r, g, b] = rgb.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** The hero's text: white over a dark-looking palette, near-black (#0d0f0f) over a light one. */
const TEXT_ON_LIGHT = luminance([13 / 255, 15 / 255, 15 / 255]);

describe('stillGradient', () => {
    it.each(Object.entries(palettes))(
        "%s: the hero's text stays readable on the still gradient",
        (_, palette) => {
            const text = palette.isDark ? 1 : TEXT_ON_LIGHT;
            [0.35, 0.5, 0.65].forEach((level) =>
                expect(contrast(luminance(fluidColour(palette, level)), text)).toBeGreaterThan(4.5),
            );
        },
    );

    it('is a radial gradient of the fluid at rest', () => {
        expect(stillGradient(palettes.silk)).toBe(
            'radial-gradient(ellipse at 60% 40%, rgb(200 200 200) 0%, rgb(183 183 183) 55%, rgb(156 156 156) 100%)',
        );
    });
});
