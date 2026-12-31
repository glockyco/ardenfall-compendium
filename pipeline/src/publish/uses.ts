import type { Check } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { atPlace } from "./at-place.ts";
import type { Cast } from "./cast.ts";
import type { Link, Uses } from "./document.ts";
import { type Story, stepsOf } from "./stories.ts";
import { listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

export interface UseContext {
  readonly loaded: LoadedSnapshot;
  readonly world: World;
  readonly stories: readonly Story[];
  readonly cast: Cast;
  /** The page of what teaches or makes a recipe. Null for a recipe that nobody can learn. */
  readonly recipeLink: (recipeId: string) => Link | null;
}

/** What the rows of a page are for. */
export function usesOf(context: UseContext, itemIds: ReadonlySet<string>): Uses {
  return {
    ingredientOf: recipesWith(context, itemIds),
    opens: locksFor(context, itemIds),
    quests: questsWith(context, itemIds),
  };
}

/** The locks that an item opens, by the ids of the doors and containers. */
export function lockIdsOf({ snapshot }: LoadedSnapshot, itemId: string): string[] {
  return [...snapshot.doors, ...snapshot.containers]
    .filter(({ lock }) => lock?.keys.some(({ id }) => id === itemId))
    .map(({ id }) => id);
}

function recipesWith(
  { loaded: { snapshot, rows }, recipeLink }: UseContext,
  itemIds: ReadonlySet<string>,
): Uses["ingredientOf"] {
  const tags = new Set(
    [...itemIds].flatMap((id) => rows.item.get(id)?.tags.map((tag) => tag.id) ?? []),
  );
  return snapshot.recipes
    .flatMap((recipe) => {
      const link = recipeLink(recipe.id);
      if (link === null) return [];
      return recipe.ingredients.flatMap(({ item, tag, count }) => {
        if (item !== null) return itemIds.has(item.id) ? [{ recipe: link, count, as: null }] : [];
        if (tag === null || !tags.has(tag.id)) return [];
        return [{ recipe: link, count, as: shownText(rows.itemTag.get(tag.id)?.name ?? null) }];
      });
    })
    .sort((a, b) => a.recipe.name.localeCompare(b.recipe.name, "en"));
}

function locksFor(
  { loaded: { snapshot, rows }, world, cast }: UseContext,
  itemIds: ReadonlySet<string>,
): Uses["opens"] {
  return [...snapshot.doors, ...snapshot.containers].flatMap((locked) => {
    const { lock, position, name, owners } = locked;
    if (!lock?.keys.some(({ id }) => itemIds.has(id))) return [];
    if (world.conditionsOf("portal" in locked ? "door" : "container", locked) === null) return [];
    const portal =
      "portal" in locked && locked.portal !== null ? rows.portal.get(locked.portal.id) : null;
    const behind = portal?.leadsTo == null ? null : rows.portal.get(portal.leadsTo.id)?.position;
    const leadsTo =
      behind?.cell == null ? null : shownText(rows.cell.get(behind.cell.id)?.name ?? null);
    const shown = shownText(name) ?? "Lock";
    return [
      {
        name: leadsTo === null || leadsTo === shown ? shown : `${shown} to ${leadsTo}`,
        owners: owners.flatMap(({ id }) => {
          const link = cast.linkOf(cast.people.get(id)?.name ?? null, "person");
          return link === null || cast.isCommon(link) ? [] : [link];
        }),
        // Beside a passage its own name would come first.
        place: world.place(portal?.position ?? position),
        spot: world.spot(position),
      },
    ];
  });
}

/** Where a player hands the item over, uses it at an object, or has it noticed. */
function questsWith(
  { loaded, stories, world, cast }: UseContext,
  itemIds: ReadonlySet<string>,
): Uses["quests"] {
  const uses = new Map<string, Uses["quests"][number]>();
  const add = (quest: string | null, text: string | null, people: readonly string[] = []): void => {
    if (text !== null) uses.set(`${quest}\n${text}`, { quest, text, people });
  };
  /** The game marks what only a quest needs. Nobody keeps it, so that the quest takes it says nothing. */
  const isQuestItem = [...itemIds].some((id) => loaded.rows.item.get(id)?.questItem === true);
  const called = (name: string) => (cast.linkOf(name)?.kind === "creature" ? `the ${name}` : name);
  /** Where the objects of a talk are. Of one that belongs to a quest, the page of the quest says it. */
  const placeOf = ({ quest, speakers }: Story): string => {
    if (quest !== null) return "";
    const objects = (speakers ?? []).filter(({ isPerson }) => !isPerson);
    const places = new Set(objects.map(({ position }) => world.place(position).name));
    return places.size === 1 ? ` ${atPlace([...places][0]!)}` : "";
  };
  const handedOver = new Set<Story["graph"]>();
  for (const { story, action } of stepsOf(stories)) {
    if (action.kind !== "takeItem" || action.who?.role !== "player") continue;
    if (!action.subjects.some(({ id }) => itemIds.has(id))) continue;
    handedOver.add(story.graph);
    const count = Math.abs(action.amount ?? 1);
    const amount = count === 1 ? "it" : `${count} of them`;
    const people = namesIn(story, true);
    const objects = namesIn(story, false);
    add(
      world.questName(story.quest),
      people.length > 0
        ? `You can give ${amount} to ${listed(people.map(called), "or")}.`
        : objects.length > 0
          ? `You can use ${amount} at ${listed(objects.map(placed), "or")}${placeOf(story)}.`
          : story.quest === null
            ? `You can use ${amount} at an unnamed object.`
            : isQuestItem
              ? null
              : `The quest takes ${amount} from you.`,
      people,
    );
  }
  for (const story of stories) {
    if (handedOver.has(story.graph) || !asksFor(story, itemIds)) continue;
    const quest = world.questName(story.quest);
    const people = namesIn(story, true);
    const objects = namesIn(story, false);
    if (people.length > 0) {
      // What someone only notices by themselves is nothing that a player does with it.
      if (!isShown(story, itemIds)) continue;
      const whom = listed(people.map(called), "or");
      add(quest, isQuestItem ? `You can show it to ${whom}.` : `You need it for a reply to ${whom}.`, people); // prettier-ignore
    } else if (objects.length > 0)
      add(quest, `You can use it at ${listed(objects.map(placed), "or")}${placeOf(story)}.`);
  }
  // No step may say what a quest item is for.
  if (isQuestItem && uses.size === 0) {
    const giving = stepsOf(stories).filter(
      ({ action }) =>
        action.kind === "giveItem" && action.subjects.some(({ id }) => itemIds.has(id)),
    );
    const quests = new Set(giving.map(({ story }) => world.questName(story.quest)));
    const [quest] = quests;
    if (quests.size === 1 && quest != null) add(quest, "Quest item.");
  }
  return [...uses.values()].sort((a, b) => a.text.localeCompare(b.text, "en"));
}

/** `the vent`. Things of a quest have plain names, which the game writes with capitals. */
const placed = (name: string) => `the ${name.toLowerCase()}`;

function namesIn({ speakers }: Story, isPerson: boolean): string[] {
  const named = (speakers ?? []).filter((speaker) => speaker.isPerson === isPerson);
  return [...new Set(named.flatMap(({ name }) => name ?? []))];
}

/** Whether a check asks for one of the items. */
const asks = (check: Check | null, itemIds: ReadonlySet<string>): boolean =>
  check !== null &&
  !check.negated &&
  ((check.kind === "item" && check.subjects.some(({ id }) => itemIds.has(id))) ||
    check.checks.some((one) => asks(one, itemIds)));
/** Whether a player can say something only with the item. */
const isShown = ({ graph }: Story, itemIds: ReadonlySet<string>): boolean =>
  graph.nodes.some(({ replies }) =>
    replies.some((reply) => asks(reply.condition, itemIds) || asks(reply.check, itemIds)),
  );

function asksFor(story: Story, itemIds: ReadonlySet<string>): boolean {
  return (
    isShown(story, itemIds) ||
    story.graph.nodes.some(
      ({ condition, trigger, branches }) =>
        asks(condition, itemIds) ||
        asks(trigger, itemIds) ||
        branches.some((branch) => asks(branch.condition, itemIds)),
    )
  );
}
