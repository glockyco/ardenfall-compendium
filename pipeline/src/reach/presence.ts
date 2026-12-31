import type { Check, Switch } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Checks, every, not, OPEN, type Outlook } from "./checks.ts";
import { type SceneKind, switchKey } from "./keys.ts";
import { type NeedReader, NEVER_CREATED, SCENE } from "./needs.ts";
import { all, cut, fact, type Need, NOTHING, unread } from "./solver.ts";

export interface Presence {
  readonly need: Need;
  /** What brings it in after the start. Null when it is there from the start. */
  readonly broughtBy: readonly Check[] | null;
  /** Whether it is there for good, whatever happens in the game. */
  readonly isLasting: boolean;
  /** Whether it is off and nothing in the game switches it on. */
  readonly isNever: boolean;
}

/** What an object of a scene can stand for. */
interface Switched {
  readonly id: string;
  readonly presentAtStart: boolean;
}

const THERE: Presence = { need: NOTHING, broughtBy: null, isLasting: true, isNever: false };
const HIDDEN = "It is switched off, and nothing in the game switches it on.";
/** The Demo's pages claim only what is proven, and that nothing switches it on isn't. */
const HIDDEN_IN_DEMO =
  "It isn't there at the start of the game, and we don't know when it appears.";

/** Whether the objects of the scenes are there. */
export class Presences {
  /** What nothing switches on. */
  readonly #hidden: Need;
  readonly #isProvenOnly: boolean;
  readonly #naming = new Map<string, { readonly by: Switch; readonly turnsOn: boolean }[]>();
  constructor(
    { snapshot, rules }: LoadedSnapshot,
    private readonly checks: Checks,
    private readonly needs: NeedReader,
  ) {
    this.#isProvenOnly = rules.onlyProven;
    this.#hidden = rules.onlyProven ? unread(HIDDEN_IN_DEMO) : cut(HIDDEN, null);
    for (const by of snapshot.switches) {
      const name = (key: string, turnsOn: boolean): void => {
        this.#naming.set(key, [...(this.#naming.get(key) ?? []), { by, turnsOn }]);
      };
      for (const { kind, id } of by.turnsOn) name(`${kind} ${id}`, true);
      for (const { kind, id } of by.turnsOff) name(`${kind} ${id}`, false);
      for (const id of by.speakersOn) name(`speaker ${id}`, true);
      for (const id of by.speakersOff) name(`speaker ${id}`, false);
    }
  }

  /** An object that holds a conversation is a speaker, which has no rows of its own. */
  of(kind: SceneKind, row: Switched): Presence {
    return this.#of(kind, row, new Set());
  }

  #of(kind: SceneKind, { id, presentAtStart }: Switched, outer: ReadonlySet<string>): Presence {
    // An encounter never brings itself, although the export of 0.8.3.22 lists two of them among what they bring.
    const isBroughtBy = ({ by }: { by: Switch }) =>
      !outer.has(by.id) && !(kind === "encounter" && by.id === id);
    const naming = (this.#naming.get(`${kind} ${id}`) ?? []).filter(isBroughtBy);
    /** `when` is the check that has to hold for the object to be there. */
    const deciding: { outlook: Outlook; need: Need; when: Check | null }[] = [];
    let disabled: string | undefined;
    for (const { by, turnsOn } of naming) {
      // `QuestSceneObjectSwapper.OnEnable` leaves everything as it is when its quest doesn't exist.
      const [quest] = by.when === null ? [] : this.checks.disabledQuests(by.when);
      if (quest !== undefined) {
        disabled ??= quest;
        continue;
      }
      const own = this.#of("switch", by, new Set([...outer, by.id]));
      if (own.isNever) continue;
      const { when } = by;
      const state =
        when === null
          ? // It is off until its random encounter comes up or a step sets it.
            { ...OPEN, atStart: false }
          : this.checks.of(when);
      const flipped = when === null ? null : { ...when, negated: !when.negated };
      const outlook = turnsOn ? state : not(state);
      const set =
        when !== null ? this.needs.of(turnsOn ? when : flipped, SCENE) : fact(switchKey(by.id));
      const never = cut("Its switch never turns on.", by.id);
      deciding.push({
        outlook,
        need: outlook.canHold === "no" ? never : all(own.need, set),
        when: turnsOn ? when : flipped,
      });
    }
    if (deciding.length === 0) {
      if (presentAtStart) return THERE;
      const need = disabled === undefined ? this.#hidden : cut(NEVER_CREATED, disabled);
      return { need, broughtBy: [], isLasting: false, isNever: !this.#isProvenOnly };
    }
    const { atStart, canFail } = every(deciding.map(({ outlook }) => outlook));
    const isLasting = canFail === "no";
    if (atStart === true) return { ...THERE, isLasting };
    return {
      need: all(...deciding.map(({ need }) => need)),
      broughtBy: deciding.flatMap(({ when }) => when ?? []),
      isLasting,
      isNever: false,
    };
  }
}
