# AskSQL

Ask questions about your MySQL data in plain English. AskSQL uses Google Gemini to write the SQL, runs it, and shows you the query and the results.

## Features

- Sign up and log in
- Choose a MySQL database and ask a question about it
- See the generated SQL and the results in a table
- Each user has their own question history
- Only single `SELECT` queries on the selected database are run, with at most 100 rows

## Built with

- **Client:** React, Vite, Tailwind CSS
- **Server:** Node.js, Express
- **Databases:** MongoDB (users and history), MySQL (the data you ask about)
- **AI:** Google Gemini

## Setup

You need Node.js, MongoDB, MySQL and a [Gemini API key](https://aistudio.google.com/apikey).

### 1. Server

Create `server/.env`:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/asksql
JWT_SECRET=use_a_long_random_text

MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=your_mysql_user
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=your_database

GEMINI_API_KEY=your_gemini_key
```

Use a MySQL user that can only read (`SELECT`), and only on the databases you want to share. Every user who signs up can query all the databases this MySQL user can read.

```bash
cd server
npm install
npm start
```

### 2. Client

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173, sign up, and ask a question.

## Project structure

```
client/   React website
server/   Express API
  routes/       login, signup and query routes
  middleware/   login check, request limits, SQL safety checks
  services/     Gemini
  models/       users and question history
```
