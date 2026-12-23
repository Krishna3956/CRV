"use server";

import { getToolsByCategory, searchToolsQuery } from "./queries";
import type { ToolSearchResult } from "./queries";
import type { McpTool } from "./types";

/* Server actions for on-demand fetching from the client browser view. */

export async function searchToolsAction(query: string, limit = 60, offset = 0): Promise<ToolSearchResult> {
  return searchToolsQuery(query, limit, offset);
}

export async function toolsByCategoryAction(category: string, limit = 300, offset = 0): Promise<McpTool[]> {
  return getToolsByCategory(category, limit, offset);
}
