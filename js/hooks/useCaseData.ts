import {
  fetchCase,
  fetchEvidence,
  fetchLocations,
  fetchPeople,
  fetchTimeline,
} from "../api/caseApi.js";
import type {
  CaseData,
  Evidence,
  Location,
  Person,
  TimelineEvent,
} from "../types.js";
import { useFetch } from "./useFetch.js";

export type AppData = {
  caseData: CaseData;
  evidence: Evidence[];
  people: Person[];
  locations: Location[];
  timeline: TimelineEvent[];
};

async function loadAppData(signal: AbortSignal): Promise<AppData> {
  const [caseData, people, locations, evidence, timeline] = await Promise.all([
    fetchCase(signal),
    fetchPeople(signal),
    fetchLocations(signal),
    fetchEvidence(signal),
    fetchTimeline(signal),
  ]);

  return { caseData, evidence, people, locations, timeline };
}

export function useCaseData() {
  return useFetch<AppData>(loadAppData);
}
