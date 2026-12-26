// The website's pages use this too, so it must not load the checks of a snapshot.

/** The text without the game's markup. */
export function plainText(text: string): string {
  return text.replace(/<[^<>]*>/g, "");
}
