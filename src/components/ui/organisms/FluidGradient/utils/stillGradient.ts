import type { Palette } from './config';
import { hexToRgb } from './hexToRgb';

type Rgb = [number, number, number];

const mix = (from: Rgb, to: Rgb, amount: number): Rgb =>
    from.map((value, index) => value + (to[index] - value) * amount) as Rgb;

/**
 * The colour the fluid's shader (`shaders.ts`) mixes from a palette where its three mixers
 * all sit at `level` (0–1), without the shimmer: the same steps, so the still gradient looks
 * like the fluid at rest.
 */
export const fluidColour = (palette: Palette, level: number): Rgb => {
    const [c1, c2, c3, c4, c5, c6, c7, c8] = (
        [
            palette.color1,
            palette.color2,
            palette.color3,
            palette.color4,
            palette.color5,
            palette.color6,
            palette.color7,
            palette.color8,
        ] as const
    ).map(hexToRgb);
    let colour = c1;
    colour = mix(colour, c2, level * Math.sqrt(level));
    colour = mix(colour, c3, level * level);
    colour = mix(colour, c4, level * Math.sqrt(level));
    for (const next of [c5, c6, c7, c8]) colour = mix(colour, next, level);
    return colour;
};

const css = (rgb: Rgb) => `rgb(${rgb.map((value) => Math.round(value * 255)).join(' ')})`;

/**
 * The still gradient shown until the fluid starts, and instead of it for reduced motion or
 * where WebGL is drawn on the CPU: built from the fluid's own colours, so a palette that
 * looks light (dark text, `isDark` false) stays light and its heading stays readable.
 */
export const stillGradient = (palette: Palette): string =>
    `radial-gradient(ellipse at 60% 40%, ${css(fluidColour(palette, 0.65))} 0%, ${css(
        fluidColour(palette, 0.5),
    )} 55%, ${css(fluidColour(palette, 0.35))} 100%)`;
