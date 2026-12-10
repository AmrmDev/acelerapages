/**
 * Colour for cards and tiles. Text contrast measured (WCAG):
 * solid tiles ≥ 4.6:1; on soft tints use text-fg / text-fg/75 (≥ 7:1),
 * never text-muted (3.8:1 on the dark tints).
 */
export const solidTones = {
  blue: 'bg-[#1d6ae5] text-white', // 4.95
  yellow: 'bg-caliper text-[#2a2100]', // 9.7
  mint: 'bg-[#14c8a8] text-[#04241f]', // 7.7
  violet: 'bg-[#5e5ce6] text-white', // 5.1
  orange: 'bg-[#ff9500] text-[#2e1600]', // 7.8
  pink: 'bg-[#e0244a] text-white', // 4.65
} as const;
export type SolidTone = keyof typeof solidTones;

export const softTones = [
  'bg-[#e0ecff] dark:bg-[#16284a]',
  'bg-[#d9f7ef] dark:bg-[#0f3029]',
  'bg-[#fff3c4] dark:bg-[#3a3108]',
  'bg-[#ebe9ff] dark:bg-[#26244d]',
  'bg-[#ffe1e8] dark:bg-[#401624]',
  'bg-[#ffe9d1] dark:bg-[#3d2410]',
] as const;

/** Stable soft tint for an id (same person → same colour everywhere). */
export function softToneFor(id: string) {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return softTones[Math.abs(h) % softTones.length]!;
}
