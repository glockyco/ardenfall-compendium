export type Tone = "step" | "blossom" | "flower" | "vine" | "door";

export interface Pin {
  id: string;
  /** The number or letter in the pin, the same as beside the step it leads to. */
  label: string;
  name: string;
  x: number;
  y: number;
  tone: Tone;
  /** The side of the pin that has room for its name on a wide map. */
  side: "left" | "right" | "above" | "below";
  /** The id of the section that explains this place. */
  section: string;
}

export interface Place {
  name: string;
  x: number;
  y: number;
}
