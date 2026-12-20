import { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import Sidebar from "./Sidebar";
import ResultsTable from "./ResultsTable";
import { apiFetch } from "./api";
import { SendIcon, AlertIcon, DatabaseIcon, SparkIcon } from "./icons";

const API = "http://localhost:5000/api";
const MAX_QUESTION = 300; // same limit as the server

const EXAMPLES = [
  "Show the first 10 rows",
  "How many records are there in total?",
  "Show the 5 most recent entries",
];

// Small helpers that only fetch; the caller decides what to do with the data
async function fetchJson(path) {
  const response = await apiFetch(API + path);
  return response.json();
}

function Ask({ onLogout }) {
  const [question, setQuestion] = useState("");
  const [selectedDb, setSelectedDb] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { sql, rows }
  const [error, setError] = useState(null); // { message, sql }

  const [databases, setDatabases] = useState([]);
  const [databasesLoading, setDatabasesLoading] = useState(true);
  const [databasesError, setDatabasesError] = useState("");
  const [history, setHistory] = useState([]);
  const [user, setUser] = useState(null);

  const inputRef = useRef(null);
  const latestAsk = useRef(0); // number of the newest request; older answers are ignored

  function refreshHistory() {
    fetchJson("/query/history")
      .then((data) => data.success && setHistory(data.history))
      .catch(() => {}); // history is optional: the page works without it
  }

  // Load the databases, history and user once, when the page first appears
  useEffect(() => {
    fetchJson("/query/databases")
      .then((data) => {
        if (!data.success) {
          setDatabasesError(data.message);
          return;
        }
        setDatabases(data.databases);
        // Select the first database automatically
        setSelectedDb((current) => current || data.databases[0] || "");
      })
      .catch(() => setDatabasesError("Cannot reach the server"))
      .finally(() => setDatabasesLoading(false));

    fetchJson("/query/history")
      .then((data) => data.success && setHistory(data.history))
      .catch(() => {});

    fetchJson("/auth/me")
      .then((data) => data.success && setUser(data.user))
      .catch(() => {});
  }, []);

  function handleLogout() {
    localStorage.removeItem("token"); // forget the token
    onLogout(); // tell App to show the Login page
  }

  // Switch database and clear what belongs to the old one.
  // The typed question stays, so it can be asked again on the new database.
  function changeDatabase(name) {
    if (name === selectedDb) return;
    latestAsk.current++; // an answer still on its way is for the old database
    setSelectedDb(name);
    setResult(null);
    setError(null);
    setLoading(false);
  }

  function pickHistory(item) {
    setQuestion(item.question);
    // Switch back to the database it was asked about.
    // Old entries have no database: keep the current one.
    if (item.database) changeDatabase(item.database);
    inputRef.current?.focus();
  }

  async function handleAsk(e) {
    e?.preventDefault();
    if (loading || !question.trim()) return;
    if (!selectedDb) {
      setError({ message: "Please select a database first." });
      return;
    }

    const askNumber = ++latestAsk.current;
    const isLatest = () => askNumber === latestAsk.current;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await apiFetch(API + "/query/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim(), database: selectedDb }),
      });
      const data = await response.json();

      // The server saved the question even if the user has switched database since
      if (data.success) refreshHistory();
      if (!isLatest()) return;

      if (!data.success) {
        setError({ message: data.message, sql: data.sql });
        return;
      }

      setResult({ sql: data.sql, rows: data.rows });
    } catch {
      if (isLatest()) setError({ message: "Cannot reach the server. Is it running?" });
    } finally {
      if (isLatest()) setLoading(false);
    }
  }

  // Enter sends the question; Shift+Enter adds a new line
  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAsk();
    }
  }

  const canAsk = !loading && selectedDb && question.trim().length > 0;
  const shownSql = result?.sql || error?.sql;
  // Editor height follows the SQL: 3 to 12 lines
  const sqlLines = shownSql ? Math.min(Math.max(shownSql.split("\n").length, 3), 12) : 3;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <Sidebar
        databases={databases}
        databasesLoading={databasesLoading}
        databasesError={databasesError}
        selectedDb={selectedDb}
        onSelectDb={changeDatabase}
        history={history}
        onPickHistory={pickHistory}
        user={user}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 px-4 py-6 md:px-10 md:py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Ask your data</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Ask a question in plain English and get the SQL and the results.
              </p>
            </div>
            {selectedDb && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-sm font-medium">
                <DatabaseIcon />
                {selectedDb}
              </span>
            )}
          </header>

          {/* Question box */}
          <form
            onSubmit={handleAsk}
            className="bg-white rounded-xl border border-slate-200 shadow-sm focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100 transition"
          >
            <textarea
              ref={inputRef}
              rows={3}
              maxLength={MAX_QUESTION}
              placeholder={
                selectedDb
                  ? `Ask a question about ${selectedDb}…  e.g. show products costing more than 1000`
                  : "Select a database on the left to start"
              }
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full resize-none rounded-t-xl px-4 pt-4 pb-2 text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-3 px-4 pb-3">
              <span className="text-xs text-slate-400">
                <kbd className="font-sans">Enter</kbd> to ask · <kbd className="font-sans">Shift + Enter</kbd> for a new line
                <span className="ml-2">
                  {question.length}/{MAX_QUESTION}
                </span>
              </span>
              <button
                type="submit"
                disabled={!canAsk}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    Ask
                    <SendIcon />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Before the first question: some ideas */}
          {!loading && !result && !error && (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 px-6 py-8 text-center">
              <div className="w-10 h-10 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <SparkIcon />
              </div>
              <p className="mt-3 font-medium text-slate-800">Not sure what to ask?</p>
              <p className="text-sm text-slate-500">Click an example to start, or pick a recent question.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setQuestion(example);
                      inputRef.current?.focus();
                    }}
                    className="px-3 py-1.5 rounded-full border border-slate-200 text-sm text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Waiting for the answer */}
          {loading && (
            <div className="space-y-4" aria-live="polite">
              <div className="h-28 rounded-xl bg-slate-200/70 animate-pulse" />
              <div className="h-64 rounded-xl bg-slate-200/50 animate-pulse" />
            </div>
          )}

          {/* Something went wrong */}
          {error && (
            <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800" role="alert">
              <AlertIcon className="mt-0.5 text-red-500" />
              <p className="text-sm">{error.message}</p>
            </div>
          )}

          {/* The SQL (also shown when the server rejected it) */}
          {shownSql && !loading && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  {result ? "Generated SQL" : "SQL that was not run"}
                </h3>
              </div>
              <Editor
                height={sqlLines * 20 + 24}
                language="sql"
                theme="vs-dark"
                value={shownSql}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 14,
                  lineHeight: 20,
                  wordWrap: "on",
                  scrollBeyondLastLine: false,
                  renderLineHighlight: "none",
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>
          )}

          {/* The rows */}
          {result && !loading && <ResultsTable rows={result.rows} />}
        </div>
      </main>
    </div>
  );
}

export default Ask;
