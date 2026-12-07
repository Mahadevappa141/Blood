const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { GROUPS } = require('../services/bloodService');

const router = express.Router();

router.get(
  '/stats',
  asyncHandler((_req, res) => {
    const donors = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'user' AND blood_group IS NOT NULL").get().c;
    const open = db.prepare("SELECT COUNT(*) AS c FROM requests WHERE status IN ('open', 'in_progress')").get().c;
    const totalRequests = db.prepare('SELECT COUNT(*) AS c FROM requests').get().c;
    const fulfilledRequests = db.prepare("SELECT COUNT(*) AS c FROM requests WHERE status = 'fulfilled'").get().c;
    const donationRecords = db.prepare('SELECT COUNT(*) AS c FROM donation_history').get().c;
    const banks = db.prepare('SELECT COUNT(*) AS c FROM banks').get().c;
    const totalUnits = db.prepare('SELECT COALESCE(SUM(units), 0) AS s FROM inventory').get().s;

    const groupSupply = db
      .prepare('SELECT blood_group, COALESCE(SUM(units), 0) AS units FROM inventory GROUP BY blood_group')
      .all();

    const supplyMap = Object.fromEntries(GROUPS.map((g) => [g, 0]));
    groupSupply.forEach((row) => {
      supplyMap[row.blood_group] = row.units;
    });

    res.json({
      donors,
      open,
      total_requests: totalRequests,
      fulfilled: fulfilledRequests,
      successful_donations: Math.max(donationRecords, fulfilledRequests),
      banks,
      total_units: totalUnits,
      blood_supply: supplyMap
    });
  })
);

router.get(
  '/analytics',
  requireAuth(),
  asyncHandler((_req, res) => {
    const requestsByUrgency = db
      .prepare('SELECT urgency, COUNT(*) AS count FROM requests GROUP BY urgency')
      .all();

    const donorsByGroup = db
      .prepare("SELECT blood_group, COUNT(*) AS count FROM users WHERE role = 'user' AND blood_group IS NOT NULL GROUP BY blood_group")
      .all();

    const inventoryTotals = db
      .prepare('SELECT blood_group, COALESCE(SUM(units), 0) AS units FROM inventory GROUP BY blood_group')
      .all();

    res.json({
      requests_by_urgency: requestsByUrgency,
      donors_by_group: donorsByGroup,
      inventory_totals: inventoryTotals
    });
  })
);

module.exports = router;
