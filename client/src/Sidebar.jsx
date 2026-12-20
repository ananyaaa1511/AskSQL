import { DatabaseIcon, ClockIcon, LogoutIcon } from "./icons";

// The left column: databases, recent questions, and the logged-in user.
// It only shows what Ask gives it; Ask loads the data.
function Sidebar({
  databases,
  databasesLoading,
  databasesError,
  selectedDb,
  onSelectDb,
  history,
  onPickHistory,
  user,
  onLogout,
}) {
  return (
    <aside className="w-full md:w-64 md:h-screen md:sticky md:top-0 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
      {/* App name */}
      <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
          A
        </div>
        <span className="text-lg font-semibold text-slate-900">AskSQL</span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 max-h-44 md:max-h-none">
        {/* Databases */}
        <section>
          <h2 className="px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Databases
          </h2>

          {databasesLoading && (
            <div className="space-y-2 px-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-7 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          )}
          {databasesError && (
            <p className="px-2 text-sm text-red-600">{databasesError}</p>
          )}
          {!databasesLoading && !databasesError && databases.length === 0 && (
            <p className="px-2 text-sm text-slate-500">No databases available.</p>
          )}

          <ul className="space-y-0.5">
            {databases.map((name) => {
              const active = name === selectedDb;
              return (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => onSelectDb(name)}
                    className={
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left transition-colors " +
                      (active
                        ? "bg-blue-50 text-blue-700 font-medium"
                        : "text-slate-700 hover:bg-slate-100")
                    }
                  >
                    <DatabaseIcon className={active ? "text-blue-600" : "text-slate-400"} />
                    <span className="truncate">{name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Recent questions */}
        <section>
          <h2 className="px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recent questions
          </h2>
          {history.length === 0 ? (
            <p className="px-2 text-sm text-slate-400">Your questions will appear here.</p>
          ) : (
            <ul className="space-y-0.5">
              {history.map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    onClick={() => onPickHistory(item)}
                    title={item.question}
                    className="w-full flex items-start gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-100 transition-colors"
                  >
                    <ClockIcon className="text-slate-400 mt-0.5" />
                    <span className="min-w-0">
                      <span className="block text-sm text-slate-700 truncate">{item.question}</span>
                      {item.database && (
                        <span className="block text-xs text-slate-400 truncate">{item.database}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Logged-in user */}
      <div className="border-t border-slate-200 px-4 py-3 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-sm font-semibold shrink-0">
          {user ? user.name.charAt(0).toUpperCase() : "?"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-900 truncate">{user ? user.name : " "}</p>
          <p className="text-xs text-slate-500 truncate">{user ? user.email : " "}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Log out"
          className="p-2 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogoutIcon />
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
