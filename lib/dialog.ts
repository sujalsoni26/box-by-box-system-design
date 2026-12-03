/*
 * Opening native <dialog>s as modals, reliably.
 *
 * A dialog can end up open but not modal: something other than showModal() opened it, the browser dropped its
 * modal state (it does when an open dialog is taken out of the page and put back), or showModal() itself does not
 * give a modal in the learner's browser (seen on the live site in Edge, where something outside the app, likely an
 * extension, made it behave like show(); localhost was fine). A non-modal dialog is laid out in the page like any
 * other element: it can be off screen or under the page's own layers, with no dimmed backdrop, and Escape and a
 * click outside do nothing.
 *
 * openModal() reopens a dialog that is open but not modal as a modal; if the browser still will not make it one,
 * it falls back to behaving like one: fixed above everything over a dimmed, slightly blurred overlay (an element
 * standing in for ::backdrop, see app/globals.css), and Escape (a cancel event, as for a modal) or a click outside
 * closes it. A dialog's own close handler should ignore the close openModal() makes to reopen it (closedToReopen).
 */

const REOPENING = "reopening";
const FALLBACK = "modalFallback";

/** Is the dialog a modal (in the top layer)? Browsers without :modal are assumed to be. */
export function isModal(dialog: HTMLDialogElement): boolean {
  try {
    return dialog.matches(":modal");
  } catch {
    return true;
  }
}

/** Open the dialog as a modal; one already open but not modal is reopened as a modal, or made to behave like one. */
export function openModal(dialog: HTMLDialogElement): void {
  if (dialog.open && !isModal(dialog) && dialog.dataset[FALLBACK] === undefined) {
    dialog.dataset[REOPENING] = "";
    dialog.close();
  }
  if (!dialog.open) {
    try {
      dialog.showModal();
    } catch {
      dialog.show();
    }
  }
  if (!isModal(dialog)) behaveAsModal(dialog);
}

/** In a dialog's close handler: true for the close openModal() made to reopen it (ignore it), once. */
export function closedToReopen(dialog: HTMLDialogElement): boolean {
  if (dialog.dataset[REOPENING] === undefined) return false;
  delete dialog.dataset[REOPENING];
  return true;
}

/** Fallback dialogs, most recent last: only the top one answers Escape and outside clicks (as nested modals do). */
const stack: HTMLDialogElement[] = [];

/** Layers for fallback dialogs: above the page's own (the diagram lightbox is z-100) and above earlier ones. */
const FALLBACK_Z = 1000;

function behaveAsModal(dialog: HTMLDialogElement): void {
  if (dialog.dataset[FALLBACK] !== undefined) return;
  dialog.dataset[FALLBACK] = "";
  // The dimmed, blurred overlay a modal's ::backdrop would give; each newer dialog and its overlay sit higher.
  const overlay = document.createElement("div");
  overlay.dataset.modalFallbackBackdrop = "";
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.zIndex = String(FALLBACK_Z + 2 * stack.length);
  dialog.style.zIndex = String(FALLBACK_Z + 2 * stack.length + 1);
  dialog.before(overlay);
  stack.push(dialog);
  const onTop = () => stack[stack.length - 1] === dialog;
  const outside = (target: EventTarget | null) => !(target instanceof Node && dialog.contains(target));
  let pressedOutside = false;

  const onPointerDown = (e: PointerEvent) => {
    pressedOutside = onTop() && outside(e.target);
  };
  // Like a modal's backdrop: a press that starts and ends outside closes it, and the page behind does not react.
  const onClick = (e: MouseEvent) => {
    const close = pressedOutside && onTop() && outside(e.target);
    pressedOutside = false;
    if (!close) return;
    e.preventDefault();
    e.stopPropagation();
    dialog.close();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !onTop()) return;
    e.preventDefault();
    if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
  };
  // Undo all of it when the dialog closes, or when it leaves the page while open (e.g. the page changes), which
  // fires no close event: the overlay must never be left covering the page.
  const cleanUp = () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKeyDown, true);
    dialog.removeEventListener("close", cleanUp);
    gone.disconnect();
    const i = stack.indexOf(dialog);
    if (i >= 0) stack.splice(i, 1);
    overlay.remove();
    dialog.style.zIndex = "";
    delete dialog.dataset[FALLBACK];
  };
  const gone = new MutationObserver(() => {
    if (!dialog.isConnected) cleanUp();
  });
  gone.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);
  dialog.addEventListener("close", cleanUp);
}
