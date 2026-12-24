"use client";

import WorldCanvas from "./WorldCanvas";
import type { Scene } from "./world/World";

/* The invitation: a message hops in from off the page and lands on your phone. */
const SCENES: Scene[] = [
  {
    tone: "pink",
    route: ["edge", "a", "b", "c", "you"],
    message: "Hey, hop in!",
    note: ["Sealed on their phone,", "opened on yours."],
    phones: ({ H, floor, unit, wide, left, span, lift }) => {
      const at = (x: number, tall: number, w: number) => ({ x: left + span * x, top: floor - H * tall * lift, w: unit * w });
      return wide
        ? { a: at(0.16, 0.12, 0.08), b: at(0.34, 0.2, 0.085), c: at(0.53, 0.15, 0.075), you: at(0.8, 0.52, 0.19) }
        : { a: at(0.17, 0.08, 0.13), b: at(0.41, 0.13, 0.14), you: at(0.77, 0.24, 0.32) };
    },
  },
];

export default function InviteScene() {
  return <WorldCanvas scenes={SCENES} beside />;
}
