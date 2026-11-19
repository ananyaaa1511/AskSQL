import { useState, useEffect } from "react";

function Sidebar({ selectedDb, onSelect }) {
  const [databases, setDatabases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load the list once, when the sidebar first appears
  useEffect(() => {
    async function loadDatabases() {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch("http://localhost:5000/api/query/databases", {
          headers: { Authorization: "Bearer " + token },
        });
        const data = await response.json();

        if (!data.success) {
          setError(data.message);
          return;
        }

        setDatabases(data.databases);

        // Select the first database automatically
        if (!selectedDb && data.databases.length > 0) {
          onSelect(data.databases[0]);
        }
      } catch (err) {
        setError("Cannot reach the server");
      } finally {
        setLoading(false);
      }
    }

    loadDatabases();
  }, []);

  return (
    <div className="w-56 min-h-screen bg-white border-r p-4">
      <h2 className="font-bold mb-3">Databases</h2>

      {loading && <p className="text-sm text-gray-500">Loading...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <ul>
        {databases.map((name) => (
          <li
            key={name}
            onClick={() => onSelect(name)}
            className={
              "cursor-pointer px-2 py-1 rounded text-sm " +
              (name === selectedDb
                ? "bg-blue-600 text-white"
                : "hover:bg-gray-100")
            }
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Sidebar;