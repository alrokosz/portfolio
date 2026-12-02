"use client";

import { Suspense } from "react";
import { DeferredHtml } from "./DeferredHtml";
import { ReflectiveModel } from "./DeskModels";
import { SCREEN, layout } from "./layout";
import { ScreenUI, SCREEN_PX } from "./ScreenUI";

// A real DOM page is projected onto the screen with drei's <Html transform>,
// so the tabs are ordinary React and links work. 1 CSS px = distanceFactor/400
// meters, so this factor maps SCREEN_PX.width onto SCREEN.width.
const distanceFactor = (SCREEN.width / SCREEN_PX.width) * 400;

export function Monitor({ interactive }: { interactive: boolean }) {
  const { position, lowered, screenY, screenZ } = layout.monitor;

  return (
    <group position={position}>
      <Suspense fallback={null}>
        <ReflectiveModel name="lg-monitor.glb" lowerHead={lowered} />
      </Suspense>
      <group position={[0, screenY, screenZ]}>
        <DeferredHtml
          transform
          position={[0, 0, 0.001]}
          distanceFactor={distanceFactor}
          zIndexRange={[10, 0]}
          pointerEvents={interactive ? "auto" : "none"}
        >
          <ScreenUI />
        </DeferredHtml>
        {/* soft glow the screen casts on the desk */}
        <pointLight
          position={[0, 0, 0.25]}
          intensity={0.25}
          distance={1}
          color="#9fb7ff"
        />
      </group>
    </group>
  );
}
