const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

router.get(
  '/notifications',
  requireAuth(),
  asyncHandler((req, res) => {
    const { type = '' } = req.query;
    const where = ['user_id = ?'];
    const params = [req.user.id];

    if (type && ['emergency', 'response', 'status', 'stock', 'account'].includes(type)) {
      where.push('type = ?');
      params.push(type);
    }

    const items = db
      .prepare(`SELECT * FROM notifications WHERE ${where.join(' AND ')} ORDER BY created DESC, id DESC LIMIT 50`)
      .all(...params);

    const unreadCount = db
      .prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({ items, unread: unreadCount });
  })
);

router.post(
  '/notifications/read',
  requireAuth(),
  asyncHandler((req, res) => {
    const { id } = req.body || {};
    if (id) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(Number(id), req.user.id);
    } else {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    }
    res.json({ ok: true });
  })
);

module.exports = router;
