<script lang="ts">
  import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
  import type { PageData } from "../../routes/(full)/spells/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, described, titled } from "#lib/build.ts";
  import Banner from "./Banner.svelte";
  import CastClip from "./CastClip.svelte";
  import {
    costOfLack,
    lackOf,
    shareFor,
    statAt,
    statsOf,
    valueOf,
  } from "./character/learned.svelte.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { isPictured, said } from "./effects.ts";
  import { stepsOf } from "./character/steps.ts";
  import type { Fact } from "./facts.ts";
  import { textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import type { Strength } from "./spells.server.ts";
  import type { VersionGroup, VersionView } from "./versiongroups.ts";
  import { attackFact, columnsOf, hitsOf, scaleOf } from "./versions.ts";
  import Ways from "./Ways.svelte";

  const { data }: { data: PageData } = $props();
  const all = $derived(data.parts.flatMap(({ sure, unsure }) => [...sure, ...unsure]));
  const start = $derived((data.parts.find(({ sure }) => sure.length > 0)?.sure[0] ?? all[0]!).id);
  let now = $state("");
  const open = $derived(all.find(({ id }) => id === now) ?? all[0]!);

  /** For the reader's character, so that they all change together. */
  const measures = $derived(columnsOf(all, (scale) => shareFor(scale)));
  const hasCooldown = $derived(new Set(all.map(({ cooldown }) => cooldown)).size > 1);
  const hasSkill = $derived(all.some((each) => each.skill));
  function viewOf(strength: Strength): VersionView {
    const { id, name, short, href, mana, cooldown, skill, attacks, way, sources } = strength;
    const scale = scaleOf(strength);
    return {
      id,
      name,
      // The heading of its group says the kind already.
      short: short === name ? name.replace(/^(?:Slate|Scroll|Stave) of /, "") : short,
      page: href,
      // What it does in words, when the versions differ in more than numbers.
      texts: [
        ...(measures
          ? []
          : attacks.flatMap(({ attack, own }) => {
              const text = said(own.map((each) => textAt(each, (one) => shareFor(one))).join(" "));
              return text ? [{ when: attack || null, text }] : [];
            })),
        ...(mana.needs ? [{ when: null, text: `${mana.needs}.` }] : []),
      ],
      numbers: [
        ...(measures?.[all.indexOf(strength)] ?? []).map(({ label, value }) => ({
          label: label.replace(/^\S+ damage over time$/, "Over time"),
          value,
        })),
        { label: "Mana", value: `${mana.spent}` },
        ...(hasCooldown ? [{ label: "Cooldown", value: cooldown ?? "None" }] : []),
        ...(hasSkill
          ? [
              {
                label: "Needs",
                value: skill ?? "No skill",
                isLack: Boolean(scale && lackOf(scale)),
              },
            ]
          : []),
      ],
      way,
      sources,
    };
  }
  const groupsOf = (which: "sure" | "unsure"): VersionGroup[] =>
    data.parts.flatMap(({ id, title, [which]: list }) =>
      list.length === 0
        ? []
        : [
            {
              id: which === "sure" ? id : `${id}-unconfirmed`,
              title: which === "sure" ? title : `${title}, unconfirmed`,
              ...(id === "scrolls" ? { note: "Needs no skill, but can only be used once" } : {}),
              list: list.map(viewOf),
            },
          ],
    );
  const groups = $derived([...groupsOf("sure"), ...groupsOf("unsure")]);

  /** Nothing to choose between, so its numbers and what casts it stand at the top. */
  const only = $derived(all.length === 1 ? all[0]! : undefined);
  const glance = $derived.by((): Fact[] => {
    if (!only) return [];
    const { name, href, button, mana, cooldown, skill, attacks } = only;
    const scale = scaleOf(only);
    const isLack = Boolean(scale && lackOf(scale));
    return [
      { label: "Cast with", value: [{ text: name, href }], note: button ?? undefined },
      ...(data.isTold
        ? []
        : measures
          ? hitsOf(measures[0]!.filter(isPictured), attacks[0]!.effects)
          : attacks.flatMap((attack) => {
              const fact = attackFact(only, attack, shareFor);
              return fact ? [{ label: attack.attack, ...fact }] : [];
            })),
      { label: "Mana", value: `${mana.spent}`, note: mana.needs },
      ...(cooldown ? [{ label: "Cooldown", value: cooldown }] : []),
      skill
        ? {
            label: "Needs",
            value: `${data.skill} ${skill}`,
            note: scale ? costOfLack(scale) : undefined,
            isLack,
          }
        : { label: "Needs", value: "No skill", isNone: true },
    ];
  });

  const scales = $derived(all.flatMap((each) => scaleOf(each) ?? []));
  const stats = $derived(statsOf(scales));
  /** How the numbers of the open version go on with the skill. */
  const steps = $derived.by(() => {
    const scale = scaleOf(open);
    if (!scale?.skill) return undefined;
    const by = stepsOf(
      [scale],
      [statAt(scale.skill).start, valueOf(scale.skill)],
      character.most.skill,
    );
    const rows = by.map((step) => columnsOf([open], (one) => shareFor(one, step))?.[0]);
    const [first] = rows;
    if (!first || first.length === 0) return undefined;
    return {
      skill: scale.skill,
      title: open.name,
      table: {
        title: null,
        columns: first.map(({ label }) => label.replace(/^\S+ damage over time$/, "Over time")),
        rows: rows.map((row, at) => ({ skill: by[at]!, cells: row!.map(({ value }) => value) })),
      },
    };
  });
</script>

<Head
  title={titled(data.name)}
  description={described(
    `${data.name} (${data.skill ?? "Spell"}). ${textOf(data.openings[0]!.pieces)}`,
  )}
  path="/spells/{data.address}"
/>

{#snippet what()}
  {#if data.skill}<a href={data.school}>{data.skill}</a>{/if}
{/snippet}
{#snippet clip()}{#if data.clip}<CastClip clip={data.clip} name={data.name} />{/if}{/snippet}
{#snippet after()}
  {#if stats.length > 0}<YourCharacter {stats} {steps} />{/if}
{/snippet}
{#snippet others()}
  <Part id="others" title="Other {data.skill ?? 'spells'}">
    <Rows>
      {#each data.others as { name, href, icon } (href)}
        <ListRow {name} {href} look={icon ?? ""} />
      {/each}
    </Rows>
  </Part>
{/snippet}

<Banner
  name={data.name}
  figure={data.picture ? undefined : data.creature?.figure}
  kind="creature"
  icon={data.icon}
  isRing
  scene={data.picture}
  isTall
  alt="Casting {data.name}"
  over={clip}
  {glance}
  {what}
  {after}
>
  <Opening unconfirmed={data.unconfirmed}>
    {#each data.openings as { button, pieces } (button)}
      <p>
        {#if button}<b>{button}:</b>{/if}
        <Pieces {pieces} />
      </p>
    {/each}
    {#if data.reach}<p><Pieces pieces={data.reach} /></p>{/if}
  </Opening>
</Banner>

<Ways
  name={data.name}
  {groups}
  {start}
  bind:now
  names={data.names}
  worldMap="/map?item={open.item}"
  title={only ? `Where to get the ${only.name}` : undefined}
  below={data.others.length > 0 ? others : undefined}
>
  {#if data.strength}
    <p class="note">
      <Pieces pieces={[{ text: data.strength }]} />
      <a href="/character">Attributes and skills</a>
    </p>
  {/if}
</Ways>

<style>
  .note {
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
