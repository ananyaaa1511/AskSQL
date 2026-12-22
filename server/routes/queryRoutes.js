import express from "express";
import pool from "../config/mysql.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import { validateSQL } from "../middleware/sqlValidator.js";
import { findDatabaseNames } from "../middleware/sqlDatabases.js";
import { generateSQL, AIServiceError } from "../services/geminiService.js";
import QueryHistory from "../models/QueryHistory.js";
import { askLimiter } from "../middleware/rateLimiter.js";
const router = express.Router();

const SYSTEM_DATABASES = ["information_schema", "performance_schema", "mysql", "sys"];
const MAX_ROWS = 100;

// Every database on the server, system ones included
async function getAllDatabases() {
  const [rows] = await pool.query(
    `SELECT schema_name AS name FROM information_schema.schemata ORDER BY schema_name`
  );
  return rows.map((row) => row.name);
}

// The databases users may pick (system ones hidden)
async function getUserDatabases() {
  const all = await getAllDatabases();
  return all.filter((name) => !SYSTEM_DATABASES.includes(name.toLowerCase()));
}

// Is this database one the app is allowed to use?
async function isAllowedDatabase(name) {
  if (typeof name !== "string") return false;
  const databases = await getUserDatabases();
  return databases.includes(name);
}

// Does the SQL use a database other than the selected one?
// findDatabaseNames only reads names in places where MySQL treats them as a
// database (FROM db.table, db.table.column, db.function()), so a table alias
// that happens to match a database name is not mistaken for one.
function usesOtherDatabase(sql, database) {
  const selected = database.toLowerCase();
  return findDatabaseNames(sql).some((name) => name.toLowerCase() !== selected);
}

// Gives every result column a unique name.
// A name used once stays as it is ("name"). A name used more than once,
// like "id" in a join, gets its table in front: "orders.id", "customers.id".
// If that is still not unique (e.g. two "COUNT(*)"), a number is added: "_2".
function uniqueColumnNames(fields) {
  const counts = {};
  for (const field of fields) {
    counts[field.name] = (counts[field.name] || 0) + 1;
  }

  const used = new Set();
  return fields.map((field) => {
    let name = field.name;
    if (counts[name] > 1 && field.table) {
      name = `${field.table}.${field.name}`;
    }
    let unique = name;
    for (let n = 2; used.has(unique); n++) {
      unique = `${name}_${n}`;
    }
    used.add(unique);
    return unique;
  });
}

// Lowers a LIMIT at the end of the query to at most MAX_ROWS.
// A LIMIT written in the query overrides sql_select_limit, so without this
// "LIMIT 1000000" would make MySQL send a million rows.
// Handles all three MySQL forms:
//   LIMIT 500            -> LIMIT 100
//   LIMIT 500 OFFSET 20  -> LIMIT 100 OFFSET 20
//   LIMIT 20, 500        -> LIMIT 20, 100   (offset, count)
// Only a LIMIT at the very end belongs to the whole query: one inside
// brackets, like "IN (SELECT ... LIMIT 5)", is followed by ")" and is left alone.
export function capLimit(sql) {
  const pattern = /\blimit\s+(\d+)(\s*,\s*(\d+)|\s+offset\s+(\d+))?\s*$/i;
  const match = sql.match(pattern);
  if (!match) return sql;

  const [, first, , countAfterComma, offset] = match;
  const cap = (n) => String(Math.min(Number(n), MAX_ROWS));

  let limit;
  if (countAfterComma !== undefined) {
    limit = `LIMIT ${first}, ${cap(countAfterComma)}`; // LIMIT offset, count
  } else if (offset !== undefined) {
    limit = `LIMIT ${cap(first)} OFFSET ${offset}`;
  } else {
    limit = `LIMIT ${cap(first)}`;
  }
  return sql.slice(0, match.index) + limit;
}

