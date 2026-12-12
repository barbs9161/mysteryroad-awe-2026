import { useEffect, useState } from "react";
import { HashRouter } from "react-router-dom";
import { DocumentTitle } from "./app/DocumentTitle.js";
import { Header } from "./app/Header.js";
import { RouteContent } from "./app/RouteContent.js";
import { BookmarkProvider } from "./contexts/BookmarkContext.js";
import { useFetch } from "./hooks/useFetch.js";
import { state } from "./state.js";
import {
  loadBookmarksFromStorage,
  loadNotesFromStorage,
  saveBookmarksToStorage,
  saveNoteForEvidence,
} from "./storage.js";
import type {
  CaseData,
  Evidence,
  Location,
  Person,
  TimelineEvent,
} from "./types.js";

type AppData = {
  caseData: CaseData;
  evidence: Evidence[];
  people: Person[];
  locations: Location[];
  timeline: TimelineEvent[];
};

const API_BASE_URL = "http://localhost:3001/api";

async function fetchAppData(signal: AbortSignal): Promise<AppData> {
  const [
    caseResponse,
    peopleResponse,
    locationsResponse,
    evidenceResponse,
    timelineResponse,
  ] = await Promise.all([
    fetch(`${API_BASE_URL}/case`, { signal }),
    fetch(`${API_BASE_URL}/people`, { signal }),
    fetch(`${API_BASE_URL}/locations`, { signal }),
    fetch(`${API_BASE_URL}/evidence`, { signal }),
    fetch(`${API_BASE_URL}/timeline`, { signal }),
  ]);

  if (
    !caseResponse.ok ||
    !peopleResponse.ok ||
    !locationsResponse.ok ||
    !evidenceResponse.ok ||
    !timelineResponse.ok
  ) {
    throw new Error("One or more case data files could not be loaded.");
  }

  return {
    caseData: (await caseResponse.json()) as CaseData,
    people: (await peopleResponse.json()) as Person[],
    locations: (await locationsResponse.json()) as Location[],
    evidence: (await evidenceResponse.json()) as Evidence[],
    timeline: (await timelineResponse.json()) as TimelineEvent[],
  };
}

export default function App() {
  console.log("App render"); //innerhalb App() aber außerhalb useEffect, wird bei jedem Rendern der App aufgerufen

  const [bookmarks, setBookmarks] = useState<string[]>(() => [
    ...state.bookmarks,
  ]);
  const [notes, setNotes] = useState<Record<string, string>>(() => ({
    ...state.notesStore,
  }));
  const { data, isLoading, error: dataError } = useFetch<AppData>(fetchAppData);

  useEffect(() => {
    console.log("Use Effect in App"); //innerhalb useEffect, wird nur beim ersten Rendern der App aufgerufen
    loadBookmarksFromStorage();
    loadNotesFromStorage();
    setBookmarks([...state.bookmarks]);
    setNotes({ ...state.notesStore });
  }, []);

  useEffect(() => {
    if (!data) return;
    state.caseData = data.caseData;
    state.allPeople = data.people;
    state.allLocations = data.locations;
    state.allEvidence = data.evidence;
    state.allTimeline = data.timeline;
  }, [data]);

  useEffect(() => {
    console.log("Resize effect gestartet");

    function handleResize() {
      console.log("Window width:", window.innerWidth);
    }

    window.addEventListener("resize", handleResize);

    return () => {
      console.log("Resize effect bereinigt");
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  function toggleBookmark(evidenceId: string) {
    const nextBookmarks = bookmarks.includes(evidenceId)
      ? bookmarks.filter((id) => id !== evidenceId)
      : [...bookmarks, evidenceId];

    setBookmarks(nextBookmarks);
    state.bookmarks = nextBookmarks;
    saveBookmarksToStorage();
  }

  function saveNote(evidenceId: string, text: string) {
    saveNoteForEvidence(evidenceId, text);
    setNotes({ ...state.notesStore });
  }

  return (
    <HashRouter>
      <BookmarkProvider value={{ bookmarks, onToggleBookmark: toggleBookmark }}>
        <DocumentTitle />
        <Header />
        {isLoading ? (
          <main className="app-main">
            <p>Loading case file...</p>
          </main>
        ) : dataError ? (
          <main className="app-main">
            <p role="alert">{dataError}</p>
          </main>
        ) : (
          data && (
            <RouteContent data={data} notes={notes} onSaveNote={saveNote} />
          )
        )}
      </BookmarkProvider>
    </HashRouter>
  );
}
