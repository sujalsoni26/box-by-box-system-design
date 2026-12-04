/**
 * An element's text as a reader sees it in the flow of the page. The first mention of a glossary term carries its
 * definition popup inside it (components/glossary/acronym.tsx: the term, its full form, its note and the "I know
 * this, stop hinting" and "Glossary" buttons). That popup is hidden until opened but still part of textContent, so
 * reading a sentence with textContent glued all of it onto the sentence ("…in RAMRAMRandom Access Memory…Glossary").
 * Anything marked data-glossary-popup is left out.
 */
export function readableText(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("[data-glossary-popup]").forEach((node) => node.remove());
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}
