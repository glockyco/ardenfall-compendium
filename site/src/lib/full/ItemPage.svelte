<script lang="ts">
  import type { PageData } from "../../routes/(full)/items/[address]/$types.js";
  import { FULL, type Scale, skillForFull } from "../../../../pipeline/src/rules/scaling.ts";
  import Head from "#lib/components/Head.svelte";
  import ItemSteps from "./ItemSteps.svelte";
  import { character, game, titled } from "#lib/build.ts";
  import {
    costOfLack,
    lackOf,
    ownSkill,
    shareFor,
    statAt,
    statsOf,
    valueOf,
  } from "./character/learned.svelte.ts";
  import { pocketStats } from "./character/pockets.ts";
  import { paidFor, tradeStats } from "./character/selling.ts";
  import { fullStep, reached, stepsOf } from "./character/steps.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import Banner from "./Banner.svelte";
  import Casters from "./Casters.svelte";
  import Compare from "./Compare.svelte";
  import { aboutOf, type Fact, NEEDS, scalesOf, skillTable } from "./facts.ts";
  import { enchantmentId, enchantmentsPath, enchantmentUrl } from "./enchantments.ts";
  import Facts from "./Facts.svelte";
  import type { LoreLink } from "./lore.ts";
  import { kindOf, listUrl } from "./kinds.ts";
  import { linked } from "./links.ts";
  import { ruleUrl } from "./statlinks.ts";
  import LoreNote from "./LoreNote.svelte";
  import ListRow from "./ListRow.svelte";
  import { slug } from "./marks.ts";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import { bookPictureUrl, iconUrl } from "./pictures.ts";
  import Pieces from "./Pieces.svelte";
  import Recipe from "./Recipe.svelte";
  import { paragraphsOf } from "./reading.ts";
  import Rows from "./Rows.svelte";
  import { damageOf, inInventory } from "./shots.ts";
  import SourceList from "./SourceList.svelte";
  import Tag from "./Tag.svelte";
  import type { VersionGroup } from "./versiongroups.ts";
  import Unobtainable from "./Unobtainable.svelte";
  import Ways from "./Ways.svelte";
  import { and, lower } from "./words.ts";

  const { data }: { data: PageData } = $props();
  const item = $derived(data.item);
  /** What the item is, with the numbers of the reader's character. */
  const about = $derived(aboutOf(item.type, item.about, shareFor, paidFor));
  const scales = $derived(scalesOf(item.about));
  /** Whether a thief gets it from someone, which depends on the character too. */
  const isSold = $derived(
    item.versions.some(({ sources: { rows, rest } }) =>
      [...rows, ...rest.flatMap((group) => group.rows)].some(({ asks }) => asks),
    ),
  );
  const isPocketed = $derived(
    item.versions.some(({ sources: { rows, rest } }) =>
      [...rows, ...rest.flatMap((group) => group.rows)].some(({ pocket }) => pocket),
    ),
  );
  const stats = $derived([
    ...new Set([
      ...statsOf(scales),
      ...(isSold || item.about.some(({ offer }) => offer) ? tradeStats : []),
      ...(isPocketed ? pocketStats : []),
    ]),
  ]);
  const called = $derived(item.addition ? `${item.name} (${item.addition})` : item.name);
  const ids = $derived(item.about.map(({ id }) => id));
  const start = $derived(ids[data.first]!);
  let now = $state("");
  const at = $derived(ids.includes(now) ? ids.indexOf(now) : data.first);
  const version = $derived(item.versions[at]!);

  /** What a missing skill does to a number of a version, which stands at what the version needs and at its number. */
  function lackIn(index: number, label: string): { isLack?: boolean; note?: string } {
    const { facts } = item.about[index]!;
    const scale = scalesOf([item.about[index]!]).find((one) => one.minimum > 1 && lackOf(one));
    if (!scale) return {};
    if (label === NEEDS || label === facts.skill?.name)
      return { isLack: true, note: ownSkill(scale) };
    const now = about.versions[index]?.numbers.find((one) => one.label === label)?.value;
    const then = skilled.versions[index]?.numbers.find((one) => one.label === label)?.value;
    const isWeak = scale.curve === "enchantment" || lackingIn([item.about[index]!]).length > 0;
    const later =
      laterOf(label, scale, index) ??
      (isWeak && then !== undefined && then !== now ? `${then} with skill ${scale.minimum}` : null);
    return later ? { note: later } : {};
  }
  const groups = $derived<VersionGroup[]>([
    {
      id: "all",
      notes: about.notes.map(({ label, text }) => ({ when: label, text })),
      list: item.versions.map(({ name, sources }, index) => {
        const row = about.versions[index];
        return {
          id: ids[index]!,
          name,
          short: row?.short ?? name,
          texts: [
            ...(row?.texts ?? []).map(({ label, text }) => ({ when: label, text })),
            ...laterIn(index),
          ],
          numbers: (row?.numbers ?? []).map((one) => ({ ...one, ...lackIn(index, one.label) })),
          way: item.ways[index]!,
          sources,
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
  /** A reader compares the numbers with those of the game and takes ours for wrong when nothing explains them. */
  const inventory = $derived(
    inInventory(
      item.about.map(({ facts }) => facts),
      (stat) => statAt(stat).name,
    ),
  );
  const steps = $derived.by(() => {
    if (skill === undefined) return undefined;
    const others = [statAt(skill).start, valueOf(skill), ...fullStep(full, character.most.skill)];
    const table = skillTable(item.about, at, stepsOf(scales, others, character.most.skill), shareFor); // prettier-ignore
    if (!table) return undefined;
    const note =
      full !== null
        ? `The game's tooltip shows the numbers for ${statAt(skill).name} ${full}${full > character.most.skill ? ", which is out of reach here" : ""}.`
        : undefined;
    // Without a title of its own the table is about the open version.
    const title = table.title ?? (item.about.length > 1 ? item.about[at]!.name : "At higher skill");
    return { skill, title, table, note };
  });
  /** What the page about the rules explains. */
  const RULES: Record<string, string> = { [NEEDS]: "skills", Durability: "durability" };
  const explained = (facts: readonly Fact[]) =>
    facts.map((fact) => {
      const href = fact.label in RULES ? ruleUrl(RULES[fact.label]!) : undefined;
      return href ? { ...fact, href } : fact;
    });
  /** What the first number becomes with the skill, such as `33 with skill 10`, or a reader takes a weak one for good. */
  function laterOf(label: string, scale: Scale, index = at): string | null {
    const { facts } = item.about[index]!;
    const number = label === "Damage" ? damageOf(facts) : label === "Physical armor" ? facts.physicalArmor : null; // prettier-ignore
    // Each version has a scale of its own, and only the numbers in it say whether it is the same one.
    const isSame = facts.scale?.skill === scale.skill && facts.scale.minimum === scale.minimum;
    return number === null || !isSame
      ? null
      : `${reached(number, scale, (one) => shareFor(one, scale.minimum))} with skill ${scale.minimum}`;
  }
  /** What a low skill costs stands at what the item asks for. */
  const glance = $derived(
    explained(about.facts).map((fact): Fact => {
      const scale = scales.find(({ minimum }) => minimum > 1);
      if (!scale || lackOf(scale) === null) return fact;
      if (fact.label === NEEDS) return { ...fact, note: costOfLack(scale), isLack: true };
      const later = laterOf(fact.label, scale);
      const note = typeof fact.note === "string" ? [{ text: fact.note }] : fact.note;
      return later ? { ...fact, note: [{ text: `${later}${note ? ", " : ""}` }, ...(note ?? [])] } : fact; // prettier-ignore
    }),
  );

  /** What the enchantments do for who has the skill that the item asks for, because a lack of it weakens them. */
  const skilled = $derived(
    aboutOf(
      item.type,
      item.about,
      (scale) => shareFor(scale, lackOf(scale) ? scale.minimum : undefined),
      paidFor,
    ),
  );
  const lackingIn = (some: typeof item.about) => scalesOf(some).filter((scale) => scale.curve === "enchantment" && lackOf(scale)); // prettier-ignore
  const whomFor = ({ skill, minimum }: Scale) => `With ${statAt(skill!).name} ${minimum}`;
  /** The same for what only one version does, below its own words. */
  function laterIn(index: number) {
    const [scale] = lackingIn([item.about[index]!]);
    if (!scale) return [];
    const then = skilled.versions[index]?.texts ?? [];
    return (about.versions[index]?.texts ?? []).flatMap(({ text }, line) => {
      const other = then[line];
      return !other || JSON.stringify(other.text) === JSON.stringify(text)
        ? []
        : [{ when: whomFor(scale), text: other.text }];
    });
  }
  const later = $derived.by(() => {
    const lacking = lackingIn(item.about);
    const [first] = lacking;
    if (!first?.skill) return null;
    const then = skilled.lines;
    const lines = then.filter(({ text }, at) => text !== about.lines[at]?.text);
    if (lines.length === 0) return null;
    const isOne = lacking.every(({ minimum }) => minimum === first.minimum);
    return {
      whom: isOne ? whomFor(first) : "With the skill that each version needs",
      lines,
      isSaid: lines.length === 1 && about.lines.length === 1,
    };
  });
  /** `With Heavy Weapon 20, you take 5 Health from the enemy.` When it happens stands above it already, if that is one line. */
  const laterText = $derived.by(() => {
    if (!later) return "";
    const { whom, lines, isSaid } = later;
    const told = lines.map(({ when, text }) => (when && !isSaid ? `${when}: ${text}` : text));
    const goesOn = /^You /.test(told[0]!) || (!isSaid && lines[0]!.when);
    const first = goesOn ? `, ${lower(told[0]!)}` : `: ${told[0]}`;
    return [`${whom}${first}`, ...told.slice(1)].join(" ");
  });
  /** The enchantments of all versions. A page with many of them names none. */
  const enchantments = $derived([
    ...new Map(
      item.about.flatMap(({ facts }) =>
        facts.effects.flatMap(
          ({ from, when }) =>
          from === null ? [] : [[`${from} ${when}`, { name: from, ...(data.enchantments.includes(enchantmentId(from, when)) ? { href: enchantmentUrl(from, when) } : {}) }] as const], // prettier-ignore
        ),
      ),
    ).values(),
  ]);
  /** Each recipe once. The strengths of a potion come from the same one. */
  const recipes = $derived([
    ...new Map(
      item.versions.flatMap(({ recipes: own }) => own.map((each) => [each.facts.name, each])),
    ).values(),
  ]);
  /** So many enchantments stand by their names. */
  const FEW_ENCHANTMENTS = 4;
  /** So many letters of a book stand open, because the first page often holds only the title. */
  const SAMPLE = 200;
  function opened(pages: readonly string[]) {
    let letters = 0;
    const last = pages.findIndex((text) => (letters += text.length) >= SAMPLE);
    return last < 0 ? pages.length : last + 1;
  }
  const uses = $derived(item.uses);
  /** Whoever opens the page of a book wants to read it. */
  const isRead = $derived(
    item.versions.some(({ book }) => book && (book.pages.length > 0 || book.pictureSha256)),
  );
  /** Whether its name says what it is, such as `Leather Backpack` or `Boots (clothing)`. */
  const isNamed = $derived(/ \([^)]+\)$/.test(called) || called.toLowerCase().includes(item.type.toLowerCase())); // prettier-ignore
  const NONE = { notes: [], insides: [] };
  /** The one property that all recipes use it for, so that no row has to say it. */
  const properties = $derived([...new Set(item.ingredientOf.flatMap(({ as }) => as ?? []))]);
</script>

<Head
  title={titled(called)}
  description="{called}{isNamed ? '' : ` (${item.type})`} in {game}. {item.way ??
    (isRead ? 'You can read all of its text here.' : item.worth)}"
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
  {#if uses.rows.length + uses.texts.length > 0}
    <Part id="uses" title="Used for">
      <SourceList sources={{ ...NONE, rows: uses.rows, rest: uses.rest }} />
      {#each uses.texts as pieces, at (at)}
        <p><Pieces {pieces} /></p>
      {/each}
    </Part>
  {/if}
{/snippet}

{#snippet brewed()}
  {#if item.ingredientOf.length > 0}
    <Part id="recipes" title="Recipes that use it">
      <Rows>
        {#each item.ingredientOf as { recipe, count, as }, at (at)}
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
    </Part>
  {/if}
{/snippet}

{#snippet what()}
  <a href={listUrl(kindOf(item.type))}>{item.type}</a>
  {#if about.isIllegal}<Tag text="Illegal, most merchants won't buy it" isCrime />{/if}
  {#if about.isQuestItem}<Tag text="Quest item" />{/if}
{/snippet}
{#snippet after()}
  {#if inventory}<p class="inventory">{inventory}</p>{/if}
  {#if about.more.length > 0}
    <More title="More stats"><Facts facts={explained(about.more)} /></More>
  {/if}
  {#if stats.length > 0}<YourCharacter {stats} {steps} />{/if}
{/snippet}

<Banner
  name={called}
  kind="thing"
  figure={data.render}
  icon={item.icon ? iconUrl(item.icon) : undefined}
  isLarge
  {glance}
  {what}
  {after}
>
  <div class="does">
    {#if item.unobtainable}<Unobtainable text={item.unobtainable} />{/if}
    {#each about.lines as { when, text }, index (index)}
      <p>
        {#if when}<b>{when}:</b>{/if}
        <Pieces pieces={linked(text, data.called)} />
      </p>
    {/each}
    {#if later}
      <p class="later"><Pieces pieces={[{ text: laterText }]} /></p>
    {/if}
    {#if enchantments.length > 0}
      <p class="later">
        {#if enchantments.length <= FEW_ENCHANTMENTS}
          {enchantments.length === 1 ? "Enchantment" : "Enchantments"}:
          <Pieces
            pieces={enchantments.flatMap((one, at) => [
              ...(at > 0 ? [{ text: ", " }] : []),
              { text: one.name, ...("href" in one ? { href: one.href } : {}) },
            ])}
          />
        {:else}
          <a href={enchantmentsPath}>All enchantments</a>
        {/if}
      </p>
    {/if}
    {#if item.fighting}
      <p><Pieces pieces={item.fighting} /></p>
    {/if}
    {#if item.reach}
      <p><Pieces pieces={item.reach} /></p>
    {/if}
    {#if uses.note}<p>{uses.note}</p>{/if}
    {#if properties.length > 0}
      <p>{properties.length === 1 ? "Property" : "Properties"}: <b>{and(properties)}</b></p>
    {/if}
    {#each item.versions as { raises }, at (at)}
      {#if raises}
        <p>
          <Pieces
            pieces={[
              {
                text: `Raises ${raises.name} by ${raises.by} the first time you read it to the end.`,
              },
            ]}
          />
        </p>
      {/if}
    {/each}
    {#if about.description}<p class="description">{about.description}</p>{/if}
  </div>
</Banner>

<Ways
  name={called}
  {groups}
  {start}
  bind:now
  title={item.steps.length > 0 ? "Sources" : undefined}
  names={data.names}
  worldMap="/map?item={item.address}"
  before={uses.isFirst || isRead || item.steps.length > 0 ? purpose : undefined}
  uses={uses.rows}
  leftOut={item.leftOut}
  below={item.rivals || item.casters.length > 0 ? compared : undefined}
>
  {#each recipes as { facts, learned } (facts.name)}
    <div class:other={!version.recipes.some((own) => own.facts.name === facts.name)}>
      <Part title="Recipe"><Recipe recipe={facts} looks={data.looks} {learned} /></Part>
    </div>
  {/each}
  {#if !uses.isFirst}{@render usedFor()}{/if}
  {@render brewed()}
</Ways>

{#snippet read(pages: readonly string[], first: number, lore: Record<string, LoreLink>)}
  {#each pages as page, at (at)}
    {#each paragraphsOf(page) as text, line (line)}
      {@const link = lore[`${first + at}-${line}`]}
      <p>{text}</p>
      {#if link}<LoreNote {...link} />{/if}
    {/each}
  {/each}
{/snippet}
{#snippet texts()}
  {#each item.versions as { book }, at (at)}
    {#if book && (book.pages.length > 0 || book.pictureSha256)}
      {@const { pages } = book}
      {@const open = opened(pages)}
      <Part title="Text">
        <blockquote class="book">
          {#if book.pictureSha256}
            <img
              src={bookPictureUrl(book.pictureSha256)}
              alt="A drawing in the book"
              loading="lazy"
            />
          {/if}
          {@render read(pages.slice(0, open), 0, data.lore[at]!)}
          {#if pages.length > open}
            <More title="{pages.length - open} more {pages.length - open === 1 ? 'page' : 'pages'}">
              {@render read(pages.slice(open), open, data.lore[at]!)}
            </More>
          {/if}
        </blockquote>
      </Part>
    {/if}
  {/each}
  {#if item.related.length > 0}
    <Part title="Related books">
      <Rows>
        {#each item.related as { name, href, look } (href)}<ListRow {name} {href} {look} />{/each}
      </Rows>
    </Part>
  {/if}
{/snippet}
{#snippet purpose()}
  {#if item.steps.length > 0}<ItemSteps steps={item.steps} item={item.name} />{/if}
  {@render texts()}
  {#if uses.isFirst}
    {@render teaches()}
    {@render usedFor()}
  {/if}
{/snippet}
{#snippet compared()}
  {#each item.casters as { spell, list } (spell)}
    <Part id="with-{slug(spell)}" title="{spell} compared">
      <Casters {list} />
    </Part>
  {/each}
  {#if item.rivals}
    <Part id="compare" title={item.rivals.title}>
      <Compare rivals={item.rivals} address={item.address} />
    </Part>
  {/if}
{/snippet}

<style>
  .does {
    --reading: var(--reading-lead);
    display: grid;
    gap: var(--space-1);
    margin-top: var(--space-3);
    font: var(--font-lead);
  }
  .does:empty {
    display: none;
  }
  .later {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .inventory {
    margin-top: var(--space-3);
    max-width: var(--reading);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .description {
    font-style: italic;
  }
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .other {
      display: none;
    }
  }
  .book {
    max-width: 46rem;
  }
  .book p {
    margin-bottom: var(--space-2);
    white-space: pre-line;
  }
</style>
