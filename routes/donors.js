const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  GROUPS,
  DONORS_FOR,
  MEDICAL_DISCLAIMER,
  getEligibilityInfo,
  matchDonors
} = require('../services/bloodService');
const { createNotification } = require('../services/notificationService');

const router = express.Router();

router.get(
  '/donors',
  requireAuth(),
  asyncHandler((req, res) => {
    const {
      blood_group,
      city = '',
      lat,
      lng,
      compatible = 'true',
      eligible_only = 'true',
      max_distance = '50'
    } = req.query;

    if (blood_group && !GROUPS.includes(blood_group)) {
      throw new AppError('Invalid blood group selected.');
    }

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const parsedMaxDist = max_distance === 'all' ? null : Number(max_distance || 50);
    const includeUnavailable = eligible_only === 'false' && req.user.role === 'bank';

    let donors = [];
    if (blood_group) {
      donors = matchDonors(db, blood_group, {
        lat: parsedLat,
        lng: parsedLng,
        city,
        excludeId: req.user.id,
        compatible: compatible !== 'false',
        maxDistanceKm: parsedMaxDist,
        includeUnavailable
      });
    } else {
      const filter = includeUnavailable
        ? `role = 'user'`
        : `available = 1 AND role = 'user' AND (last_donation IS NULL OR last_donation <= date('now', '-90 day'))`;
      const rows = db
        .prepare(
          `SELECT id, name, phone, blood_group, age, city, lat, lng, last_donation, available, total_donations
           FROM users WHERE ${filter} AND id != ? AND blood_group IS NOT NULL`
        )
        .all(req.user.id);

      const normCity = city.trim().toLowerCase();
      donors = rows
        .map((d) => ({
          ...d,
          distance: null,
          exact_match: false,
          eligibility: getEligibilityInfo(d.last_donation, d.available)
        }))
        .filter((d) => !normCity || (d.city || '').toLowerCase().includes(normCity));
    }

    const safeDonors = donors.map((d) => ({
      id: d.id,
      name: d.name,
      blood_group: d.blood_group,
      city: d.city,
      phone: d.eligibility.isEligible ? d.phone : null,
      distance: d.distance,
      exact_match: d.exact_match,
      last_donation: d.last_donation,
      total_donations: d.total_donations,
      available: Boolean(d.available),
      eligibility: d.eligibility
    }));

    res.json({
      donors: safeDonors,
      compatible_groups: blood_group ? DONORS_FOR[blood_group] : GROUPS,
      disclaimer: MEDICAL_DISCLAIMER
    });
  })
);

router.get(
  '/donations/mine',
  requireAuth(),
  asyncHandler((req, res) => {
    const history = db
      .prepare(
        `SELECT dh.*, b.name AS bank_name
         FROM donation_history dh
         LEFT JOIN banks b ON b.id = dh.bank_id
         WHERE dh.donor_id = ?
         ORDER BY dh.donation_date DESC, dh.id DESC`
      )
      .all(req.user.id);

    const user = db.prepare('SELECT last_donation, available, total_donations, blood_group FROM users WHERE id = ?').get(req.user.id);
    res.json({
      history,
      summary: {
        total_donations: user.total_donations || history.length,
        blood_group: user.blood_group,
        last_donation: user.last_donation,
        eligibility: getEligibilityInfo(user.last_donation, user.available)
      },
      disclaimer: MEDICAL_DISCLAIMER
    });
  })
);

router.post(
  '/donations',
  requireAuth(),
  asyncHandler((req, res) => {
    const { donation_date, location, units = 1, bank_id = null, notes = '' } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    if (!user.blood_group) {
      throw new AppError('Please set your blood group in your profile before logging a donation.');
    }
    if (!donation_date || !location || !String(location).trim()) {
      throw new AppError('Donation date and location are required.');
    }

    const dDate = new Date(donation_date);
    if (Number.isNaN(dDate.getTime()) || dDate > new Date()) {
      throw new AppError('Donation date must be valid and cannot be in the future.');
    }

    const parsedUnits = Number(units);
    if (!Number.isInteger(parsedUnits) || parsedUnits < 1 || parsedUnits > 2) {
      throw new AppError('Units must be 1 or 2.');
    }

    const insert = db.prepare(
      `INSERT INTO donation_history (donor_id, bank_id, blood_group, units, donation_date, location, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'recorded')`
    );
    const result = insert.run(
      req.user.id,
      bank_id || null,
      user.blood_group,
      parsedUnits,
      donation_date,
      String(location).trim(),
      notes ? String(notes).trim() : null
    );

    // Update user's last_donation if newer and increment total_donations
    const shouldUpdateLast = !user.last_donation || donation_date >= user.last_donation;
    db.prepare(
      `UPDATE users SET
        last_donation = ?,
        total_donations = total_donations + 1,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(shouldUpdateLast ? donation_date : user.last_donation, req.user.id);

    createNotification(db, {
      userId: req.user.id,
      type: 'account',
      title: 'Donation Recorded',
      message: `Thank you! Your donation at ${String(location).trim()} on ${donation_date} has been added to your history.`
    });

    const record = db.prepare('SELECT * FROM donation_history WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(record);
  })
);

module.exports = router;
