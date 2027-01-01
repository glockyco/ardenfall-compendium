import type { Effect, Graph, Reply } from "../../../contract/generated/snapshot.ts";
import type { LastingBonus } from "./document.ts";
import type { SourceContext } from "./sources.ts";
import { needsOf, type Step } from "./stories.ts";
import { listed, unique } from "./text.ts";

/** What replies add to the attributes and skills of a player for good, such as a wish at the end of a quest. */
export function lastingIn({ loaded, stories, world }: SourceContext): LastingBonus[] {
  const { rows } = loaded;
  const found = stories.flatMap(({ steps }) =>
    steps.flatMap((step): LastingBonus[] => {
      const { kind, who, effect: applied } = step.action;
      // A lifetime below 0 has no end.
      if (kind !== "applyEffect" || who?.role !== "player" || applied === null || applied.lifetime >= 0) return []; // prettier-ignore
      const effect = rows.effect.get(applied.effect.id);
      if (effect === undefined) throw new Error(`There is no effect ${applied.effect.id}.`);
      const changes = effect.statChanges
        .filter(({ isFactor }) => !isFactor)
        .map(({ stat, amount }) => {
          const row = rows.stat.get(stat.id);
          if (row === undefined) throw new Error(`There is no stat ${stat.id}.`);
          return { row, points: amount.base + amount.perLevel * applied.level };
        });
      // Whoever gets drunk gains as much as they lose, which nobody would call a bonus.
      if (changes.reduce((sum, { points }) => sum + points, 0) <= 0) return [];
      const reply = replyBefore(step.story.graph, step.nodeId);
      if (reply === null) return [];
      const quest = world.questName(step.story.quest);
      const places = quest === null ? placesOf(loaded, world, step) : [];
      const from = quest === null ? (step.speakers?.[0]?.name ?? null) : null;
      if (quest === null && (from === null || places.length === 0)) return [];
      const also = alsoOf(effect, applied.level, changes.filter(({ points }) => points < 0).map(({ row, points }) => `${-points} ${row.name}`)); // prettier-ignore
      return changes
        .filter(({ points }) => points > 0)
        .map(({ row, points }) => ({ stat: row.gameId, points, quest, from, reply: reply.text, places, also })); // prettier-ignore
    }),
  );
  return unique(found, (each) => JSON.stringify(each));
}

/** What the effect does besides, in a sentence. */
function alsoOf({ tooltip }: Effect, level: number, lost: readonly string[]): string | null {
  const gained = (tooltip?.values ?? []).flatMap(({ member, index, value }) => {
    if (member !== "ModMaxStatEffect.modification" || value === null) return [];
    const [, name] = new RegExp(`Max (\\w+) by \\{${index}\\}`).exec(tooltip?.text ?? "") ?? [];
    if (name === undefined)
      throw new Error("An effect raises something that its text doesn't name.");
    return [`${value.base + value.perLevel * level} ${name}`];
  });
  const parts = [
    ...(gained.length > 0 ? [`gain ${listed(gained, "and")}`] : []),
    ...(lost.length > 0 ? [`lose ${listed(lost, "and")}`] : []),
  ];
  return parts.length === 0 ? null : `You also ${listed(parts, "and")}.`;
}

/** Each place of the thing, with the points that it asks for there, because they follow the level of the place. */
function placesOf(
  loaded: SourceContext["loaded"],
  world: SourceContext["world"],
  { story, nodeId, speakers }: Step,
): LastingBonus["places"] {
  return (speakers ?? []).map((speaker) => {
    const asks = needsOf(loaded, { story: { ...story, speakers: [speaker] }, nodeId }) ?? [];
    const stats = asks.flatMap(({ ways }) => {
      const [[demand, second] = [], other] = ways;
      return demand?.of.kind === "stat" && !second && !other ? [demand.of] : [];
    });
    const [own] = stats;
    return {
      place: world.link(speaker.position),
      needs: own === undefined ? null : { stat: own.id, points: own.points },
    };
  });
}

/** The last reply that a player gives before a node of a conversation. */
function replyBefore({ nodes, edges }: Graph, nodeId: number): Reply | null {
  const seen = new Set<number>();
  const open = [nodeId];
  for (let id = open.shift(); id !== undefined; id = open.shift()) {
    if (seen.has(id)) continue;
    seen.add(id);
    for (const { from, port } of edges.filter(({ to }) => to === id)) {
      const reply = nodes
        .find((node) => node.id === from)
        ?.replies.find((one) => one.port === port);
      if (reply) return reply;
      open.push(from);
    }
  }
  return null;
}
