const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { GROUPS, km } = require('../services/bloodService');
const { notifyBankStaffLowStock } = require('../services/notificationService');

const router = express.Router();

function stockStatus(units, threshold = 5) {
  if (units === 0) return 'Out of Stock';
  if (units < threshold) return 'Low Stock';
  return 'Adequate';
}

router.get(
  '/banks',
  asyncHandler((req, res) => {
    const { blood_group = '', city = '', lat, lng } = req.query;
    let banks = db.prepare('SELECT * FROM banks ORDER BY id ASC').all();

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;

    const getStockRows = db.prepare('SELECT blood_group, units, min_threshold, updated FROM inventory WHERE bank_id = ?');

    banks = banks.map((b) => {
      const invRows = getStockRows.all(b.id);
      const stock = {};
      const low_groups = [];
      let total_units = 0;

      invRows.forEach((row) => {
        stock[row.blood_group] = row.units;
        total_units += row.units;
        if (row.units < row.min_threshold) {
          low_groups.push({ blood_group: row.blood_group, units: row.units, threshold: row.min_threshold });
        }
      });

      const distance =
        parsedLat != null && parsedLng != null && b.lat != null && b.lng != null
          ? Number(km(parsedLat, parsedLng, b.lat, b.lng).toFixed(1))
          : null;

      return {
        ...b,
        stock,
        total_units,
        low_groups,
        distance
      };
    });

    if (blood_group && GROUPS.includes(blood_group)) {
      banks = banks.filter((b) => (b.stock[blood_group] || 0) > 0);
    }

    if (city.trim()) {
      const norm = city.trim().toLowerCase();
      banks = banks.filter((b) => b.city.toLowerCase().includes(norm));
    }

    banks.sort((a, b) => {
      if (a.distance != null && b.distance != null) return a.distance - b.distance;
      return a.id - b.id;
    });

    res.json(banks);
  })
);

router.get(
  '/banks/mine',
  requireAuth('bank'),
  asyncHandler((req, res) => {
    if (!req.user.bank_id) {
      throw new AppError('No blood bank assigned to this staff account.', 403);
    }

    const bank = db.prepare('SELECT * FROM banks WHERE id = ?').get(req.user.bank_id);
    if (!bank) throw new AppError('Assigned blood bank not found.', 404);

    const rows = db
      .prepare('SELECT blood_group, units, min_threshold, updated FROM inventory WHERE bank_id = ?')
      .all(bank.id);

    const rowMap = Object.fromEntries(rows.map((r) => [r.blood_group, r]));
    const inventory = GROUPS.map((g) => {
      const item = rowMap[g] || { blood_group: g, units: 0, min_threshold: 5, updated: null };
      return {
        blood_group: g,
        units: item.units,
        min_threshold: item.min_threshold,
        status: stockStatus(item.units, item.min_threshold),
        updated: item.updated
      };
    });

    const totalUnits = inventory.reduce((sum, r) => sum + r.units, 0);
    const lowStock = inventory.filter((r) => r.units < r.min_threshold);

    const history = db
      .prepare(
        `SELECT ih.*, u.name AS staff_name
         FROM inventory_history ih
         LEFT JOIN users u ON u.id = ih.staff_id
         WHERE ih.bank_id = ?
         ORDER BY ih.created DESC, ih.id DESC
         LIMIT 40`
      )
      .all(bank.id);

    const monthlySummary = db
      .prepare(
        `SELECT
           strftime('%Y-%m', created) AS month,
           SUM(CASE WHEN change_amount > 0 THEN change_amount ELSE 0 END) AS units_added,
           SUM(CASE WHEN change_amount < 0 THEN ABS(change_amount) ELSE 0 END) AS units_issued,
           COUNT(*) AS transactions
         FROM inventory_history
         WHERE bank_id = ?
         GROUP BY month
         ORDER BY month DESC
         LIMIT 6`
      )
      .all(bank.id);

    res.json({
      bank,
      total_units: totalUnits,
      inventory,
      low_stock: lowStock,
      history,
      monthly_summary: monthlySummary
    });
  })
);

