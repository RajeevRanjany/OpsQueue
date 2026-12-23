import { NextResponse } from "next/server";
import type { ApiErrorBody, FieldErrors } from "@/domain/types";

export const JSON_CONTENT_TYPE = "application/json";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: FieldErrors,
  ) {
    super(message);
  }
}

export function jsonResponse<T>(body: T, status = 200): NextResponse<T> {
  return NextResponse.json(body, { status });
}

export function errorResponse(error: HttpError): NextResponse<ApiErrorBody> {
  const body: ApiErrorBody = { error: { code: error.code, message: error.message } };
  if (error.fields) {
    body.error.fields = error.fields;
  }
  return jsonResponse(body, error.status);
}

function isJsonContentType(header: string | null): boolean {
  const mediaType = header?.split(";")[0].trim().toLowerCase();
  return mediaType === JSON_CONTENT_TYPE;
}

export async function readJsonBody(request: Request): Promise<unknown> {
  if (!isJsonContentType(request.headers.get("content-type"))) {
    throw new HttpError(415, "unsupported_media_type", `Content-Type must be ${JSON_CONTENT_TYPE}`);
  }
  const text = await request.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "invalid_json", "Request body is not valid JSON");
  }
}

export async function handleRoute(handler: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error);
    }
    console.error("Unexpected API failure", error);
    return errorResponse(new HttpError(500, "internal_error", "Something went wrong. Please try again."));
  }
}
