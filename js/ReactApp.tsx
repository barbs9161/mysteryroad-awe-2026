import { useEffect, useState } from "react";
import { HashRouter } from "react-router-dom";
import { DocumentTitle } from "./app/DocumentTitle.js";
import { Header } from "./app/Header.js";
import { RouteContent } from "./app/RouteContent.js";
import { BookmarkProvider } from "./contexts/BookmarkContext.js";
import { useCaseData } from "./hooks/useCaseData.js";
import { state } from "./state.js";
import {
  loadBookmarksFromStorage,
  loadNotesFromStorage,
  saveBookmarksToStorage,
  saveNoteForEvidence,
} from "./storage.js";
export default function App() {
  console.log("App render"); //innerhalb App() aber außerhalb useEffect, wird bei jedem Rendern der App aufgerufen

  const [bookmarks, setBookmarks] = useState<string[]>(() => [
    ...state.bookmarks,
  ]);
  const [notes, setNotes] = useState<Record<string, string>>(() => ({
    ...state.notesStore,
  }));
  const { data, isLoading, error: dataError } = useCaseData();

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
