"use server";

import { getBrowseToolsPage, getToolsByCategory, searchToolsQuery } from "./queries";
import type { ToolSearchResult } from "./queries";
import type { McpTool } from "./types";

/* Server actions for on-demand fetching from the client browser view. */

export async function searchToolsAction(query: string, limit = 60, offset = 0): Promise<ToolSearchResult> {
  return searchToolsQuery(query, limit, offset);
}

/* One page of the unfiltered directory. Browsing with no search and no
   category used to stop at the popularity snapshot that shipped with the page,
   so 300 of the catalog was all anyone could reach. */
export async function browseToolsAction(offset = 0, limit = 60) {
  return getBrowseToolsPage(offset, limit);
}

export async function toolsByCategoryAction(category: string, limit = 300, offset = 0): Promise<McpTool[]> {
  return getToolsByCategory(category, limit, offset);
}
