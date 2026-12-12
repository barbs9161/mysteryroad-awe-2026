import { useCallback } from "react";
import { fetchEvidence, type EvidenceRequestOptions } from "../api/caseApi.js";
import type { Evidence } from "../types.js";
import { useFetch } from "./useFetch.js";

export type { EvidenceRequestOptions } from "../api/caseApi.js";

export function useEvidence(options: EvidenceRequestOptions) {
  const loadEvidence = useCallback(
    (signal: AbortSignal) => fetchEvidence(signal, options),
    [options],
  );

  return useFetch<Evidence[]>(loadEvidence);
}
