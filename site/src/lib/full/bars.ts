import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";

export interface Bar {
  name: string;
  href?: string | undefined;
  look?: Look | undefined;
  /** One line below the name. */
  line?: readonly Piece[] | undefined;
  /** How far the bar reaches, from 0 to 1. */
  share: number;
  /** How much more of it is there without counting, such as what armor takes off a hit. */
  rest?: number;
  value: string;
  unit?: string | undefined;
  /** A bar with something else than what the others compare, such as the value of the thing itself. */
  isPlain?: boolean;
}
