'use strict';

const express = require('express');
const db      = require('../db');
const router  = express.Router();

/* GET /api/inventory */
router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT item_id AS id, item_code, item_name AS name,
             category AS cat, stock_level AS stock, capacity AS cap,
             depot, last_updated,
             ROUND(stock_level * 100.0 / capacity, 1) AS pct
      FROM inventory
      ORDER BY stock_level * 1.0 / capacity ASC
    `).all();

    // Enrich with badge state for the frontend
    const enriched = rows.map(r => {
      const pct = r.pct;
      return {
        ...r,
        badge: pct < 20 ? 'critical' : pct < 50 ? 'warning' : 'stable',
        label: pct < 20 ? 'Critical' : pct < 50 ? 'Low' : 'OK',
      };
    });

    res.json({ data: enriched, count: enriched.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET /api/inventory/critical — items below 20% threshold (view) */
router.get('/critical', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM v_critical_inventory').all();
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* PATCH /api/inventory/:id — manually update stock level */
router.patch('/:id', (req, res) => {
  const { stock_level } = req.body;
  if (stock_level === undefined || isNaN(Number(stock_level))) {
    return res.status(400).json({ error: 'stock_level (number) is required' });
  }
  try {
    db.prepare(`
      UPDATE inventory
      SET stock_level = ?, last_updated = datetime('now')
      WHERE item_id = ?
    `).run(Number(stock_level), req.params.id);

    const updated = db.prepare('SELECT * FROM inventory WHERE item_id = ?').get(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Item not found' });
    res.json({ message: 'Stock updated — trg_low_stock_alert may have fired', data: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
