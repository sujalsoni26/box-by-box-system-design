"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};

/**
 * Renders its children directly in <body>, on the client only (dialogs are opened after the page loads anyway).
 * For dialogs that belong to a control in the header: inside the header (a flex row with backdrop-filter, which
 * makes it the box that positioned children are placed in) a dialog that is not a modal for any reason was centred
 * on the 64px header and ended up above the top of the window.
 */
export function BodyPortal({ children }: { children: ReactNode }) {
  const client = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return client ? createPortal(children, document.body) : null;
}
