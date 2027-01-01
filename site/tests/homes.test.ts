// A door says whose home it leads to. A wrong name sends a player who looks for someone into another house.
import { expect, test } from "bun:test";
import { homeAt } from "../src/lib/full/homes.ts";

type Map = "world" | "interior";
const home = (name: string, x: number, map: Map = "world") => ({
  name,
  map,
  ground: { x, z: 0, radius: 5, corners: [] },
});
const at = (x: number, map: Map = "world") => ({ map, x, z: 0 });

test("a door belongs to whoever lives behind it on the same map", () => {
  const homes = [
    home("Snorf", 0),
    home("Blatt", 20),
    home("Wimbler", 20),
    home("Ozzle", 0, "interior"),
  ];
  expect(homeAt(homes, at(1))).toBe("Snorf's home");
  expect(homeAt(homes, at(21))).toBe("Home of Blatt and Wimbler");
  expect(homeAt(homes, at(1, "interior"))).toBe("Ozzle's home");
  expect(homeAt(homes, at(40))).toBeNull();
});

test("a house where many sleep is the home of none of them", () => {
  const homes = ["Snorf", "Blatt", "Wimbler"].map((name) => home(name, 0));
  expect(homeAt(homes, at(0))).toBeNull();
});
