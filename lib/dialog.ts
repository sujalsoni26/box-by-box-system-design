/*
 * Opening native <dialog>s as modals, reliably.
 *
 * A dialog can end up open but not modal: something other than showModal() opened it, or the browser dropped its
 * modal state (it does when an open dialog is taken out of the page and put back). It is then laid out in the page
 * like any other element instead of the top layer, which can put it off screen, and the page behind is not inert.
 * openModal() repairs that by closing it and opening it again as a modal; the dialog's own close handler should
 * ignore that close (closedToReopen).
 */

const REOPENING = "reopening";

/** Is the dialog a modal (in the top layer)? Browsers without :modal are assumed to be. */
export function isModal(dialog: HTMLDialogElement): boolean {
  try {
    return dialog.matches(":modal");
  } catch {
    return true;
  }
}

/** Open the dialog as a modal; one already open but not modal is reopened as a modal. */
export function openModal(dialog: HTMLDialogElement): void {
  if (dialog.open && !isModal(dialog)) {
    dialog.dataset[REOPENING] = "";
    dialog.close();
  }
  if (!dialog.open) dialog.showModal();
}

/** In a dialog's close handler: true for the close openModal() made to reopen it (ignore it), once. */
export function closedToReopen(dialog: HTMLDialogElement): boolean {
  if (dialog.dataset[REOPENING] === undefined) return false;
  delete dialog.dataset[REOPENING];
  return true;
}
