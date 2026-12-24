export type Tone = "step" | "blossom" | "flower" | "vine" | "door";

export type Side = "left" | "right" | "above" | "below";

export interface Pin {
  id: string;
  /** The number or letter in the pin, the same as beside the step it leads to. */
  label: string;
  name: string;
  x: number;
  y: number;
  tone: Tone;
  /** The side of the pin that has room for its name while the map shows the whole quest. */
  side: Side;
  /** How much closer than the whole quest the map moves while the reader is there. */
  close?: number;
  /** The id of the section that explains this place. */
  section: string;
}

export interface Place {
  name: string;
  x: number;
  y: number;
}

/** A way that is hard to find, drawn on the map from positions that we walked. */
export interface Line {
  id: string;
  tone: Tone;
  points: [x: number, y: number][];
}
