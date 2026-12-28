/* Tool links get pasted into prose, and mail clients pull the closing bracket
 * into the href. An outreach email that reads "(https://trackmcp.com/tool/
 * hulryung--jlcpcb-skill-mcp)" sends the request /tool/hulryung--jlcpcb-skill-mcp)
 * and the page 404s, even though the listing is fine.
 *
 * The fix belongs at the router, not in the templates: repairing the slug here
 * also repairs every link already sitting in somebody's inbox.
 *
 * Only trailing characters are removed. Nothing inside a slug is ever rewritten,
 * because the middle of a slug is the repository's own name. The characters
 * below cannot end a real slug anyway: a slug is <owner>--<repo>, GitHub owners
 * are alphanumeric and hyphens, and repository names cannot end in a period or
 * contain brackets, commas, semicolons, colons or ampersands. The published
 * catalogue agrees - none of its 10,564 tool slugs ends in one of them.
 */

const TRAILING_PUNCTUATION = ")].,;:";
const TRAILING_ENTITIES = ["&gt;", "&lt;", "&amp;"];

export function cleanToolSlugParam(raw: string): string {
  let value = raw;
  for (;;) {
    let changed = false;
    for (const entity of TRAILING_ENTITIES) {
      if (value.length > entity.length && value.endsWith(entity)) {
        value = value.slice(0, -entity.length);
        changed = true;
      }
    }
    if (!changed && value.length > 1 && TRAILING_PUNCTUATION.includes(value[value.length - 1])) {
      value = value.slice(0, -1);
      changed = true;
    }
    if (!changed) return value;
  }
}
