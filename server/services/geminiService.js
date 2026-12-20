import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import pool from "../config/mysql.js";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Builds the schema text from MySQL itself
async function getSchema(database) {
  const [rows] = await pool.query(
    // Aliases fix the result names: MySQL 8 returns TABLE_NAME in
    // uppercase, but MySQL 5.7 and MariaDB return table_name in lowercase
    `SELECT table_name AS tableName, column_name AS columnName, data_type AS dataType
     FROM information_schema.columns
     WHERE table_schema = ?
     ORDER BY table_name, ordinal_position`,
    [database]
  );

  // Group the columns by table
  const tables = {};
  for (const row of rows) {
    const name = row.tableName;
    if (!tables[name]) tables[name] = [];
    tables[name].push(`${row.columnName} (${row.dataType})`);
  }

  // Turn it into text
  let text = "";
  for (const name in tables) {
    text += `Table: ${database}.${name}\nColumns: ${tables[name].join(", ")}\n\n`;
  }
  return text;
}

export async function generateSQL(question, database) {
  const schema = await getSchema(database);

  const prompt = `You are a MySQL expert.
Use only this schema:
${schema}

Rules:
- Write ONE MySQL SELECT query only.
- Do not use comments.
- Always write table names as database.table, exactly as shown in the schema.
- Return only the SQL, with no explanation and no markdown.

Question: ${question}`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
  } catch (error) {
    // Keep the real reason in the server log, send a clear one to the user
    console.log(`Gemini error (status ${error.status ?? "none"}): ${error.message}`);
    throw toAIServiceError(error);
  }

  // Empty when Gemini blocks the answer (e.g. safety filters) or returns nothing
  if (!response.text) {
    throw new AIServiceError(502, "The AI did not return a query. Try rephrasing your question.");
  }

  // Remove markdown fences if Gemini adds them anyway
  return response.text.replace(/```sql|```/gi, "").trim();
}

// An error from the AI service, with the HTTP status to send to the user.
export class AIServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "AIServiceError";
    this.status = status;
  }
}

// Turns an error from the Gemini library into an AIServiceError.
// error.status is Gemini's HTTP status; there is none if Gemini could not be reached.
export function toAIServiceError(error) {
  const status = error.status;

  // Wrong, missing or blocked API key: a problem with the server's setup
  if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(error.message))) {
    return new AIServiceError(
      500,
      "The AI service is not set up correctly on the server. Please contact the administrator."
    );
  }
  // Too many requests, or the free quota is used up
  if (status === 429) {
    return new AIServiceError(
      503,
      "The AI service is busy or out of quota. Please wait a minute and try again."
    );
  }
  // Gemini itself is having problems
  if (status >= 500) {
    return new AIServiceError(503, "The AI service is down right now. Please try again later.");
  }
  // No status: the request never reached Gemini (no internet, DNS, firewall)
  if (status === undefined) {
    return new AIServiceError(
      503,
      "The server cannot reach the AI service. Please try again later."
    );
  }
  // Anything else Gemini refused
  return new AIServiceError(502, "The AI service could not handle this question.");
}