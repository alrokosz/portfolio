"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import {
  CatmullRomCurve3,
  Euler,
  PMREMGenerator,
  RepeatWrapping,
  Vector3,
  type Mesh,
  type MeshStandardMaterial,
  type Texture,
  type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { layout, type Vec3 } from "./layout";

// The desk's monitor, mouse, laptop and cable, from public/models/desk.
const url = (name: string) => `/models/desk/${name}`;

// Metal looks black without something to reflect. Only these models use the
// reflections, so the rest of the room's lighting stays the same.
const reflections = new WeakMap<WebGLRenderer, Texture>();
function getReflections(gl: WebGLRenderer) {
  let texture = reflections.get(gl);
  if (!texture) {
    const generator = new PMREMGenerator(gl);
    texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    generator.dispose();
    reflections.set(gl, texture);
  }
  return texture;
}

export function ReflectiveModel({
  name,
  shine = 0.45,
  lowerHead = 0,
}: {
  name: string;
  shine?: number;
  /** Moves the part named "Head" down, in meters. */
  lowerHead?: number;
}) {
  const gl = useThree((s) => s.gl);
  const { scene } = useGLTF(url(name), "/draco/");
  const model = useMemo(() => {
    const clone = scene.clone(true);
    const head = clone.getObjectByName("Head");
    if (head) head.position.y -= lowerHead;
    const envMap = getReflections(gl);
    clone.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const material = (mesh.material as MeshStandardMaterial).clone();
      material.envMap = envMap;
      material.envMapIntensity = shine;
      mesh.material = material;
    });
    return clone;
  }, [scene, gl, shine, lowerHead]);
  return <primitive object={model} />;
}

// "LOGITECH MX VERTICAL MOUSE" by arc98tect, CC BY 4.0, modified:
// https://sketchfab.com/3d-models/logitech-mx-vertical-mouse-ab3c05e72e7c46d39411478431b1d771
// Its credit is shown on the site (credits in src/content/site.ts).
export function Mouse() {
  return (
    <group position={layout.mouse.position}>
      <ReflectiveModel name="mx-vertical.glb" />
    </group>
  );
}

const { laptop, monitor } = layout;
const laptopRotation = new Euler(0, laptop.rotationY, 0);

export function Laptop() {
  return (
    <group position={laptop.position} rotation={laptopRotation}>
      <ReflectiveModel name="macbook-m5.glb" />
      <group position={laptop.plug}>
        <ReflectiveModel name="usb-c-plug.glb" />
      </group>
    </group>
  );
}

const CABLE_RADIUS = 0.0022;
// From where the cable enters the HDMI plug to the back of the port.
const HDMI_PLUG_LENGTH = 0.03;

// Runs from the laptop, along the desk and around the back of the stand's base,
// then up between the column and the screen to the HDMI port.
const cablePath = (() => {
  const onLaptop = (x: number, y: number, z: number) =>
    new Vector3(x, y, z)
      .applyEuler(laptopRotation)
      .add(new Vector3(...laptop.position));
  const onMonitor = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).add(new Vector3(...monitor.position));
  const [x, y, z]: Vec3 = laptop.plug;
  const [px, py, pz] = monitor.hdmi;
  const plugEnd = pz - HDMI_PLUG_LENGTH;
  const path = new CatmullRomCurve3(
    [
      onLaptop(x, y, z),
      onLaptop(x - 0.015, y - 0.001, z),
      onLaptop(x - 0.05, CABLE_RADIUS, z - 0.01),
      onMonitor(0.27, CABLE_RADIUS, 0.11),
      onMonitor(0.19, CABLE_RADIUS, 0.03),
      onMonitor(0.1, 0.02, 0.02),
      onMonitor(0.065, 0.12, 0.05),
      onMonitor(0.02, 0.23, 0.066),
      onMonitor(-0.05, 0.262, 0.066),
      onMonitor(px, py - 0.03, 0.05),
      onMonitor(px, py, plugEnd - 0.015),
      onMonitor(px, py, plugEnd),
    ],
    false,
    "centripetal",
  );
  // The curve dips slightly between points, so keep it on top of the desk.
  const lowest = laptop.position[1] + CABLE_RADIUS;
  return new CatmullRomCurve3(
    path.getSpacedPoints(120).map((p) => p.setY(Math.max(p.y, lowest))),
    false,
    "centripetal",
  );
})();

export function Cable() {
  const source = useTexture("/textures/cable-braid.webp");
  const braid = useMemo(() => {
    const texture = source.clone();
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(55, 1); // keeps the pattern square
    return texture;
  }, [source]);
  return (
    <group>
      <mesh castShadow receiveShadow>
        <tubeGeometry args={[cablePath, 240, CABLE_RADIUS, 10]} />
        <meshStandardMaterial
          color="#17181a"
          roughness={0.85}
          bumpMap={braid}
          bumpScale={0.6}
        />
      </mesh>
      <group position={monitor.position}>
        <group
          position={[
            monitor.hdmi[0],
            monitor.hdmi[1],
            monitor.hdmi[2] - HDMI_PLUG_LENGTH,
          ]}
        >
          <ReflectiveModel name="hdmi-plug.glb" />
        </group>
      </group>
    </group>
  );
}

for (const name of [
  "lg-monitor.glb",
  "mx-vertical.glb",
  "macbook-m5.glb",
  "usb-c-plug.glb",
  "hdmi-plug.glb",
])
  useGLTF.preload(url(name), "/draco/");
