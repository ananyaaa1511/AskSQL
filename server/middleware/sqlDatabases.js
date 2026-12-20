// Finds every database a SELECT query names.
//
// In MySQL a query can only reach a database by naming it in one of these places:
//   1. Where a table goes:   FROM db.table, JOIN db.table, ", db.table" in a FROM
//                            list, TABLE db.table
//   2. In a three-part name: db.table.column
//   3. Before a function:    db.function(...)
// A two-part name anywhere else, like "o.id" or "sales_dw.name" in the column list,
// is always table-or-alias.column, never a database. So aliases are never mistaken
// for databases, and an alias cannot be used to hide one either.
//
// Expects SQL that already passed validateSQL (no comments, quotes closed).

// Splits SQL into words, quoted text and single punctuation marks
function tokenize(sql) {
  const tokens = [];
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];

    if (/\s/.test(ch)) {
      i++;
    } else if (ch === "'" || ch === '"' || ch === "`") {
      // Quoted text, or a `quoted name`. A doubled quote is part of it.
      let j = i + 1;
      let value = "";
      while (j < sql.length) {
        if (sql[j] === ch && sql[j + 1] === ch) {
          value += ch;
          j += 2;
        } else if (sql[j] === ch) {
          break;
        } else {
          value += sql[j];
          j++;
        }
      }
      tokens.push(ch === "`" ? { type: "word", value, quoted: true } : { type: "text" });
      i = j + 1;
    } else if (/[\p{L}\p{N}_$]/u.test(ch)) {
      // A word: a keyword, a name, or a number
      let j = i;
      while (j < sql.length && /[\p{L}\p{N}_$]/u.test(sql[j])) j++;
      tokens.push({ type: "word", value: sql.slice(i, j), quoted: false });
      i = j;
    } else {
      tokens.push({ type: "punct", value: ch });
      i++;
    }
  }

  return tokens;
}

// Keywords after which a table name comes next
const TABLE_NEXT = ["from", "join", "straight_join", "table"];
// Keywords that end the FROM list (what follows is not a table)
const END_FROM = [
  "select", "where", "group", "having", "order", "limit", "window",
  "union", "except", "intersect", "into", "for",
];

export function findDatabaseNames(sql) {
  const tokens = tokenize(sql);
  const found = [];

  // One state per bracket level:
  //   "table" = a table name comes next
  //   "from"  = inside a FROM list, after a table (a comma starts the next table)
  //   "other" = anything else (column list, WHERE, ...)
  const states = ["other"];
  const top = () => states[states.length - 1];
  const setTop = (state) => (states[states.length - 1] = state);
  const isPunct = (token, value) => token && token.type === "punct" && token.value === value;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type === "punct") {
      if (token.value === "(") {
        // "FROM (" can hold a subquery or a list of tables
        states.push(top() === "table" ? "table" : "other");
      } else if (token.value === ")") {
        if (states.length > 1) states.pop();
        // "FROM (...)" is finished: an alias or the next table may follow
        if (top() === "table") setTop("from");
      } else if (token.value === "," && top() === "from") {
        setTop("table");
      }
      continue;
    }

    if (token.type !== "word") continue;

    const word = token.value.toLowerCase();
    if (!token.quoted && TABLE_NEXT.includes(word)) {
      setTop("table");
      continue;
    }
    if (!token.quoted && END_FROM.includes(word)) {
      setTop("other");
      continue;
    }
    if (!token.quoted && word === "lateral") {
      continue; // "FROM t, LATERAL (SELECT ...)": still waiting for the table
    }

    // A name, possibly dotted: a, a.b or a.b.c
    const parts = [token.value];
    let j = i + 1;
    while (isPunct(tokens[j], ".") && tokens[j + 1] && tokens[j + 1].type === "word") {
      parts.push(tokens[j + 1].value);
      j += 2;
    }
    i = j - 1;

    if (parts.length >= 3) {
      found.push(parts[0]); // db.table.column
    } else if (parts.length === 2 && isPunct(tokens[j], "(")) {
      found.push(parts[0]); // db.function(...)
    } else if (parts.length === 2 && top() === "table") {
      found.push(parts[0]); // FROM db.table
    }

    if (top() === "table") setTop("from");
  }

  return found;
}
