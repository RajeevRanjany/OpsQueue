import { handleRoute, jsonResponse } from "@/server/http";
import { getAgentSummaries } from "@/server/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(): Promise<Response> {
  return handleRoute(() => jsonResponse(getAgentSummaries()));
}
