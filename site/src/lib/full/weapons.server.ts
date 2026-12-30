import { isDemo } from "#lib/build.ts";
import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import { type WeaponKind, weaponKinds, type WeaponNumbers, weaponTexts } from "../guide/weapons.ts";
import { itemAt, items } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { ruleUrl } from "./statlinks.ts";

const kinds = new Map(
  weaponKinds.flatMap((kind) => kind.weapons.map((address) => [address, kind] as const)),
);
if (isDemo) {
  const armed = [...items.values()].filter(({ versions }) => versions.some(({ facts }) => facts.damage !== null && !facts.addsToBow)); // prettier-ignore
  const lost = armed.filter(({ address }) => !kinds.has(address)).map(({ name }) => name);
  if (lost.length > 0) throw new Error(`guide/weapons.ts has no kind for ${lost.join(", ")}`);
}
const kindOf = (address: string): WeaponKind | undefined =>
  isDemo ? kinds.get(address) : undefined;

/** What lists and pages call the speed of a weapon. The game's own number only compares weapons of one kind. */
export const speedLabel = isDemo ? "Attacks per second" : "Attack speed";
const GIVEN = "Attack speed";
/** The numbers of a weapon with the speed that says how fast it is. */
export function detailsOf(address: string, { details }: Pick<Facts, "details">): Facts["details"] {
  const kind = kindOf(address);
  if (!kind) return details;
  const rest = details.filter(({ label }) => label !== GIVEN);
  return kind.melee === null
    ? rest
    : [...rest, { label: speedLabel, value: `${kind.melee.attacks}`, note: null, remark: null }];
}

/** What sets the kind of a weapon apart, for its page. */
export function fightingWith(address: string): Piece[] | null {
  const kind = kindOf(address);
  const href = kind && ruleUrl(kind.part);
  return kind && href ? [{ text: kind.name, href }, { text: `: ${kind.brief}` }] : null;
}

const detail = (address: string, label: string): string => {
  const found = itemAt(address).versions[0]!.facts.details.find((each) => each.label === label);
  if (!found) throw new Error(`the documents say no "${label}" of ${address}`);
  return found.value;
};
/** The factor of a heavy attack, the same for all weapons of a kind. */
function heavyOf({ name, weapons }: WeaponKind): string {
  const factors = new Set(
    weapons.map((address) => {
      const { damage, heavyAttackDamage: heavy } = itemAt(address).versions[0]!.facts;
      return heavy === null || damage === null ? "" : `${Math.round((heavy / damage) * 10) / 10}x`;
    }),
  );
  if (factors.size !== 1) throw new Error(`the heavy attacks of the kind ${name} differ`);
  return [...factors][0]!;
}
const stealthOf = () => {
  const melee = weaponKinds.filter((kind) => kind.melee).flatMap(({ weapons }) => weapons);
  const factors = new Set(melee.map((address) => detail(address, "Stealth attack")));
  const [factor, ...others] = factors;
  if (!factor || others.length > 0) throw new Error("the page has one factor for all attacks from hiding, and they differ"); // prettier-ignore
  return factor.replace(/x .*/, "");
};

export function weaponNotes() {
  const numbers: WeaponNumbers = {
    daggerBleeds: detail("rusted-dagger", "Bleed chance"),
    katanaBleeds: detail("rusted-katana", "Bleed chance"),
    greataxeStuns: detail("rusted-greataxe", "Stun chance"),
    stealth: stealthOf(),
  };
  return weaponTexts(numbers);
}
/** The kinds for the hand side by side. */
export const weaponTable = () => ({
  title: "Weapon",
  columns: [
    { label: "Attacks per second" },
    { label: "Heavy attack damage" },
    { label: "Stamina per attack" },
    { label: "Speed while charging" },
  ],
  groups: [
    {
      id: "weapon-kinds",
      rows: weaponKinds.flatMap((kind) => {
        const { part, name, melee } = kind;
        if (melee === null) return [];
        const { attacks, stamina, chargeSpeed } = melee;
        const cells = [
          `${attacks}`,
          heavyOf(kind),
          { text: `${stamina.attack}`, note: `heavy ${stamina.heavy}` },
          `${chargeSpeed}%`,
        ];
        return { id: `kind-${part}`, name, href: `#${part}`, cells };
      }),
    },
  ],
});
