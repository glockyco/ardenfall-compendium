/** The browser has no WebGL, so it can draw none of the maps. */
export class NoGraphics extends Error {
  constructor() {
    super("This browser has no WebGL");
  }
}
