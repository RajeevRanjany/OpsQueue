import type {
  AgentSummary,
  ApiErrorBody,
  FieldErrors,
  NewRequestInput,
  RequestView,
  RunSummary,
} from "@/domain/types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly fields: FieldErrors = {},
  ) {
    super(message);
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const error = value.error;
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0, "network_error");
  }
  const body = await readBody(response);
  if (response.ok) {
    return body as T;
  }
  if (isApiErrorBody(body)) {
    throw new ApiError(body.error.message, response.status, body.error.code, body.error.fields);
  }
  throw new ApiError(`The server responded with status ${response.status}.`, response.status, "unexpected_response");
}

export function fetchAgents(): Promise<AgentSummary[]> {
  return request<AgentSummary[]>("/api/agents");
}

export function fetchRequests(): Promise<RequestView[]> {
  return request<RequestView[]>("/api/requests");
}

export function createRequest(input: NewRequestInput): Promise<RequestView> {
  return request<RequestView>("/api/requests", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function runAssignment(): Promise<RunSummary> {
  return request<RunSummary>("/api/assignments/run", { method: "POST" });
}
