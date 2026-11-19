import express from "express";
import pool from "../config/mysql.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import { validateSQL } from "../middleware/sqlValidator.js";
import { generateSQL } from "../services/geminiService.js";
import QueryHistory from "../models/QueryHistory.js";
import { askLimiter } from "../middleware/rateLimiter.js";
const router = express.Router();
// Is this database one the app is allowed to use?
async function isAllowedDatabase(name) {
  const [rows] = await pool.query(
    `SELECT schema_name AS name
     FROM information_schema.schemata
     WHERE schema_name NOT IN ('information_schema', 'performance_schema', 'mysql', 'sys')`
  );
  return rows.some((row) => row.name === name);
}
// POST /api/query/run  (only for logged-in users)
router.post("/run", protect, async (req, res) => {
  try {
    const { sql } = req.body;

    // 1. Check the SQL is safe
    const check = validateSQL(sql);
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.reason });
    }

    // 2. Remove a trailing semicolon, then add a row limit
    const cleaned = sql.trim().replace(/;$/, "").trim();
    const limitedSql = `SELECT * FROM (${cleaned}) AS limited_result LIMIT 100`;

    // 3. Run it, stop after 5 seconds
    const [rows] = await pool.query({ sql: limitedSql, timeout: 5000 });

    res.json({ success: true, count: rows.length, rows });
  } catch (error) {
    console.log(error.message);
    res.status(400).json({ success: false, message: "Query failed" });
  }
});
// POST /api/query/ask  (only for logged-in users)
router.post("/ask", protect, askLimiter, async (req, res) => {
  try {
    const { question,database } = req.body;

    // 1. Check the question is real text
    if (!question || typeof question !== "string" || question.length > 300) {
      return res.status(400).json({
        success: false,
        message: "Question is required (max 300 characters)",
      });
    }
        // Only allow a real database from the list
    if (typeof database !== "string" || !(await isAllowedDatabase(database))) {
      return res.status(400).json({ success: false, message: "Invalid database" });
    }

    // 2. Ask Gemini for SQL
    const sql = await generateSQL(question,database);

    // 3. Never trust AI output: validate it
    const check = validateSQL(sql);
    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: "Generated SQL was rejected: " + check.reason,
        sql,
      });
    }

    // 4. Add a row limit, then run it with a timeout
    const cleaned = sql.trim().replace(/;$/, "").trim();
    const limitedSql = `SELECT * FROM (${cleaned}) AS limited_result LIMIT 100`;
    const [rows] = await pool.query({ sql: limitedSql, timeout: 5000 });

    // 5. Send back the SQL and the rows
        // 5. Save this question in the user's history
    await QueryHistory.create({
      user: req.userId,
      question: question,
      sql: sql,
      rowCount: rows.length,
    });

    // 6. Send back the SQL and the rows
    res.json({ success: true, sql, count: rows.length, rows });
  } catch (error) {
    console.log(error.message);
    res.status(400).json({ success: false, message: "Could not answer the question" });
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
    const [rows] = await pool.query(
      `SELECT schema_name AS name
       FROM information_schema.schemata
       WHERE schema_name NOT IN ('information_schema', 'performance_schema', 'mysql', 'sys')
       ORDER BY schema_name`
    );

    const databases = rows.map((row) => row.name);
    res.json({ success: true, databases });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: "Could not load databases" });
  }
});
export default router;