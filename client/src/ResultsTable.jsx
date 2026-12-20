const MAX_ROWS = 100; // the server never returns more than this

// Dates come from the server as text like "2025-01-11T18:30:00.000Z"
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const NUMBER = /^-?\d+(\.\d+)?$/;

// Shows a value in a readable way (dates in local time, long text as is)
function formatValue(value) {
  if (typeof value === "string" && ISO_DATE.test(value)) {
    const date = new Date(value);
    const midnight = date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0;
    return midnight ? date.toLocaleDateString() : date.toLocaleString();
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isNumber(value) {
  return typeof value === "number" || (typeof value === "string" && NUMBER.test(value));
}

function ResultsTable({ rows }) {
  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 px-6 py-10 text-center">
        <p className="text-slate-700 font-medium">No rows found</p>
        <p className="text-sm text-slate-500 mt-1">
          The query ran, but nothing matched. Try asking in a different way.
        </p>
      </div>
    );
  }

  const columns = Object.keys(rows[0]);
  // Right-align a column when every value in it is a number
  const numeric = Object.fromEntries(
    columns.map((column) => [
      column,
      rows.every((row) => row[column] === null || isNumber(row[column])),
    ])
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">Results</h3>
        <p className="text-xs text-slate-500">
          {rows.length} {rows.length === 1 ? "row" : "rows"}
          {rows.length >= MAX_ROWS && ` · limit is ${MAX_ROWS}, there may be more`}
        </p>
      </div>

      <div className="overflow-auto max-h-[28rem]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 z-10">
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  className={
                    "px-4 py-2.5 font-semibold text-slate-600 whitespace-nowrap border-b border-slate-200 " +
                    (numeric[column] ? "text-right" : "text-left")
                  }
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="odd:bg-white even:bg-slate-50/60 hover:bg-blue-50/50">
                {columns.map((column) => {
                  const value = row[column];
                  return (
                    <td
                      key={column}
                      className={
                        "px-4 py-2 border-b border-slate-100 whitespace-nowrap max-w-xs truncate " +
                        (numeric[column] ? "text-right tabular-nums" : "text-left")
                      }
                      title={value === null ? "" : formatValue(value)}
                    >
                      {value === null ? (
                        <span className="text-slate-400 italic">NULL</span>
                      ) : (
                        formatValue(value)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ResultsTable;
