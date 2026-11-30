"use client";

import Link from "next/link";
import {
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import "./keycap.css";

type Look = {
  variant?: "main" | "secondary";
  /** For the monitor, which is scaled down in the 3D scene. */
  large?: boolean;
  className?: string;
  children: ReactNode;
};

// The press is tracked here instead of with :active, which doesn't cover
// pressing Enter on a link and is unreliable on iOS.
function useKeycap(
  { variant = "secondary", large, className = "", children }: Look,
  pressKeys: string[],
) {
  const [pressed, setPressed] = useState(false);
  const release = () => setPressed(false);

  return {
    className: `keycap keycap-${variant} ${large ? "keycap-large" : ""} ${className}`,
    "data-pressed": pressed || undefined,
    onPointerDown: (e: PointerEvent) => {
      if (e.button === 0) setPressed(true);
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
    onKeyDown: (e: KeyboardEvent) => {
      // macOS doesn't send keyup while Cmd is held, so the key would stay down.
      if (e.metaKey || e.ctrlKey || e.altKey) release();
      else if (pressKeys.includes(e.key)) setPressed(true);
    },
    onKeyUp: release,
    onBlur: release,
    children: (
      <span className="keycap-cap">
        <span className="keycap-top">{children}</span>
      </span>
    ),
  };
}

function split<P extends Look>({ variant, large, className, children, ...rest }: P) {
  return [{ variant, large, className, children }, rest] as const;
}

export function KeycapButton(props: Look & ComponentProps<"button">) {
  const [look, rest] = split(props);
  return <button type="button" {...rest} {...useKeycap(look, ["Enter", " "])} />;
}

/** A plain link, for other sites, files and anything that opens in a new tab. */
export function KeycapAnchor(props: Look & ComponentProps<"a">) {
  const [look, rest] = split(props);
  return <a {...rest} {...useKeycap(look, ["Enter"])} />;
}

/** A link to another page on this site. */
export function KeycapLink(props: Look & ComponentProps<typeof Link>) {
  const [look, rest] = split(props);
  return <Link {...rest} {...useKeycap(look, ["Enter"])} />;
}
