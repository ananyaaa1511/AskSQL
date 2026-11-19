// Returns { valid: true } or { valid: false, reason: "..." }
export function validateSQL(sql) {
  // 1. It must be text
  if (typeof sql !== "string" || sql.trim() === "") {
    return { valid: false, reason: "SQL is empty" };
  }

  // 2. Remove one trailing semicolon, e.g. "SELECT * FROM products;"
  const cleaned = sql.trim().replace(/;$/, "").trim();

  // 3. No more semicolons allowed (blocks multiple statements)
  if (cleaned.includes(";")) {
    return { valid: false, reason: "Only one statement is allowed" };
  }

  // 4. No comments (they can hide dangerous parts)
  if (cleaned.includes("--") || cleaned.includes("/*") || cleaned.includes("#")) {
    return { valid: false, reason: "Comments are not allowed" };
  }

  // 5. Must start with SELECT
  if (!/^select\s/i.test(cleaned)) {
    return { valid: false, reason: "Only SELECT queries are allowed" };
  }

  // 6. Block dangerous words anywhere in the query
  const blocked = [
    "insert", "update", "delete", "drop", "alter", "create",
    "truncate", "replace", "grant", "revoke", "outfile",
    "dumpfile", "load_file", "sleep", "benchmark", "into",
  ];
  const words = cleaned.toLowerCase().split(/[^a-z0-9_]+/);
  for (const word of blocked) {
    if (words.includes(word)) {
      return { valid: false, reason: `Word not allowed: ${word}` };
    }
  }

  return { valid: true };
}