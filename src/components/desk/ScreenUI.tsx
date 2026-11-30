"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { KeycapAnchor } from "@/components/Keycap";
import { site, type Project } from "@/content/site";

// What's on the monitor: a browser window with one tab per project.
// Sized in CSS pixels; Monitor.tsx scales it to fit the 3D screen.
export const SCREEN_PX = { width: 1200, height: 680 };

type Tab = { title: string; url: string; icon?: string; project?: Project };

const tabs: Tab[] = [
  { title: "About me", url: "localhost:3000/about", icon: "/icon.svg" },
  ...site.projects.map((p) => ({
    title: p.name,
    url: p.localUrl ?? (p.app ? `alexrokosz.com${p.app}` : p.href.replace(/^https?:\/\//, "")),
    icon: p.icon,
    project: p,
  })),
];

const tabId = (i: number) => `screen-tab-${i}`;
const panelId = (i: number) => `screen-panel-${i}`;

export function ScreenUI() {
  // Tabs are identified by their position in `tabs`. The history works like a
  // browser's: opening a tab drops anything ahead of the current entry.
  const [history, setHistory] = useState({ entries: [0], index: 0 });
  const active = history.entries[history.index];
  const canGoBack = history.index > 0;
  const canGoForward = history.index < history.entries.length - 1;
  // Demos stay loaded once opened, so switching tabs doesn't reset them.
  const [opened, setOpened] = useState([0]);
  // How many times each tab was reloaded. It's part of the page's key, so
  // reloading starts that page or demo over and leaves the others alone.
  const [reloads, setReloads] = useState<Record<number, number>>({});
  const pageKey = (i: number) => `${i}:${reloads[i] ?? 0}`;

  const open = (i: number) => {
    if (i === active) return;
    setHistory(({ entries, index }) => ({
      entries: [...entries.slice(0, index + 1), i],
      index: index + 1,
    }));
    if (!opened.includes(i)) setOpened([...opened, i]);
  };
  const go = (step: -1 | 1) =>
    setHistory((h) => ({ ...h, index: h.index + step }));
  const reload = () =>
    setReloads((r) => ({ ...r, [active]: (r[active] ?? 0) + 1 }));

  // A button that becomes disabled loses keyboard focus, so when Back or
  // Forward runs out, move focus to the other one. It's always available then.
  const back = useRef<HTMLButtonElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (!canGoBack && focused === back.current) forward.current?.focus();
    if (!canGoForward && focused === forward.current) back.current?.focus();
  }, [canGoBack, canGoForward]);

  const screen = useRef<HTMLDivElement>(null);
  useCrossingDragGuard(screen);

  return (
    <div
      ref={screen}
      style={{ width: SCREEN_PX.width, height: SCREEN_PX.height }}
      className="flex select-none flex-col overflow-hidden bg-[#1f2020] font-sans text-[#e3e3e3]"
      // Clicks and drags on the screen belong to the page, not the 3D scene
      // behind it (which would otherwise treat them as clicks on the room).
      // Pointer up still gets through, so a drag that began in the room ends.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex h-12 shrink-0 items-end pl-4 pr-3">
        <div aria-hidden className="mr-5 flex gap-2 self-center">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>
        <TabStrip active={active} onOpen={open} />
      </div>

      <div className="flex h-12 shrink-0 items-center gap-1 bg-[#3c3c3c] px-3">
        <ToolbarButton
          ref={back}
          label="Back"
          disabled={!canGoBack}
          onClick={() => go(-1)}
        >
          <path d="M20 12H5m6.5-6.5L5 12l6.5 6.5" />
        </ToolbarButton>
        <ToolbarButton
          ref={forward}
          label="Forward"
          disabled={!canGoForward}
          onClick={() => go(1)}
        >
          <path d="M4 12h15m-6.5-6.5L19 12l-6.5 6.5" />
        </ToolbarButton>
        <ToolbarButton label="Reload" onClick={reload}>
          <path d="M19 12a7 7 0 1 1-2.05-4.95L19.5 9.5M19.5 4v5.5H14" />
        </ToolbarButton>
        <AddressBar url={tabs[active].url} />
        <span aria-hidden className="grid size-9 place-items-center">
          <Icon>
            <path d="M12 5.5v.01M12 12v.01M12 18.5v.01" strokeWidth="3" />
          </Icon>
        </span>
      </div>

      {tabs.map(({ project }, i) => {
        const hidden = i !== active;
        // Only demos need to stay loaded in the background.
        if (project?.demo ? !opened.includes(i) : hidden) return null;
        return (
          <div
            key={pageKey(i)}
            role="tabpanel"
            id={panelId(i)}
            aria-labelledby={tabId(i)}
            className={hidden ? "hidden" : "flex min-h-0 flex-1 flex-col"}
          >
            {project?.demo ? (
              <DemoPage project={project} />
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto bg-background text-foreground">
                {/* Fades in, so reloading visibly does something. */}
                <div className="px-14 py-10 duration-300 motion-safe:transition-opacity motion-safe:starting:opacity-0">
                  {project ? <ProjectPage project={project} /> : <AboutPage />}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// When a drag starts on the screen and ends in the room, or the other way
// around, the browser sends the click to the element around both. That skips
// the screen's own handlers, and the room would take it as a click on the wall.
function useCrossingDragGuard(screen: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let touchedScreen = false;
    const onScreen = (e: Event) =>
      screen.current?.contains(e.target as Node) ?? false;
    const down = (e: Event) => {
      touchedScreen = onScreen(e);
    };
    const up = (e: Event) => {
      touchedScreen ||= onScreen(e);
    };
    const click = (e: MouseEvent) => {
      // Clicks made with the keyboard have a detail of 0 and involve no drag.
      if (e.detail > 0 && touchedScreen && !onScreen(e)) e.stopPropagation();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("click", click, true);
    };
  }, [screen]);
}

// Arrow keys, Home and End move between tabs, and Enter or Space opens one.
// Moving doesn't open tabs, so it doesn't load demos or fill up the history.
function TabStrip({
  active,
  onOpen,
}: {
  active: number;
  onOpen: (i: number) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // Only one tab can be reached with the Tab key: the focused one, or the
  // selected one when focus is elsewhere. Pressing Tab then leaves the tabs.
  const [focused, setFocused] = useState<number | null>(null);
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const next = {
      ArrowLeft: (i - 1 + tabs.length) % tabs.length,
      ArrowRight: (i + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    buttons.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Browser tabs"
      className="flex min-w-0 flex-1"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null);
      }}
    >
      {tabs.map((t, i) => {
        const selected = i === active;
        return (
          <button
            key={t.title}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            id={tabId(i)}
            aria-selected={selected}
            aria-controls={selected ? panelId(i) : undefined}
            tabIndex={i === (focused ?? active) ? 0 : -1}
            title={t.title}
            onFocus={() => setFocused(i)}
            onClick={() => onOpen(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`group relative h-10 min-w-0 max-w-60 flex-1 rounded-t-xl pb-1.5 text-left text-sm focus-visible:-outline-offset-2 ${
              selected
                ? // The curves where the tab meets the toolbar.
                  "bg-[#3c3c3c] before:absolute before:-left-3 before:bottom-0 before:size-3 before:bg-[radial-gradient(circle_at_0_0,transparent_11.5px,#3c3c3c_12px)] after:absolute after:-right-3 after:bottom-0 after:size-3 after:bg-[radial-gradient(circle_at_100%_0,transparent_11.5px,#3c3c3c_12px)]"
                : "text-[#c7c7c7]"
            }`}
          >
            <span
              className={`flex h-full items-center gap-2.5 px-3 ${
                selected
                  ? ""
                  : "mx-1 rounded-lg transition-colors group-hover:bg-[#353636]"
              }`}
            >
              <TabIcon src={t.icon} />
              <span className="truncate">{t.title}</span>
            </span>
            {/* A line between two tabs when neither is selected. */}
            {!selected && i + 1 !== active && i + 1 < tabs.length && (
              <span className="absolute -right-px top-2.5 h-4 w-0.5 rounded-full bg-[#5a5b5b]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function TabIcon({ src }: { src?: string }) {
  if (src)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" draggable={false} className="size-4 shrink-0" />
    );
  return (
    <Icon className="size-4">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />
    </Icon>
  );
}

// Looks like an address bar, but it only shows where you are.
function AddressBar({ url }: { url: string }) {
  const slash = url.indexOf("/");
  const host = slash === -1 ? url : url.slice(0, slash);
  return (
    <div className="mx-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#282828] pl-1 pr-4 text-sm">
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full bg-[#3c3c3c]"
      >
        <Icon className="size-4">
          <path d="M4 8h8m6 0h2M4 16h2m6 0h8" />
          <circle cx="15" cy="8" r="2.5" />
          <circle cx="9" cy="16" r="2.5" />
        </Icon>
      </span>
      <span className="truncate">
        {host}
        <span className="text-[#a8a8a8]">{url.slice(host.length)}</span>
      </span>
    </div>
  );
}

function ToolbarButton({
  ref,
  label,
  disabled,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 shrink-0 place-items-center rounded-full transition-colors enabled:hover:bg-[#505050] enabled:active:bg-[#5f5f5f] disabled:text-[#757575] focus-visible:-outline-offset-2"
    >
      <Icon>{children}</Icon>
    </button>
  );
}

function Icon({
  className = "size-5",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

// A project's real UI running on sample data, with a strip of context on top.
function DemoPage({ project }: { project: Project }) {
  return (
    <>
      <div className="flex items-center gap-4 border-b border-border bg-card px-4 py-2 text-sm">
        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
          Live demo
        </span>
        <p className="min-w-0 flex-1 truncate text-muted">
          {project.description}
        </p>
        <a
          href={project.demo}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-accent hover:text-accent-hover hover:underline"
        >
          Full screen ↗
        </a>
        <a
          href={project.href}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-accent hover:text-accent-hover hover:underline"
        >
          GitHub ↗
        </a>
      </div>
      <iframe
        src={project.demo}
        title={`${project.name} demo`}
        // Keeps the demo on the visitor's own light or dark setting.
        className="min-h-0 w-full flex-1 bg-white scheme-light-dark"
        allow="clipboard-write"
      />
    </>
  );
}

function ProjectPage({ project }: { project: Project }) {
  return (
    <article className="flex gap-10">
      <div className="flex-1">
        <h1 className="text-4xl font-semibold tracking-tight">
          {project.name}
        </h1>
        <p className="mt-5 text-xl leading-relaxed text-muted">
          {project.description}
        </p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {project.tech.map((t) => (
            <li
              key={t}
              className="rounded-full border border-border px-3 py-1 font-mono text-sm text-muted"
            >
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-5">
          {project.app && (
            // Opens in its own tab: the app is a full-screen map with its own WebGL, too heavy
            // to run inside the 3D scene.
            <KeycapAnchor
              variant="main"
              large
              href={project.app}
              target="_blank"
              rel="noopener"
            >
              Open {project.name} ↗
            </KeycapAnchor>
          )}
          {project.href && (
            <KeycapAnchor
              variant={project.app ? "secondary" : "main"}
              large
              href={project.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              View on GitHub ↗
            </KeycapAnchor>
          )}
        </div>
      </div>
      {project.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={project.image}
          alt=""
          className="w-[480px] self-start rounded-lg border border-border"
        />
      )}
    </article>
  );
}

function AboutPage() {
  return (
    <article className="max-w-3xl">
      <p className="font-mono text-sm text-muted">{site.location}</p>
      <h1 className="mt-2 text-5xl font-semibold tracking-tight">
        {site.name}
      </h1>
      <p className="mt-3 text-2xl text-accent">{site.role}</p>
      <div className="mt-6 flex flex-col gap-4 text-xl leading-relaxed text-muted">
        {site.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <div className="mt-6 flex gap-5">
        {[
          ["GitHub", site.links.github],
          ["LinkedIn", site.links.linkedin],
          ["Email", `mailto:${site.links.email}`],
        ].map(([label, href]) => (
          <KeycapAnchor
            key={label}
            large
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {label}
          </KeycapAnchor>
        ))}
      </div>
      <p className="mt-6 text-base text-muted">
        My projects are in the tabs above. My resume is the paper on the desk.
      </p>
    </article>
  );
}
