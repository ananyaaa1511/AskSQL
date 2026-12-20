// Blanks out everything inside quotes, so the checks below only look at real SQL.
//   SELECT * FROM t WHERE code = 'A#1'   ->   SELECT * FROM t WHERE code = ''
//   SELECT `my;col` FROM t               ->   SELECT `x` FROM t
// Text in '...' or "..." becomes '' / "", and names in `...` become `x`.
// Returns { masked } or { error } if the quotes cannot be read safely.
function maskQuoted(sql) {
  let masked = "";
  let i = 0;

  while (i < sql.length) {
    const quote = sql[i];

    if (quote !== "'" && quote !== '"' && quote !== "`") {
      masked += quote;
      i++;
      continue;
    }

    // Find the closing quote. A doubled quote ('' or "" or ``) is part of the text.
    let j = i + 1;
    let closed = false;
    while (j < sql.length) {
      if (sql[j] === quote && sql[j + 1] === quote) {
        j += 2;
      } else if (sql[j] === quote) {
        closed = true;
        break;
      } else if (sql[j] === "\\" && quote !== "`") {
        // MySQL may or may not treat \ as an escape, depending on its settings.
        // If we guessed wrong, we would read the end of the text in the wrong
        // place, and real SQL could hide inside what we think is text. So refuse.
        return { error: "Backslashes inside text are not allowed" };
      } else {
        j++;
      }
    }

    if (!closed) {
      return { error: "A quote is not closed" };
    }

    masked += quote === "`" ? "`x`" : quote + quote;
    i = j + 1;
  }

  return { masked };
}

// Returns { valid: true } or { valid: false, reason: "..." }
export function validateSQL(sql) {
  // 1. It must be text
  if (typeof sql !== "string" || sql.trim() === "") {
    return { valid: false, reason: "SQL is empty" };
  }

  // 2. Remove one trailing semicolon, e.g. "SELECT * FROM products;"
  const cleaned = sql.trim().replace(/;$/, "").trim();

  // 3. Blank out quoted text, so "#", "--", ";" or a word like "delete"
  //    inside text like 'A#1' or 'delete me' is not mistaken for SQL
  const { masked, error } = maskQuoted(cleaned);
  if (error) {
    return { valid: false, reason: error };
  }

  // 4. No more semicolons allowed (blocks multiple statements)
  if (masked.includes(";")) {
    return { valid: false, reason: "Only one statement is allowed" };
  }

  // 5. No comments (they can hide dangerous parts)
  if (masked.includes("--") || masked.includes("/*") || masked.includes("#")) {
    return { valid: false, reason: "Comments are not allowed" };
  }

  // 6. Must start with SELECT
  if (!/^select\s/i.test(masked)) {
    return { valid: false, reason: "Only SELECT queries are allowed" };
  }

  // 7. Block dangerous words anywhere in the query.
  // "replace" is not in the list: the REPLACE statement cannot appear in a
  // single statement that starts with SELECT, so here it can only be the
  // harmless REPLACE() text function.
  const blocked = [
    "insert", "update", "delete", "drop", "alter", "create",
    "truncate", "grant", "revoke", "outfile",
    "dumpfile", "load_file", "sleep", "benchmark", "into",
  ];
  const words = masked.toLowerCase().split(/[^a-z0-9_]+/);
  for (const word of blocked) {
    if (words.includes(word)) {
      return { valid: false, reason: `Word not allowed: ${word}` };
    }
  }

  return { valid: true };
}
