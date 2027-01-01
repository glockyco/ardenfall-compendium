/** An effect on the page about the rules. */
interface Effect {
  /** Pages and the search lead to it. */
  id: string;
  /** As the game calls it on the screen, and in `effects.json`, which holds its icon. */
  name: string;
  text: string;
}
export interface EffectGroup {
  id: string;
  title: string;
  effects: readonly Effect[];
}
