import { isDemo } from "#lib/build.ts";
import type { ShownEffects } from "./effects.server.ts";
import type { RuleDrawings } from "./gamerules.server.ts";
import type { Drawings } from "./mechanics.server.ts";
import type { ShownTopic } from "./topics.server.ts";

interface RulesPage {
  topics: ShownTopic[];
  effects: ShownEffects;
  /** The numbers beside the texts. Each game has its own. */
  demo: Drawings | null;
  full: RuleDrawings | null;
}
async function read(): Promise<RulesPage> {
  // Each module stops the build with the documents of the other game.
  if (isDemo) {
    const { topics, drawings } = (await import("./mechanics.server.ts")).mechanics();
    return { topics, effects: drawings.effects, demo: drawings, full: null };
  }
  const { topics, drawings } = (await import("./gamerules.server.ts")).gameRules();
  return { topics, effects: drawings.effects, demo: null, full: drawings };
}
/** The page "Game Mechanics" of the game that this build describes. */
export const rulesPage = await read();
