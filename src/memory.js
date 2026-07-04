/**
 * 记忆管理模块 - SQLite 持久化
 */
const Database = require('better-sqlite3');
const path = require('path');
const { config } = require('./config');

const dbPath = path.join(config.DATA_DIR, 'memory.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    tool_calls TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS costs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    cost_usd REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, created_at);
`);

function getContext(userId, limit = config.MAX_CONTEXT_MESSAGES) {
  const rows = db
    .prepare(
      `SELECT role, content, tool_calls
       FROM messages
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(userId, limit);

  const messages = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    const msg = { role: row.role, content: row.content };
    if (row.tool_calls) {
      msg.tool_calls = JSON.parse(row.tool_calls);
    }
    messages.push(msg);
  }
  return messages;
}

function addMessage(userId, role, content, toolCalls = null) {
  const toolCallsJson = toolCalls ? JSON.stringify(toolCalls) : null;
  db.prepare(
    'INSERT INTO messages (user_id, role, content, tool_calls) VALUES (?, ?, ?, ?)'
  ).run(userId, role, content, toolCallsJson);
}

function clearContext(userId) {
  db.prepare('DELETE FROM messages WHERE user_id = ?').run(userId);
}

function saveNote(userId, content) {
  db.prepare('INSERT INTO notes (user_id, content) VALUES (?, ?)').run(userId, content);
}

function getNotes(userId, limit = 10) {
  const rows = db
    .prepare(
      'SELECT content, created_at FROM notes WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
    )
    .all(userId, limit);
  return rows.map((r) => `[${r.created_at}] ${r.content}`);
}

function addCost(userId, inputTokens, outputTokens) {
  // 按 DeepSeek Chat 价格估算（input $0.14/M, output $0.28/M）
  const costUsd = (inputTokens * 0.14 + outputTokens * 0.28) / 1_000_000;
  db.prepare(
    'INSERT INTO costs (user_id, input_tokens, output_tokens, cost_usd) VALUES (?, ?, ?, ?)'
  ).run(userId, inputTokens, outputTokens, costUsd);
}

function getCosts(userId) {
  const today = new Date().toISOString().slice(0, 10);
  const todayRow = db
    .prepare(
      `SELECT COALESCE(SUM(input_tokens), 0) as input,
              COALESCE(SUM(output_tokens), 0) as output,
              COALESCE(SUM(cost_usd), 0) as cost
       FROM costs WHERE user_id = ? AND date(created_at) = date(?)`
    )
    .get(userId, today);
  const allRow = db
    .prepare(
      `SELECT COALESCE(SUM(input_tokens), 0) as input,
              COALESCE(SUM(output_tokens), 0) as output,
              COALESCE(SUM(cost_usd), 0) as cost
       FROM costs WHERE user_id = ?`
    )
    .get(userId);
  return { today: todayRow, allTime: allRow };
}

module.exports = { getContext, addMessage, clearContext, saveNote, getNotes, addCost, getCosts };