router.put(
  '/banks/mine',
  requireAuth('bank'),
  asyncHandler((req, res) => {
    const { phone, address, operating_hours } = req.body;
    db.prepare(
      `UPDATE banks SET
        phone = COALESCE(?, phone),
        address = COALESCE(?, address),
        operating_hours = COALESCE(?, operating_hours)
       WHERE id = ?`
    ).run(
      phone ? String(phone).trim() : null,
      address ? String(address).trim() : null,
      operating_hours ? String(operating_hours).trim() : null,
      req.user.bank_id
    );
    res.json(db.prepare('SELECT * FROM banks WHERE id = ?').get(req.user.bank_id));
  })
);

router.put(
  '/inventory',
  requireAuth('bank'),
  asyncHandler((req, res) => {
    const { blood_group, units, mode = 'set', reason = '', min_threshold } = req.body;

    if (!req.user.bank_id) {
      throw new AppError('Unauthorized: staff account is not linked to a blood bank.', 403);
    }
    if (req.body.bank_id && Number(req.body.bank_id) !== Number(req.user.bank_id)) {
      throw new AppError('Access denied: you can only update inventory for your assigned blood bank.', 403);
    }
    if (!GROUPS.includes(blood_group)) {
      throw new AppError('Invalid blood group.');
    }

    const parsedUnits = Number(units);
    if (!Number.isInteger(parsedUnits) || parsedUnits < 0) {
      throw new AppError('Units must be a whole number (0 or greater).');
    }

    const existing = db
      .prepare('SELECT units, min_threshold FROM inventory WHERE bank_id = ? AND blood_group = ?')
      .get(req.user.bank_id, blood_group);

    const prevUnits = existing ? existing.units : 0;
    const threshold =
      min_threshold !== undefined && Number.isInteger(Number(min_threshold)) && Number(min_threshold) >= 1
        ? Number(min_threshold)
        : existing?.min_threshold || 5;

    let newUnits = parsedUnits;
    if (mode === 'add') {
      newUnits = prevUnits + parsedUnits;
    } else if (mode === 'issue') {
      newUnits = Math.max(0, prevUnits - parsedUnits);
    }

    const changeAmount = newUnits - prevUnits;

    db.prepare(
      `INSERT INTO inventory (bank_id, blood_group, units, min_threshold, updated)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(bank_id, blood_group) DO UPDATE SET
         units = excluded.units,
         min_threshold = excluded.min_threshold,
         updated = CURRENT_TIMESTAMP`
    ).run(req.user.bank_id, blood_group, newUnits, threshold);

    db.prepare(
      `INSERT INTO inventory_history (bank_id, staff_id, blood_group, previous_units, new_units, change_amount, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.user.bank_id,
      req.user.id,
      blood_group,
      prevUnits,
      newUnits,
      changeAmount,
      reason ? String(reason).trim() : `Stock ${mode === 'add' ? 'addition' : mode === 'issue' ? 'issuance' : 'update'}`
    );

    notifyBankStaffLowStock(db, req.user.bank_id, blood_group, newUnits, threshold);

    res.json({
      ok: true,
      blood_group,
      previous_units: prevUnits,
      units: newUnits,
      status: stockStatus(newUnits, threshold)
    });
  })
);

router.get(
  '/inventory/history',
  requireAuth('bank'),
  asyncHandler((req, res) => {
    const { blood_group = '' } = req.query;
    const where = ['ih.bank_id = ?'];
    const params = [req.user.bank_id];

    if (blood_group && GROUPS.includes(blood_group)) {
      where.push('ih.blood_group = ?');
      params.push(blood_group);
    }

    const rows = db
      .prepare(
        `SELECT ih.*, u.name AS staff_name
         FROM inventory_history ih
         LEFT JOIN users u ON u.id = ih.staff_id
         WHERE ${where.join(' AND ')}
         ORDER BY ih.created DESC, ih.id DESC
         LIMIT 100`
      )
      .all(...params);

    res.json(rows);
  })
);

module.exports = router;
