import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import pool from "../config/mysql.js";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Builds the schema text from MySQL itself
async function getSchema(database) {
  const [rows] = await pool.query(
    `SELECT table_name, column_name, data_type, column_key
     FROM information_schema.columns
     WHERE table_schema = ?
     ORDER BY table_name, ordinal_position`,
    [database]
  );

  // Group the columns by table
  const tables = {};
  for (const row of rows) {
    const name = row.TABLE_NAME;
    if (!tables[name]) tables[name] = [];
    tables[name].push(`${row.COLUMN_NAME} (${row.DATA_TYPE})`);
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

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });

  // Remove markdown fences if Gemini adds them anyway
  return response.text.replace(/```sql|```/gi, "").trim();
}