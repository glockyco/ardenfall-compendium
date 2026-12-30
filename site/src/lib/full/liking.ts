/** How many points more someone likes the player by an effect, and for how long. Without a time everyone does, while the player wears it. */
export function likedFor(text: string): { points: number; seconds: number | null } | null {
  const found =
    /^Raises the relationship of (?:the target|everyone towards you) by (\d+(?:\.\d+)?)(?: for (\d+(?:\.\d+)?) seconds?)?/.exec(text); // prettier-ignore
  return found && { points: Number(found[1]), seconds: found[2] ? Number(found[2]) : null };
}