// Runs a SELECT inside the selected database and returns at most MAX_ROWS rows.
// sql_select_limit caps the rows MySQL sends back without wrapping the query
// in a subquery, so joins with repeated column names (like two "id"s) still work.
// capLimit lowers a large LIMIT written in the query, which would override it.
async function runSelect(sql, database) {
  const cleaned = capLimit(sql.trim().replace(/;$/, "").trim());
  const connection = await pool.getConnection();
  try {
    await connection.query("USE ??", [database]);
    await connection.query("SET SESSION sql_select_limit = ?", [MAX_ROWS]);
    // rowsAsArray: each row comes back as a list of values, so columns with
    // the same name cannot overwrite each other (which happens with objects)
    const [rows, fields] = await connection.query({
      sql: cleaned,
      timeout: 5000,
      rowsAsArray: true,
    });

    // Turn each row back into an object, using the unique column names.
    // slice is a last safety net in case a LIMIT form was not recognised.
    const names = uniqueColumnNames(fields);
    return rows.slice(0, MAX_ROWS).map((values) => {
      const row = {};
      names.forEach((name, i) => {
        row[name] = values[i];
      });
      return row;
    });
  } finally {
    try {
      // Put the connection back the way it was before returning it to the pool
      await connection.query("SET SESSION sql_select_limit = DEFAULT");
      connection.release();
    } catch {
      // The connection is broken (for example after a timeout): throw it away
      connection.destroy();
    }
  }
}

// Validates the SQL and checks it stays inside the selected database.
// Returns null if it is fine, otherwise the reason it was rejected.
async function checkQuery(sql, database) {
  const check = validateSQL(sql);
  if (!check.valid) return check.reason;
  if (usesOtherDatabase(sql, database)) {
    return "Query uses a database other than the selected one";
  }
  return null;
}

// POST /api/query/run  (only for logged-in users, same rate limit as /ask)
router.post("/run", protect, askLimiter, async (req, res) => {
  try {
    const { sql, database } = req.body;

    // 1. Only allow a real database from the list
    if (!(await isAllowedDatabase(database))) {
      return res.status(400).json({ success: false, message: "Invalid database" });
    }

    // 2. Check the SQL is safe and stays in that database
    const problem = await checkQuery(sql, database);
    if (problem) {
      return res.status(400).json({ success: false, message: problem });
    }

    // 3. Run it with a row limit, stop after 5 seconds
    const rows = await runSelect(sql, database);

    res.json({ success: true, count: rows.length, rows });
  } catch (error) {
    console.log(error.message);
    res.status(400).json({ success: false, message: "Query failed" });
  }
});

// POST /api/query/ask  (only for logged-in users)
router.post("/ask", protect, askLimiter, async (req, res) => {
  try {
    const { question, database } = req.body;

    // 1. Check the question is real text
    if (!question || typeof question !== "string" || question.length > 300) {
      return res.status(400).json({
        success: false,
        message: "Question is required (max 300 characters)",
      });
    }

    // 2. Only allow a real database from the list
    if (!(await isAllowedDatabase(database))) {
      return res.status(400).json({ success: false, message: "Invalid database" });
    }

    // 3. Ask Gemini for SQL
    const sql = await generateSQL(question, database);

    // 4. Never trust AI output: validate it
    const problem = await checkQuery(sql, database);
    if (problem) {
      return res.status(400).json({
        success: false,
        message: "Generated SQL was rejected: " + problem,
        sql,
      });
    }

    // 5. Run it with a row limit and a timeout.
    // If MySQL refuses it, say so and show the SQL, so the user can rephrase.
    let rows;
    try {
      rows = await runSelect(sql, database);
    } catch (error) {
      console.log("Generated SQL failed: " + error.message);
      return res.status(400).json({
        success: false,
        message: "The generated SQL could not be run. Try rephrasing your question.",
        sql,
      });
    }

    // 6. Save this question in the user's history.
    // If saving fails, the user still gets their answer.
    try {
      await QueryHistory.create({
        user: req.userId,
        question: question,
        database: database,
        sql: sql,
        rowCount: rows.length,
      });
    } catch (error) {
      console.log("Could not save history: " + error.message);
    }

    // 7. Send back the SQL and the rows
    res.json({ success: true, sql, count: rows.length, rows });
  } catch (error) {
    // The AI service failed: send its status (500/502/503) and clear message
    if (error instanceof AIServiceError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    // Anything else is a problem on our server (e.g. MySQL is down), not the user's request
    console.log(error.message);
    res.status(500).json({ success: false, message: "Something went wrong on the server. Please try again." });
  }
});

// GET /api/query/history  (only for logged-in users)
router.get("/history", protect, async (req, res) => {
  try {
    // Only this user's entries, newest first, at most 50
    const history = await QueryHistory.find({ user: req.userId })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: history.length, history });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: "Could not load history" });
  }
});

// GET /api/query/databases  (only for logged-in users)
router.get("/databases", protect, async (req, res) => {
  try {
    const databases = await getUserDatabases();
    res.json({ success: true, databases });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: "Could not load databases" });
  }
});

export default router;
