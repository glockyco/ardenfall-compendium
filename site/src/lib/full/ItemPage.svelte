<script lang="ts">
  import type { PageData } from "../../routes/(full)/items/[address]/$types.js";
  import { FULL, skillForFull } from "../../../../pipeline/src/rules/scaling.ts";
  import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
  import Head from "#lib/components/Head.svelte";
  import { character, described, isDemo, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import { lackOf, shareFor, statAt, statsOf, valueOf } from "./character/learned.svelte.ts";
  import { stepsOf } from "./character/steps.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import Banner from "./Banner.svelte";
  import Compare from "./Compare.svelte";
  import { aboutOf, type Fact, NEEDS, scalesOf, skillTable } from "./facts.ts";
  import Facts from "./Facts.svelte";
  import { kindOf, listUrl } from "./kinds.ts";
  import { linked } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import { bookPictureUrl, iconUrl } from "./pictures.ts";
  import Pieces from "./Pieces.svelte";
  import Recipe from "./Recipe.svelte";
  import Rows from "./Rows.svelte";
  import Tag from "./Tag.svelte";
  import type { VersionGroup } from "./versiongroups.ts";
  import Ways from "./Ways.svelte";
  import { and } from "./words.ts";

  const { data }: { data: PageData } = $props();
  const item = $derived(data.item);
  /** What the item is, with the numbers of the reader's character. */
  const about = $derived(aboutOf(item.type, item.about, shareFor));
  const scales = $derived(scalesOf(item.about));
  const stats = $derived(statsOf(scales));
  const called = $derived(item.addition ? `${item.name} (${item.addition})` : item.name);
  const ids = $derived(item.about.map(({ id }) => id));
  const start = $derived(ids[data.first]!);
  let now = $state("");
  const at = $derived(ids.includes(now) ? ids.indexOf(now) : data.first);
  const version = $derived(item.versions[at]!);

  const groups = $derived<VersionGroup[]>([
    {
      id: "all",
      list: item.versions.map(({ name, sources, withoutSource }, index) => {
        const row = about.versions[index];
        return {
          id: ids[index]!,
          name,
          short: row?.short ?? name,
          texts: (row?.texts ?? []).map(({ label, text }) => ({ when: label, text })),
          numbers: row?.numbers ?? [],
          way: item.ways[index]!,
          sources,
          withoutSource,
        };
      }),
    },
  ]);

  /** The skill whose steps the table shows. An item without one follows nothing, or only an attribute. */
  const skill = $derived(scales.flatMap((scale) => scale.skill ?? [])[0]);
  const potion = character.curves.potion;
  /** At this skill a potion does what the game's tooltip says. */
  const full = $derived(
    potion && scales.some(({ curve }) => curve === "potion")
      ? skillForFull(potion, FULL.attribute)
      : null,
  );
  const steps = $derived.by(() => {
    if (skill === undefined) return undefined;
    const others = [statAt(skill).start, valueOf(skill), ...(full === null ? [] : [full])];
    const table = skillTable(item.about, at, stepsOf(scales, others), shareFor); // prettier-ignore
    if (!table) return undefined;
    const { damage, physicalArmor } = item.about[0]!.facts;
    const own = damage ?? physicalArmor;
    const note =
      full !== null
        ? `The game's tooltip shows the numbers for ${statAt(skill).name} ${full}.`
        : own
          ? `The game's tooltip says ${own} for everyone.`
          : undefined;
    // Without a title of its own the table is about the open version.
    const title = table.title ?? (item.about.length > 1 ? item.about[at]!.name : "At higher skill");
    return { skill, title, table, note };
  });
  /** What the page about the rules explains. */
  const RULES: Record<string, string> = { [NEEDS]: "skills", Durability: "durability" };
  const explained = (facts: readonly Fact[]) =>
    facts.map((fact) => {
      const part = isDemo ? RULES[fact.label] : undefined;
      return part ? { ...fact, href: `${rulesPath}#${part}` } : fact;
    });
  /** What a low skill costs stands at what the item asks for. */
  const glance = $derived(
    explained(about.facts).map((fact): Fact => {
      const scale = scales.find(({ minimum }) => minimum > 1);
      if (fact.label !== NEEDS || !scale) return fact;
      const left = character.curves[scale.curve]?.tooLow;
      const what = { melee: "damage", bow: "damage", thrown: "damage", armor: "defense", magicArmor: "defense", enchantment: "effect", potion: "effect", spell: "effect", slate: "effect" }[scale.curve]; // prettier-ignore
      const cost = left == null ? "or you can't use it" : `or ${left === 0.5 ? "half" : `${Math.round(left * 100)}%`} ${what}`; // prettier-ignore
      return { ...fact, note: cost, isLack: lackOf(scale) !== null };
    }),
  );

  /** The numbers at the top are those that all versions share. Any other one stands in the row of its version. */
  const same = $derived.by(() => {
    if (item.about.length === 1) return undefined;
    const isShared = (label: string) => about.facts.some((fact) => fact.label === label);
    if (isShared("Damage")) return "All versions do the same base damage.";
    return isShared("Physical defense") ? "All versions have the same defense." : undefined;
  });

  /** Each recipe once. The strengths of a potion come from the same one. */
  const recipes = $derived([
    ...new Map(
      item.versions.flatMap(({ recipes: own }) => own.map((each) => [each.facts.name, each])),
    ).values(),
  ]);
  const lockOf = (name: string) =>
    isHouseKey(item.name) ? "your house" : name === "Door" ? "a door" : `the ${name}`;
  /** So many letters of a book stand open, because the first page often holds only the title. */
  const SAMPLE = 200;
  function opened(pages: readonly string[]) {
    let letters = 0;
    const last = pages.findIndex((text) => (letters += text.length) >= SAMPLE);
    return last < 0 ? pages.length : last + 1;
  }
  const uses = $derived(item.uses);
  const used = $derived(uses.ingredientOf.length + uses.opens.length + uses.quests.length > 0);
  /** What a player asks first of a recipe, a key or a quest item is what it is for. */
  const isForUse = $derived(/^(?:Recipe|Key|Quest item)$/.test(item.type));
  /** The one property that all recipes use it for, so that no row has to say it. */
  const properties = $derived([...new Set(uses.ingredientOf.flatMap(({ as }) => as ?? []))]);
</script>

<Head
  title={titled(called)}
  description={described(`${called} (${item.type}).${item.way ? ` ${item.way}` : ""}`)}
  path="/items/{item.address}"
/>

{#snippet teaches()}
  {#each item.versions as { teaches }, at (at)}
    {#if teaches}
      <Part title="Teaches {teaches.name}">
        <Recipe recipe={teaches} looks={data.looks} />
      </Part>
    {/if}
  {/each}
{/snippet}

{#snippet usedFor()}
  {#if used}
    <Part id="uses" title="Used for">
      <Rows>
        {#each uses.opens as { name, href, place, unconfirmed }, at (at)}
          <ListRow
            name="Opens {lockOf(name)}"
            {href}
            lines={[
              [{ text: place.name, href: `/places/${place.address}` }],
              ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
            ]}
          />
        {/each}
        <!-- "Quest item." stands below the name already. -->
        {#each uses.quests as { quest, href, look, text, named }, at (at)}
          {#if quest}<ListRow
              name={quest}
              {href}
              look={look ?? ""}
              lines={text === `${item.type}.` ? [] : [linked(text, named)]}
            />{/if}
        {/each}
        {#each uses.ingredientOf as { recipe, count, as }, at (at)}
          <ListRow
            name={recipe.name}
            href={recipe.address ? `/items/${recipe.address}` : undefined}
            look={(recipe.address && data.looks[recipe.address]) ?? ""}
            lines={[
              [
                {
                  text: `Uses ${count}${as && properties.length > 1 ? `, for ${count === 1 ? "its" : "their"} ${as} property` : ""}`,
                },
              ],
            ]}
          />
        {/each}
      </Rows>
      {#each uses.quests as { quest, text, named }, at (at)}{#if !quest}<p>
            <Pieces pieces={linked(text, named)} />
          </p>{/if}{/each}
    </Part>
  {/if}
{/snippet}

{#snippet what()}
  <a href={listUrl(kindOf(item.type))}>{item.type}</a>
  {#if about.isIllegal}<Tag text="Illegal, most merchants won't buy it" isCrime />{/if}
  {#if about.isQuestItem}<Tag text="Quest item" />{/if}
{/snippet}
{#snippet after()}
  {#if stats.length > 0}<YourCharacter {stats} {steps} />{/if}
{/snippet}

<Banner
  name={called}
  kind="thing"
  figure={data.render}
  isAcross={data.isAcross}
  icon={item.icon ? iconUrl(item.icon) : undefined}
  isLarge
  {glance}
  {what}
  {after}
>
  <div class="does">
    {#each about.lines as { when, text }, index (index)}
      <p>
        {#if when}<b>{when}:</b>{/if}
        <Pieces pieces={linked(text, data.called)} />
      </p>
    {/each}
    {#if properties.length > 0}
      <p>
        {properties.length === 1 ? "Property" : "Properties"}: <b>{and(properties)}</b>
      </p>
    {/if}
    {#each item.versions as { raises }, at (at)}
      {#if raises}<p>
          <Pieces
            pieces={[
              {
                text: `Raises ${raises.name} by ${raises.by} the first time you read it to the end.`,
              },
            ]}
          />
        </p>{/if}
    {/each}
    {#if about.description}<p class="description">{about.description}</p>{/if}
  </div>
</Banner>

<Ways
  name={called}
  {groups}
  {start}
  note={same}
  bind:now
  names={data.names}
  worldMap="/map?item={item.address}"
  isMapFirst={item.versions.some(({ book }) => book && book.pages.length > 0)}
  before={isForUse ? purpose : undefined}
  below={item.rivals ? compared : undefined}
>
  {#if about.notes.length > 0}
    <p class="note">
      {about.notes.join(" ")}
      {#if isDemo && /potion$/i.test(item.type)}<a href="{rulesPath}#potions">
          Potions and food
        </a>{/if}
    </p>
  {/if}
  {#if about.more.length > 0}
    <More title="{about.more.length} more numbers"><Facts facts={explained(about.more)} /></More>
  {/if}
  {#each recipes as { facts, learned } (facts.name)}
    <div class:other={!version.recipes.some((own) => own.facts.name === facts.name)}>
      <Part title="Recipe"><Recipe recipe={facts} looks={data.looks} {learned} /></Part>
    </div>
  {/each}
  {#each item.versions as { book }, at (at)}
    {#if book && (book.pages.length > 0 || book.pictureSha256)}
      {@const { pages } = book}
      {@const open = opened(pages)}
      <Part title="Text">
        <div class="book">
          {#if book.pictureSha256}
            <img
              src={bookPictureUrl(book.pictureSha256)}
              alt="A drawing in the book"
              loading="lazy"
            />
          {/if}
          {#each pages.slice(0, open) as text, at (at)}<p>{text}</p>{/each}
          {#if pages.length > open}
            <More title="{pages.length - open} more {pages.length - open === 1 ? 'page' : 'pages'}">
              {#each pages.slice(open) as text, at (at)}<p>{text}</p>{/each}
            </More>
          {/if}
        </div>
      </Part>
    {/if}
  {/each}
  {#if !isForUse}{@render usedFor()}{/if}
</Ways>

{#snippet purpose()}{@render teaches()}{@render usedFor()}{/snippet}
{#snippet compared()}
  {#if item.rivals}
    <Part id="compare" title={item.rivals.title}>
      <Compare rivals={item.rivals} address={item.address} />
    </Part>
  {/if}
{/snippet}

<style>
  .does {
    display: grid;
    gap: var(--space-1);
    margin-top: var(--space-3);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .does:empty {
    display: none;
  }
  .description {
    color: var(--ink-soft);
    font-style: italic;
  }
  .note {
    margin-top: var(--space-3);
    color: var(--ink-soft);
  }
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .other {
      display: none;
    }
  }
  .book p {
    margin-bottom: var(--space-3);
    white-space: pre-line;
  }
</style>
