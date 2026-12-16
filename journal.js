const express = require('express');
const { createHash, randomBytes } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const mysql = require('mysql2/promise');
const { ca } = require('aws-ssl-profiles');

const router = express.Router();
const pool = process.env.JAWSDB_URL && mysql.createPool({
  uri: process.env.JAWSDB_URL,
  ssl: { ca, verifyIdentity: true, rejectUnauthorized: true },
  charset: 'utf8mb4',
  timezone: 'Z',
  connectionLimit: 4,
  queueLimit: 40,
  connectTimeout: 6000,
  idleTimeout: 30000,
  maxIdle: 2
});

async function createTables() {
  await pool.query(`CREATE TABLE IF NOT EXISTS journal_likes (
    visitor BINARY(32) PRIMARY KEY
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS journal_comments (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    visitor BINARY(32) NOT NULL,
    request_id BINARY(16) NOT NULL,
    nickname VARCHAR(24) NOT NULL,
    message VARCHAR(500) NOT NULL,
    created_at DATETIME NOT NULL,
    UNIQUE KEY submission (visitor, request_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

const limitWrites = rateLimit({
  windowMs: 60000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: req => req.method === 'GET' || req.method === 'HEAD',
  message: { error: '操作太频繁，请稍后再试。' }
});
let ready;
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (!pool) return res.status(503).json({ error: '互动功能暂时不可用。' });
  if (req.get('X-Journal') !== '1' || (req.get('Sec-Fetch-Site') && req.get('Sec-Fetch-Site') !== 'same-origin')) {
    return res.sendStatus(403);
  }
  next();
});
router.use(limitWrites, express.json({ limit: '8kb' }));
router.use(async (req, res, next) => {
  // Only a digest is stored. A comment ID alone never authorizes deletion.
  const cookieName = req.secure ? '__Host-atlas' : 'atlas';
  const cookies = (req.headers.cookie || '').split(/;\s*/);
  let token = cookies.find(pair => pair.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!/^[a-f0-9]{64}$/.test(token || '')) {
    if (req.method !== 'GET') return res.status(403).json({ error: '请启用 Cookie 并刷新页面。' });
    token = randomBytes(32).toString('hex');
    res.cookie(cookieName, token, {
      secure: req.secure, httpOnly: true, sameSite: 'lax', path: '/', maxAge: 31536000000
    });
  }
  req.visitor = createHash('sha256').update(token).digest();
  ready ??= createTables().catch(error => {
    ready = undefined;
    throw error;
  });
  await ready;
  next();
});

async function likes(visitor) {
  const [[row]] = await pool.execute(
    'SELECT COUNT(*) AS total, COUNT(CASE WHEN visitor = ? THEN 1 END) AS liked FROM journal_likes',
    [visitor]
  );
  return { likes: row.total, liked: Boolean(row.liked) };
}

router.get('/', async (req, res) => {
  const [[counts]] = await pool.query('SELECT COUNT(*) AS total FROM journal_comments');
  res.json({ ...await likes(req.visitor), comments: counts.total });
});

router.put('/like', async (req, res) => {
  if (typeof req.body?.liked !== 'boolean') return res.sendStatus(400);
  const sql = req.body.liked
    ? 'INSERT INTO journal_likes (visitor) VALUES (?) ON DUPLICATE KEY UPDATE visitor = visitor'
    : 'DELETE FROM journal_likes WHERE visitor = ?';
  await pool.execute(sql, [req.visitor]);
  res.json(await likes(req.visitor));
});

const validId = value => typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value);
router.get('/comments', async (req, res) => {
  const { before } = req.query;
  if (before !== undefined && !validId(before)) return res.sendStatus(400);
  const [rows] = await pool.execute(`SELECT id, nickname, message, created_at AS createdAt,
    visitor = ? AS mine FROM journal_comments WHERE id < ? ORDER BY id DESC LIMIT 11`,
    [req.visitor, Number(before || 4294967296)]);
  const [[counts]] = await pool.query('SELECT COUNT(*) AS total FROM journal_comments');
  res.json({ items: rows.slice(0, 10), more: rows.length > 10, comments: counts.total });
});

router.post('/comments', rateLimit({
  windowMs: 60000, limit: 5, legacyHeaders: false,
  message: { error: '评论太频繁，请一分钟后再试。' }
}), async (req, res) => {
  const { nickname, message, requestId } = req.body || {};
  if (typeof nickname !== 'string' || nickname.length > 24 || /[\r\n]/.test(nickname) ||
      typeof message !== 'string' || !message.trim() || message.length > 500 ||
      typeof requestId !== 'string' || !/^[a-f0-9]{32}$/.test(requestId)) {
    return res.status(400).json({ error: '请检查昵称和评论内容。' });
  }
  // A retry after a lost response must not post the same comment twice.
  await pool.execute(`INSERT INTO journal_comments (visitor, request_id, nickname, message, created_at)
    VALUES (?, UNHEX(?), ?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE id = id`,
    [req.visitor, requestId, nickname.trim() || '匿名旅人', message.trim()]);
  res.sendStatus(201);
});

router.delete('/comments/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.sendStatus(400);
  const [result] = await pool.execute(
    'DELETE FROM journal_comments WHERE id = ? AND visitor = ?', [Number(req.params.id), req.visitor]
  );
  if (!result.affectedRows) return res.status(404).json({ error: '留言不存在，或你没有删除权限。' });
  res.sendStatus(204);
});

router.use((error, req, res, next) => {
  if (error.status === 400 || error.status === 413) return res.sendStatus(error.status);
  console.error('Journal storage error:', error.code);
  res.status(503).json({ error: '互动服务暂时不可用，请稍后再试。' });
});

module.exports = router;
