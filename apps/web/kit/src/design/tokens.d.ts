/** Types du module de jetons du kit « Vague » (src/design/tokens.js), lu par tailwind.config.ts. */
export const marque: Record<string, string>;
export const couleurs: Record<string, [string, string]>;
export const typographie: { famille: string; styles: Record<string, [string, number, number, number, string]> };
export const espacements: Record<string, string>;
export const rayons: Record<string, string>;
export const plans: { ombre: [string, string]; z: number; parallaxe: number }[];
export const durees: Record<string, number>;
export const courbes: Record<string, number[]>;
export function variables(mode: 0 | 1): Record<string, string>;
export function classesTypo(): Record<string, Record<string, string>>;
export function contraste(a: string, b: string): number;
