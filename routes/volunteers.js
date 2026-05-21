'use strict';

const express = require('express');
const db      = require('../db');
const router  = express.Router();

/* GET /api/volunteers
   Optionally filter by ?skill=Medical&status=Active&q=name */
router.get('/', (req, res) => {
  const { skill, status, q } = req.query;

  let sql = `
    SELECT v.vol_id   AS id,
           v.name,
           v.initials,
           v.skill,
           v.status,
           v.phone,
           v.color_hex  AS color,
           v.last_seen  AS seen,
           z.zone_name  AS zone
    FROM   volunteers v
    JOIN   zones z ON v.zone_id = z.zone_id
    WHERE  1=1
  `;
  const params = [];

  if (skill) { sql += ' AND v.skill = ?';         params.push(skill); }
  if (status) { sql += ' AND v.status = ?';        params.push(status); }
  if (q)     { sql += ' AND (v.name LIKE ? OR z.zone_name LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }

  sql += ' ORDER BY v.status, v.vol_id';

  try {
    const rows = db.prepare(sql).all(...params);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* POST /api/volunteers — register a new volunteer */
router.post('/', (req, res) => {
  const { name, skill, zone_id, phone, color_hex } = req.body;
  if (!name || !skill || !zone_id) {
    return res.status(400).json({ error: 'name, skill, and zone_id are required' });
  }

  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const colorMap = { Medical: '#ef4444', Logistics: '#3b82f6', 'S&R': '#f5a623', Comms: '#a855f7' };
  const color = color_hex || colorMap[skill] || '#6b7280';

  try {
    const stmt = db.prepare(`
      INSERT INTO volunteers (name, initials, skill, zone_id, phone, status, color_hex, last_seen)
      VALUES (?, ?, ?, ?, ?, 'Active', ?, 'Just now')
    `);
    const info = stmt.run(name, initials, skill, zone_id, phone || 'N/A', color);
    const volunteer = db.prepare('SELECT * FROM volunteers WHERE vol_id = ?').get(info.lastInsertRowid);
    res.status(201).json({ message: 'Volunteer registered', data: volunteer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* PATCH /api/volunteers/:id — update status */
router.patch('/:id', (req, res) => {
  const { status, last_seen } = req.body;
  const { id } = req.params;

  const allowed = ['Active', 'En Route', 'Offline'];
  if (status && !allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
  }

  try {
    db.prepare(`
      UPDATE volunteers
      SET status    = COALESCE(?, status),
          last_seen = COALESCE(?, last_seen)
      WHERE vol_id = ?
    `).run(status || null, last_seen || null, id);

    const updated = db.prepare('SELECT * FROM volunteers WHERE vol_id = ?').get(id);
    if (!updated) return res.status(404).json({ error: 'Volunteer not found' });
    res.json({ message: 'Volunteer updated', data: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* DELETE /api/volunteers/:id */
router.delete('/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM volunteers WHERE vol_id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Volunteer not found' });
    res.json({ message: 'Volunteer removed', changes: info.changes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
