import { useState,useEffect } from "react";
import Editor from "@monaco-editor/react";
import Sidebar from "./Sidebar";
function Ask({onLogout}) {
  const [question, setQuestion] = useState("");
  const [sql, setSql] = useState("");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
    const [selectedDb, setSelectedDb] = useState("");
    async function loadHistory() {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:5000/api/query/history", {
        headers: { Authorization: "Bearer " + token },
      });
      const data = await response.json();
      if (data.success) {
        setHistory(data.history);
      }
    } catch (error) {
      console.log("Could not load history");
    }
  }

  // Load history once, when the page first appears
  useEffect(() => {
    loadHistory();
  }, []);
  function handleLogout() {
    localStorage.removeItem("token"); // forget the token
    onLogout(); // tell App to show the Login page
  }
  async function handleAsk(e) {
    e.preventDefault();
    setMessage("");
    setSql("");
    setRows([]);
    setLoading(true);
    try {
      // Read the saved token and send it with the request
      const token = localStorage.getItem("token");

      const response = await fetch("http://localhost:5000/api/query/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ question }),
      });

      const data = await response.json();

      if (!data.success) {
        setMessage(data.message);
        return;
      }

      setSql(data.sql);
      setRows(data.rows);
      setMessage("Rows returned: " + data.count);
            loadHistory();
    } catch (error) {
      setMessage("Cannot reach the server");
    }
    finally {
      setLoading(false);
    }
  }

  return (
      <div className="min-h-screen bg-gray-100 flex">
      <Sidebar selectedDb={selectedDb} onSelect={setSelectedDb} />
      <div className="flex-1 p-8">
      <div className="max-w-2xl mx-auto bg-white p-6 rounded shadow">
                <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">Ask your data</h1>
          <button
            onClick={handleLogout}
            className="text-sm text-gray-600 hover:text-red-600"
          >
            Log out
          </button>
        </div>

        <form onSubmit={handleAsk}>
          <input
            type="text"
            placeholder="e.g. show products costing more than 1000"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full border p-2 rounded mb-4"
          />
                    <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
          >
            {loading ? "Generating..." : "Generate SQL"}
          </button>
        </form>

        {message && <p className="mt-4 text-sm">{message}</p>}

                {sql && (
          <div className="mt-4 border rounded overflow-hidden">
            <Editor
              height="160px"
              language="sql"
              theme="vs-dark"
              value={sql}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        )}

        {rows.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm border">
              <thead className="bg-gray-200">
                <tr>
                  {Object.keys(rows[0]).map((column) => (
                    <th key={column} className="border p-2 text-left">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    {Object.values(row).map((value, i) => (
                      <td key={i} className="border p-2">
                        {String(value)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {history.length > 0 && (
          <div className="mt-6">
            <h2 className="font-bold mb-2">Your recent questions</h2>
            <ul className="text-sm">
              {history.map((item) => (
                <li
                  key={item._id}
                  onClick={() => setQuestion(item.question)}
                  className="cursor-pointer border-b py-1 hover:text-blue-600"
                >
                  {item.question}
                </li>
              ))}
            </ul>
          </div>
        )}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

export default Ask;