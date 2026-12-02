"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { KeycapAnchor, KeycapButton, KeycapLink } from "@/components/Keycap";
import { site } from "@/content/site";
import type { ViewId } from "./layout";

// WebGL only exists in the browser, so the scene skips server rendering.
const Scene = dynamic(() => import("./Scene").then((m) => m.Scene), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center font-mono text-sm text-white/60">
      Pulling up a chair…
    </div>
  ),
});

const hints: Record<ViewId, string> = {
  seated:
    "Drag to look around (there's more behind you). Click the monitor, the paper, or the dog.",
  construction:
    "The rest of the apartment is under construction. These are the pieces waiting for a home.",
  monitor: "Click the tabs to switch projects.",
  resume: "My resume.",
  dog: site.dog.blurb,
};

// A dark ring behind the light focus outline, so it shows up over the bright room.
const focusRing = "focus-visible:ring-7 focus-visible:ring-background";

export function DeskExperience() {
  const [view, setView] = useState<ViewId>("seated");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setView("seated");
    // Demos on the monitor run in an iframe and forward Escape from there.
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === "demo:escape")
        setView("seated");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#1a1612]">
      <Scene view={view} onView={setView} />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-6">
        <div className="pointer-events-auto max-w-sm rounded-xl bg-black/55 px-4 py-3 text-white backdrop-blur">
          <p className="font-medium">
            {view === "dog" ? site.dog.name : site.name}
          </p>
          <p className="text-sm text-white/70">
            {view === "seated" ? `${site.role}. ` : ""}
            {hints[view]}
          </p>
        </div>
        <KeycapLink
          href="/simple"
          className={`pointer-events-auto ${focusRing}`}
        >
          Simple version
        </KeycapLink>
      </div>

      {view !== "seated" && (
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap justify-center gap-4 p-4 sm:p-6">
          <KeycapButton
            onClick={() => setView("seated")}
            className={focusRing}
          >
            ← Back to desk{" "}
            <span className="hidden text-muted sm:inline">(Esc)</span>
          </KeycapButton>
          {view === "resume" && (
            <KeycapAnchor
              variant="main"
              href={site.links.resume}
              target="_blank"
              rel="noopener noreferrer"
              className={focusRing}
            >
              Download PDF
            </KeycapAnchor>
          )}
        </div>
      )}

      <a
        href="/simple#credits"
        className={`absolute bottom-2 right-3 z-20 rounded px-1.5 py-0.5 text-xs text-white/70 underline-offset-2 hover:text-white hover:underline ${focusRing}`}
      >
        Credits
      </a>
    </main>
  );
}
