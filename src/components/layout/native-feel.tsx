"use client";

import { useEffect } from "react";

/** Where the long-press / right-click menu stays: text entry and content the user may copy. */
const KEEP_MENU = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), .select-text, .select-all, [data-allow-context]';

/** The installed app; the class is set before the first paint by the inline script in the root layout. */
const isStandalone = () => document.documentElement.classList.contains("standalone");

const closest = (target: EventTarget | null, selector: string) => (target instanceof Element ? target.closest(selector) : null);

/**
 * Makes the app behave like a native one (see "Native feel" in globals.css for the CSS half): no pinch zoom (iOS
 * Safari ignores `user-scalable=no`, and a trackpad pinch arrives as a ctrl+wheel), no context menu on the UI, and no
 * dragging images. Inputs, copyable text and any selection keep their menu; in a browser tab links keep theirs too.
 * Nothing here stops propagation, so components with their own `onContextMenu` (Minesweeper's flag, the timer's
 * menu) still get the event.
 */
export function NativeFeel() {
  useEffect(() => {
    const block = (event: Event) => event.preventDefault();
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault();
    };
    const onContextMenu = (event: MouseEvent) => {
      if (closest(event.target, KEEP_MENU)) return;
      if (window.getSelection()?.toString()) return;
      if (!isStandalone() && closest(event.target, "a[href]")) return;
      event.preventDefault();
    };
    const onDragStart = (event: DragEvent) => {
      if (closest(event.target, '[draggable="true"]')) return;
      if (closest(event.target, "img, svg") || (isStandalone() && closest(event.target, "a[href]"))) event.preventDefault();
    };

    const active = { passive: false } as const;
    document.addEventListener("gesturestart", block, active);
    document.addEventListener("gesturechange", block, active);
    document.addEventListener("wheel", onWheel, active);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("dragstart", onDragStart);
    return () => {
      document.removeEventListener("gesturestart", block);
      document.removeEventListener("gesturechange", block);
      document.removeEventListener("wheel", onWheel);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("dragstart", onDragStart);
    };
  }, []);

  return null;
}
