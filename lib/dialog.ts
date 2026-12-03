/*
 * Opening native <dialog>s as modals, reliably, and so that they look like modals everywhere.
 *
 * A dialog can end up open but not modal: something other than showModal() opened it, the browser dropped its
 * modal state (it does when an open dialog is taken out of the page and put back), or showModal() does not give a
 * modal. And a page can be shown through browser isolation (seen on the live site from an office network that
 * routes outside sites through a remote browser, fire.glass): the page runs in a remote browser, where the dialog
 * is a real modal, and the learner's browser shows a copy of its elements and styles, where it is not. The top
 * layer and ::backdrop do not survive the copy: the dialog was drawn under the lesson content, with no dimmed or
 * blurred background. (localhost is not isolated, so it always looked right there.)
 *
 * So every dialog opened with openModal() gets:
 * - a backdrop element just before it (data-dialog-backdrop): a dimmed, slightly blurred layer over the page. It is
 *   hidden while the dialog is a real modal (whose own ::backdrop does the same), and shows wherever it is not,
 *   including in an isolated copy (app/globals.css);
 * - a layer above the page's own (the diagram lightbox is z-100), each newer dialog and its backdrop above the
 *   last (as nested modals stack);
 * and if the browser itself will not make it a modal, Escape (a cancel event, as for a modal) and a click outside
 * close it here. A dialog that is open but not modal is first reopened as a modal; its own close handler should
 * ignore that close (closedToReopen).
 */

const REOPENING = "reopening";
const FALLBACK = "modalFallback";
const OPENED = "modalOpened";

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
  if (dialog.dataset[OPENED] === undefined) whileOpen(dialog);
}

/** In a dialog's close handler: true for the close openModal() made to reopen it (ignore it), once. */
export function closedToReopen(dialog: HTMLDialogElement): boolean {
  if (dialog.dataset[REOPENING] === undefined) return false;
  delete dialog.dataset[REOPENING];
  return true;
}

/** Open dialogs, most recent last: only the top one answers Escape and outside clicks (as nested modals do). */
const stack: HTMLDialogElement[] = [];

/** The lowest layer for dialogs: above the page's own (the diagram lightbox is z-100). */
const DIALOG_Z = 1000;

/** Backdrop element and layer while the dialog is open; modal behaviour too if the browser did not give it. */
function whileOpen(dialog: HTMLDialogElement): void {
  dialog.dataset[OPENED] = "";
  const backdrop = document.createElement("div");
  backdrop.dataset.dialogBackdrop = "";
  backdrop.setAttribute("aria-hidden", "true");
  backdrop.style.zIndex = String(DIALOG_Z + 2 * stack.length);
  dialog.style.zIndex = String(DIALOG_Z + 2 * stack.length + 1);
  dialog.before(backdrop);
  stack.push(dialog);

  const fallback = !isModal(dialog);
  if (fallback) dialog.dataset[FALLBACK] = "";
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
  // fires no close event: the backdrop must never be left covering the page.
  const cleanUp = () => {
    if (fallback) {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
    }
    dialog.removeEventListener("close", cleanUp);
    gone.disconnect();
    const i = stack.indexOf(dialog);
    if (i >= 0) stack.splice(i, 1);
    backdrop.remove();
    dialog.style.zIndex = "";
    delete dialog.dataset[FALLBACK];
    delete dialog.dataset[OPENED];
  };
  const gone = new MutationObserver(() => {
    if (!dialog.isConnected) cleanUp();
  });
  gone.observe(document.body, { childList: true, subtree: true });
  if (fallback) {
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
  }
  dialog.addEventListener("close", cleanUp);
}
