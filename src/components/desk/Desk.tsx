"use client";

import { useGLTF } from "@react-three/drei";
import { Model } from "./Model";

// An original 140 x 60 cm desk with its origin on the floor, in the middle,
// which matches DESK in layout.ts.
const url = "/models/desk/desk.glb";

export function Desk() {
  return <Model url={url} />;
}

useGLTF.preload(url, "/draco/");
