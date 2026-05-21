'use strict';

const express = require('express');
const db      = require('../db');

/* ── Zones ─────────────────────────────────────── */
const zonesRouter = express.Router();

zonesRouter.get('/', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM zones ORDER BY zone_id').all();
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ── Restock Requests ───────────────────────────── */
const restockRouter = express.Router();

restockRouter.get('/', (req, res) => {
  const { priority, status } = req.query;
  let sql = 'SELECT * FROM restock_requests WHERE 1=1';
  const params = [];
  if (priority) { sql += ' AND priority = ?'; params.push(priority); }
  if (status)   { sql += ' AND status = ?';   params.push(status); }
  sql += ' ORDER BY CASE priority WHEN "CRITICAL" THEN 1 WHEN "HIGH" THEN 2 ELSE 3 END, req_id DESC';

  try {
    const rows = db.prepare(sql).all(...params);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

restockRouter.post('/', (req, res) => {
  const { item_name, qty_requested, depot, priority } = req.body;
  if (!item_name || !qty_requested) {
    return res.status(400).json({ error: 'item_name and qty_requested are required' });
  }
  const inv = db.prepare('SELECT item_id FROM inventory WHERE item_name = ?').get(item_name);
  try {
    const info = db.prepare(`
      INSERT INTO restock_requests (item_id, item_name, qty_requested, depot, priority, status)
      VALUES (?, ?, ?, ?, ?, 'Pending')
    `).run(inv?.item_id || null, item_name, qty_requested, depot || 'Central Depot', priority || 'NORMAL');

    const inserted = db.prepare('SELECT * FROM restock_requests WHERE req_id = ?').get(info.lastInsertRowid);
    res.status(201).json({ message: 'Restock request submitted', data: inserted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

restockRouter.patch('/:id', (req, res) => {
  const { status } = req.body;
  const allowed = ['Pending', 'Fulfilled', 'Cancelled', 'Auto-Triggered'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
  }
  try {
    db.prepare('UPDATE restock_requests SET status = ? WHERE req_id = ?').run(status, req.params.id);
    const updated = db.prepare('SELECT * FROM restock_requests WHERE req_id = ?').get(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Request not found' });
    res.json({ message: 'Status updated', data: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ── Schema info ────────────────────────────────── */
const schemaRouter = express.Router();

schemaRouter.get('/', (req, res) => {
  try {
    const objects = db.prepare(
      "SELECT name, type, sql FROM sqlite_master WHERE type IN ('table','view','trigger','index') ORDER BY type, name"
    ).all();
    res.json({ data: objects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

schemaRouter.get('/ddl', (req, res) => {
  try {
    const rows = db.prepare(
      "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC, name"
    ).all();
    const ddl = rows.map(r => r.sql).join(';\n\n') + ';';
    res.type('text/plain').send(ddl);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { zonesRouter, restockRouter, schemaRouter };
