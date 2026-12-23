import { validateNewRequest } from "@/domain/validation";
import { HttpError, handleRoute, jsonResponse, readJsonBody } from "@/server/http";
import { createRequest, getRequestViews } from "@/server/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(): Promise<Response> {
  return handleRoute(() => jsonResponse(getRequestViews()));
}

export function POST(request: Request): Promise<Response> {
  return handleRoute(async () => {
    const validation = validateNewRequest(await readJsonBody(request));
    if (!validation.ok) {
      throw new HttpError(400, "validation_error", validation.message, validation.fields);
    }
    return jsonResponse(createRequest(validation.value), 201);
  });
}
