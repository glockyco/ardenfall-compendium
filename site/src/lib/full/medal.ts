import type { Tone } from "#lib/map/pins.ts";

/** An achievement as a link: its icon, its name and what to do for it. */
export interface Medal {
  address: string;
  name: string;
  line: string;
  /** Where it is explained. */
  href: string;
  icon: string;
  /** The color of its ring. An ending has the one of its line and its pin. */
  tone?: Tone | "creature" | undefined;
}
