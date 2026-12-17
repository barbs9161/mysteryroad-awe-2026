import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Panel } from "../../components/Panel.js";
import { useBookmarks } from "../../contexts/BookmarkContext.js";
import type { Evidence, Person } from "../../types.js";
import type { ClientMessage, ServerMessage } from "../../shared/protocol.js";

const HYPOTHESIS_STORAGE_KEY = "remotion_hypothesis";

export type WorkspaceViewProps = {
  evidence: Evidence[];
  people: Person[];
  notes: Record<string, string>;
};

export function WorkspaceView({ evidence, people, notes }: WorkspaceViewProps) {
  const { bookmarks } = useBookmarks();
  const [hypothesisSaved, setHypothesisSaved] = useState(false);
  const [suspectId, setSuspectId] = useState("");
  const [nature, setNature] = useState("");
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [confidence, setConfidence] = useState("50");
  const [explanation, setExplanation] = useState("");
  const [alternative, setAlternative] = useState("");
  const bookmarkedEvidence = evidence.filter((item) =>
    bookmarks.includes(item.id),
  );
  const evidenceWithNotes = evidence.filter((item) => notes[item.id]);
  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "disconnected" | "error"
  >("connecting");
  const [serverMessage, setServerMessage] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [connectedNames, setConnectedNames] = useState<string[]>([]);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:3001");

    socket.addEventListener("open", () => {
      console.log("open");
      setConnectionStatus("connected");
      const message: ClientMessage = { type: "request-state" };
      socket.send(JSON.stringify(message));
    });

    socket.addEventListener("message", (event) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(event.data));
      } catch (error) {
        console.error("Could not parse server message as JSON:", error);
        return;
      }
      if (!isServerMessage(parsed)) {
        console.error("Received an invalid server message:", parsed);
        return;
      }
      console.log("message", parsed);
      switch (parsed.type) {
        case "welcome":
          setDisplayName(parsed.name);
          break;
        case "presence-updated":
          setConnectedNames(parsed.names);
          break;
        case "workspace-state":
        case "bookmarks-updated":
          console.log("Bookmark state message received:", parsed.bookmarks);
          break;
      }
    });

    socket.addEventListener("close", () => {
      console.log("close");
      setConnectionStatus("disconnected");
    });

    socket.addEventListener("error", (event) => {
      console.error("error", event);
      setConnectionStatus("error");
    });

    return () => {
      socket.close();
    };
  }, []);

  function isServerMessage(value: unknown): value is ServerMessage {
    if (typeof value !== "object" || value === null || !("type" in value)) {
      return false;
    }

    switch (value.type) {
      case "welcome":
        return "name" in value && typeof value.name === "string";
      case "workspace-state":
      case "bookmarks-updated":
        return (
          "bookmarks" in value &&
          Array.isArray(value.bookmarks) &&
          value.bookmarks.every((item) => typeof item === "string")
        );
      case "presence-updated":
        return (
          "names" in value &&
          Array.isArray(value.names) &&
          value.names.every((item) => typeof item === "string")
        );
      default:
        return false;
    }
  }

  function saveHypothesis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = {
      suspectId,
      nature,
      evidenceIds: selectedEvidenceIds,
      confidence,
      explanation,
      alternative,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(HYPOTHESIS_STORAGE_KEY, JSON.stringify(draft));
    setHypothesisSaved(true);
  }

  return (
    <main className="app-main react-route-content">
      <section className="react-view" aria-labelledby="workspace-title">
        <h2 id="workspace-title">Investigator Workspace</h2>
        <Panel title="WebSocket demo">
          <p>
            Connection: <strong>{connectionStatus}</strong>
          </p>
          <p>Server reply: {serverMessage || "No reply received yet."}</p>
          <p>
            Your name: <strong>{displayName || "Waiting for server..."}</strong>
          </p>
          <p>Connected investigators:</p>
          <ul>
            {connectedNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </Panel>
        <div className="workspace-grid">
          <Panel title="Bookmarked Evidence">
            {bookmarkedEvidence.length === 0 ? (
              <p>No bookmarked evidence yet.</p>
            ) : (
              bookmarkedEvidence.map((item) => (
                <div className="mini-list-item" key={item.id}>
                  <strong>{item.id}</strong> — {item.title}{" "}
                  <Link className="btn btn-small btn-secondary" to="/evidence">
                    Open
                  </Link>
                </div>
              ))
            )}
          </Panel>

          <Panel title="Personal Notes">
            <p className="hint-text">
              Notes are attached to evidence items from the Evidence view.
            </p>
            {evidenceWithNotes.length === 0 ? (
              <p>No notes yet.</p>
            ) : (
              evidenceWithNotes.map((item) => (
                <div className="mini-list-item" key={item.id}>
                  <strong>{item.id}</strong> — {item.title}
                  <div>{notes[item.id]}</div>
                </div>
              ))
            )}
          </Panel>
        </div>

        <Panel title="Hypothesis Draft">
          <form onSubmit={saveHypothesis}>
            <div className="form-row">
              <label htmlFor="react-hyp-suspect">
                Suspected responsible person
              </label>
              <select
                id="react-hyp-suspect"
                name="suspect"
                value={suspectId}
                onChange={(event) => setSuspectId(event.target.value)}
              >
                <option value="">Select a person...</option>
                {people.map((person) => (
                  <option value={person.id} key={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label htmlFor="react-hyp-nature">
                Accidental or deliberate incident
              </label>
              <select
                id="react-hyp-nature"
                name="nature"
                value={nature}
                onChange={(event) => setNature(event.target.value)}
              >
                <option value="">Select...</option>
                <option value="accidental">Accidental</option>
                <option value="deliberate">Deliberate</option>
                <option value="unclear">Unclear</option>
              </select>
            </div>
            <div className="form-row">
              <label htmlFor="react-hyp-evidence">
                Selected supporting evidence
              </label>
              <select
                id="react-hyp-evidence"
                name="evidence"
                multiple
                size={6}
                value={selectedEvidenceIds}
                onChange={(event) =>
                  setSelectedEvidenceIds(
                    Array.from(
                      event.target.selectedOptions,
                      (option) => option.value,
                    ),
                  )
                }
              >
                {evidence.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.id} - {item.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label htmlFor="react-hyp-confidence">Confidence (0-100)</label>
              <input
                id="react-hyp-confidence"
                name="confidence"
                type="range"
                min="0"
                max="100"
                value={confidence}
                onChange={(event) => setConfidence(event.target.value)}
              />
              <output htmlFor="react-hyp-confidence">{confidence}</output>
            </div>
            <div className="form-row">
              <label htmlFor="react-hyp-explanation">Written explanation</label>
              <textarea
                id="react-hyp-explanation"
                name="explanation"
                rows={4}
                placeholder="Explain your reasoning..."
                value={explanation}
                onChange={(event) => setExplanation(event.target.value)}
              />
            </div>
            <div className="form-row">
              <label htmlFor="react-hyp-alternative">
                Alternative explanation
              </label>
              <textarea
                id="react-hyp-alternative"
                name="alternative"
                rows={3}
                placeholder="What else could explain the evidence?"
                value={alternative}
                onChange={(event) => setAlternative(event.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Save hypothesis draft
            </button>
            {hypothesisSaved && <span className="saved-msg">Saved</span>}
          </form>
        </Panel>
      </section>
    </main>
  );
}
