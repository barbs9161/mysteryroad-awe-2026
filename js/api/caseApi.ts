import type {
  CaseData,
  Evidence,
  Location,
  Person,
  TimelineEvent,
} from "../types.js";

const API_BASE_URL = "http://localhost:3001/api";

export type EvidenceRequestOptions = {
  mode?: "normal" | "error" | "empty";
  delayMs?: number;
};

function parseObject<T>(payload: unknown, resource: string): T {
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    throw new Error(`The ${resource} endpoint returned invalid data.`);
  }
  return payload as T;
}

function parseArray<T>(payload: unknown, resource: string): T[] {
  if (!Array.isArray(payload)) {
    throw new Error(`The ${resource} endpoint returned invalid data.`);
  }
  return payload as T[];
}

function getErrorMessage(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return null;
}

async function getJson<T>(
  path: string,
  resource: string,
  signal: AbortSignal,
  parse: (payload: unknown) => T,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { signal });
  const payload: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      getErrorMessage(payload) ?? `The ${resource} data could not be loaded.`,
    );
  }

  return parse(payload);
}

export function fetchCase(signal: AbortSignal): Promise<CaseData> {
  return getJson("/case", "case", signal, (payload) =>
    parseObject<CaseData>(payload, "Case"),
  );
}

export function fetchPeople(signal: AbortSignal): Promise<Person[]> {
  return getJson("/people", "people", signal, (payload) =>
    parseArray<Person>(payload, "People"),
  );
}

export function fetchLocations(signal: AbortSignal): Promise<Location[]> {
  return getJson("/locations", "locations", signal, (payload) =>
    parseArray<Location>(payload, "Locations"),
  );
}

export function fetchEvidence(
  signal: AbortSignal,
  options: EvidenceRequestOptions = {},
): Promise<Evidence[]> {
  const parameters = new URLSearchParams();
  if (options.delayMs !== undefined) {
    parameters.set("delay", String(options.delayMs));
  }
  if (options.mode === "error") parameters.set("error", "1");
  if (options.mode === "empty") parameters.set("empty", "1");

  const query = parameters.toString();
  const path = `/evidence${query ? `?${query}` : ""}`;
  return getJson(path, "evidence", signal, (payload) =>
    parseArray<Evidence>(payload, "Evidence"),
  );
}

export function fetchTimeline(signal: AbortSignal): Promise<TimelineEvent[]> {
  return getJson("/timeline", "timeline", signal, (payload) =>
    parseArray<TimelineEvent>(payload, "Timeline"),
  );
}
