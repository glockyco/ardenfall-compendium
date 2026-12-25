export type Rgb = [red: number, green: number, blue: number];

/** `--ground` and `--ink-soft` of app.css. */
export const ground: Rgb = [0x22, 0x0c, 0x10];
export const ink: Rgb = [0xdf, 0xbf, 0xb0];

/** How much light a colour gives, as WCAG counts it. */
function luminance(colour: Rgb): number {
  const [red, green, blue] = colour.map((value) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
export function contrast(a: Rgb, b: Rgb): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** The mean colour of a drawing, from its raw pixels with an alpha channel. */
export function meanOf(pixels: Uint8Array): Rgb {
  const sum = [0, 0, 0, 0];
  for (let at = 0; at < pixels.length; at += 4) {
    const alpha = pixels[at + 3]!;
    for (let channel = 0; channel < 3; channel++) sum[channel]! += pixels[at + channel]! * alpha;
    sum[3]! += alpha;
  }
  return sum.slice(0, 3).map((value) => value / Math.max(1, sum[3]!)) as Rgb;
}
