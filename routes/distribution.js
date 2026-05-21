'use strict';

const express = require('express');
const db      = require('../db');
const router  = express.Router();

/* GET /api/distribution
   Optional: ?zone=Zone+A&status=Delivered */
router.get('/', (req, res) => {
  const { zone, status } = req.query;

  let sql = `
    SELECT log_id, log_code AS id, log_time AS time,
           item_name AS item, quantity AS qty,
           zone_name AS zone, vol_name AS vol,
           vehicle AS truck, delivery_status AS statusLabel,
           coords, is_fresh AS fresh
    FROM   distribution_log
    WHERE  1=1
  `;
  const params = [];

  if (zone)   { sql += ' AND zone_name = ?';      params.push(zone); }
  if (status) {
    // map frontend badge values to DB values
    const map = { stable: 'Delivered', warning: 'In Transit', critical: 'Delayed' };
    sql += ' AND delivery_status = ?';
    params.push(map[status] || status);
  }

  sql += ' ORDER BY log_id DESC';

  try {
    const rows = db.prepare(sql).all(...params);
    // Attach status class for the frontend badge colouring
    const statusClass = { Delivered: 'stable', 'In Transit': 'warning', Delayed: 'critical' };
    const zoneClass   = { 'Zone A': '', 'Zone B': 'amber', 'Zone C': 'purple', 'Zone D': 'green' };
    const enriched = rows.map(r => ({
      ...r,
      status:    statusClass[r.statusLabel] || 'warning',
      zoneClass: zoneClass[r.zone] || '',
      fresh:     !!r.fresh,
    }));
    res.json({ data: enriched, count: enriched.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* POST /api/distribution — log a new delivery (mirrors sp_log_distribution) */
router.post('/', (req, res) => {
  const { zone_name, item_name, quantity, vol_name, vehicle, coords } = req.body;
  if (!zone_name || !item_name || !quantity) {
    return res.status(400).json({ error: 'zone_name, item_name, and quantity are required' });
  }

  // Generate next log code
  const last = db.prepare("SELECT log_code FROM distribution_log ORDER BY log_id DESC LIMIT 1").get();
  const nextNum = last ? parseInt(last.log_code.replace('#DL-', '')) + 1 : 4421;
  const log_code = `#DL-${nextNum}`;
  const log_time = new Date().toTimeString().slice(0, 8);

  // Resolve FKs
  const zone = db.prepare('SELECT zone_id FROM zones WHERE zone_name = ?').get(zone_name);
  const inv  = db.prepare('SELECT item_id FROM inventory WHERE item_name = ?').get(item_name);
  const vol  = db.prepare("SELECT vol_id FROM volunteers WHERE name = ? OR name LIKE ?")
                 .get(vol_name, `%${vol_name}%`);

  try {
    const stmt = db.prepare(`
      INSERT INTO distribution_log
        (log_code, log_time, item_id, item_name, quantity,
         zone_id, zone_name, vol_id, vol_name, vehicle,
         delivery_status, coords, is_fresh)
      VALUES (?,?,?,?,?,?,?,?,?,?,'In Transit',?,1)
    `);
    const info = stmt.run(
      log_code, log_time,
      inv?.item_id || null, item_name, quantity,
      zone?.zone_id || null, zone_name,
      vol?.vol_id || null, vol_name || 'Unknown',
      vehicle || 'TRK-00', coords || '13.090°N 80.270°E'
    );

    const inserted = db.prepare('SELECT * FROM distribution_log WHERE log_id = ?').get(info.lastInsertRowid);
    res.status(201).json({ message: `${log_code} logged — trg_update_inventory fired`, data: inserted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* PATCH /api/distribution/:id — update delivery status */
router.patch('/:id', (req, res) => {
  const { delivery_status } = req.body;
  const allowed = ['Delivered', 'In Transit', 'Delayed'];
  if (!allowed.includes(delivery_status)) {
    return res.status(400).json({ error: `delivery_status must be one of: ${allowed.join(', ')}` });
  }
  try {
    db.prepare('UPDATE distribution_log SET delivery_status = ? WHERE log_id = ?')
      .run(delivery_status, req.params.id);
    const updated = db.prepare('SELECT * FROM distribution_log WHERE log_id = ?').get(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Log entry not found' });
    res.json({ message: 'Status updated', data: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
