import { GET as protectedResourceMetadata } from "../../route.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Some clients append the resource path to the metadata URL. Serve the same
// document so both discovery paths answer.
export const GET = protectedResourceMetadata;
