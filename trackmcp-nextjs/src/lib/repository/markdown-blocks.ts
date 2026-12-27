/* Line-level safety for the README renderer.
 *
 * The block scanner in MarkdownRenderer walks `lines` with an index that every
 * branch has to advance. The list branch used to decide whether to enter with
 * one test (`line.startsWith("- ")`) and then match items with another
 * (`/^(\s*)[-*]\s(.+)$/`). A line can pass the first and fail the second, and
 * when it does the branch collects nothing and leaves the index where it was,
 * so the scanner spins on that line forever.
 *
 * That is not theoretical: a CRLF README does it on every list item, because
 * `.` and `$` do not match a trailing `\r`. Six of eleven real tool READMEs
 * hang the renderer. On the server that is an unbounded allocation loop - the
 * scanner pushes a block per iteration - until V8 aborts the process at its
 * heap ceiling, which is what took the production instances down.
 *
 * So: normalize line endings, decide list entry with exactly the pattern that
 * matches items, and never let a scan step fail to advance.
 */

/** The one pattern that decides both whether a line opens a list block and
 *  whether it is a list item. */
export const LIST_ITEM = /^(\s*)[-*]\s(.+)$/;

/** Strip the parts of a README that the renderer handles before block scanning. */
export function normalizeMarkdown(content: string): string {
  let clean = content;
  // CRLF and lone CR first: every later pattern and the line split assume LF,
  // and a trailing \r defeats `$` on every line it touches.
  clean = clean.replace(/\r\n?/g, "\n");
  // GitHub READMEs commonly use HTML <img> tags for centered screenshots and
  // logos. Preserve only their safe image attributes by normalizing them to
  // the Markdown image syntax handled below before stripping other HTML.
  clean = clean.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!src) return "";
    const alt = tag.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] || "";
    return `![${alt}](${src})`;
  });
  // Remove wrapper tags while retaining their normalized image/text content.
  clean = clean.replace(/<\/?div[^>]*>/gi, "");
  clean = clean.replace(/<\/?section[^>]*>/gi, "");
  clean = clean.replace(/<\/?a[^>]*>/gi, "");
  clean = clean.replace(/<[^>]+>/g, "");
  clean = clean.replace(/\n\n\n+/g, "\n\n");
  return clean;
}

/** True when the scanner should treat this line as the start of a list block. */
export function listEntry(line: string): boolean {
  return LIST_ITEM.test(line);
}

export type ListItem = { text: string; level: number };

/** Collect a run of list items starting at `start`.
 *
 *  `next` is always greater than `start`: an empty run still reports the index
 *  past the line that opened it, so a caller that assigns `i = next` cannot
 *  stall however the input is shaped. */
export function collectListItems(lines: string[], start: number): { items: ListItem[]; next: number } {
  const items: ListItem[] = [];
  let i = start;
  while (i < lines.length) {
    const match = lines[i].match(LIST_ITEM);
    if (!match) break;
    items.push({ text: match[2], level: match[1].length / 2 });
    i++;
  }
  return { items, next: i > start ? i : start + 1 };
}

/** Upper bound on block-scan steps for a document of `lineCount` lines.
 *
 *  Every branch advances at least one line, so a correct scan takes at most
 *  one step per line. The allowance covers block branches that consume a run
 *  of lines, and any future branch that does not advance is caught here
 *  instead of running until the process dies. */
export function blockStepLimit(lineCount: number): number {
  return lineCount * 4 + 64;
}
