import { handleRoute, jsonResponse } from "@/server/http";
import { runAssignments } from "@/server/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(): Promise<Response> {
  return handleRoute(() => jsonResponse(runAssignments()));
}
