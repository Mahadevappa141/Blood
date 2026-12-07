const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { GROUPS, DONORS_FOR, MEDICAL_DISCLAIMER, matchDonors } = require('../services/bloodService');
const { createNotification } = require('../services/notificationService');

const router = express.Router();

const URGENCIES = ['normal', 'urgent', 'critical'];
const STATUSES = ['open', 'in_progress', 'fulfilled', 'cancelled'];

router.post(
  '/requests',
  requireAuth(),
  asyncHandler((req, res) => {
    const {
      patient,
      blood_group,
      units = 1,
      hospital,
      city,
      lat,
      lng,
      contact,
      urgency = 'urgent',
      notes = ''
    } = req.body;

    if (!patient || !String(patient).trim()) {
      throw new AppError('Patient name is required.');
    }
    if (!GROUPS.includes(blood_group)) {
      throw new AppError('Please select a valid required blood group.');
    }
    const parsedUnits = Number(units);
    if (!Number.isInteger(parsedUnits) || parsedUnits < 1 || parsedUnits > 20) {
      throw new AppError('Number of units must be between 1 and 20.');
    }
    if (!hospital || !String(hospital).trim()) {
      throw new AppError('Hospital name is required.');
    }
    if (!city || !String(city).trim()) {
      throw new AppError('City is required.');
    }
    if (!contact || String(contact).replace(/\D/g, '').length < 7) {
      throw new AppError('A valid contact number is required.');
    }
    if (!URGENCIES.includes(urgency)) {
      throw new AppError('Urgency must be normal, urgent, or critical.');
    }

    const parsedLat = lat !== undefined && lat !== null && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== null && lng !== '' ? Number(lng) : null;

    const result = db
      .prepare(
        `INSERT INTO requests (requester_id, patient, blood_group, units, hospital, city, lat, lng, contact, urgency, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        String(patient).trim(),
        blood_group,
        parsedUnits,
        String(hospital).trim(),
        String(city).trim(),
        parsedLat,
        parsedLng,
        String(contact).trim(),
        urgency,
        notes ? String(notes).trim() : null
      );

    const requestId = result.lastInsertRowid;

    // Match eligible compatible donors nearby (25km or same city)
    const donors = matchDonors(db, blood_group, {
      lat: parsedLat,
      lng: parsedLng,
      city: String(city).trim(),
      excludeId: req.user.id,
      compatible: true,
      maxDistanceKm: 25
    });

    const prefix = urgency === 'critical' ? 'CRITICAL: ' : urgency === 'urgent' ? 'URGENT: ' : '';
    donors.forEach((donor) => {
      createNotification(db, {
        userId: donor.id,
        type: 'emergency',
        title: `${prefix}${blood_group} Blood Needed Nearby`,
        message: `${prefix}${blood_group} blood (${parsedUnits} unit${parsedUnits > 1 ? 's' : ''}) needed for ${String(patient).trim()} at ${String(hospital).trim()}, ${String(city).trim()}.`,
        requestId
      });
    });

    // Also notify blood bank staff in the same city for critical/urgent cases
    if (urgency === 'critical' || urgency === 'urgent') {
      const cityStaff = db
        .prepare(
          `SELECT u.id FROM users u
           JOIN banks b ON b.id = u.bank_id
           WHERE u.role = 'bank' AND lower(b.city) = lower(?)`
        )
        .all(String(city).trim());
      cityStaff.forEach((s) => {
        createNotification(db, {
          userId: s.id,
          type: 'emergency',
          title: `${prefix}Emergency Request in ${String(city).trim()}`,
          message: `${String(hospital).trim()} requested ${parsedUnits} unit(s) of ${blood_group} (${urgency}).`,
          requestId
        });
      });
    }

    const createdRequest = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
    res.status(201).json({
      id: requestId,
      request: createdRequest,
      alerted: donors.length,
      compatible_groups: DONORS_FOR[blood_group],
      disclaimer: MEDICAL_DISCLAIMER
    });
  })
);

router.get(
  '/requests',
  requireAuth(),
  asyncHandler((req, res) => {
    const {
      status = 'active',
      urgency = '',
      blood_group = '',
      city = '',
      q = '',
      page = '1',
      limit = '20'
    } = req.query;

    const where = [];
    const params = [];

    if (status === 'active') {
      where.push(`r.status IN ('open', 'in_progress')`);
    } else if (status && status !== 'all' && STATUSES.includes(status)) {
      where.push(`r.status = ?`);
      params.push(status);
    }

    if (urgency && URGENCIES.includes(urgency)) {
      where.push(`r.urgency = ?`);
      params.push(urgency);
    }

    if (blood_group && GROUPS.includes(blood_group)) {
      where.push(`r.blood_group = ?`);
      params.push(blood_group);
    }

    if (city.trim()) {
      where.push(`lower(r.city) LIKE lower(?)`);
      params.push(`%${city.trim()}%`);
    }

    if (q.trim()) {
      where.push(`(lower(r.patient) LIKE lower(?) OR lower(r.hospital) LIKE lower(?) OR lower(r.city) LIKE lower(?))`);
      const like = `%${q.trim()}%`;
      params.push(like, like, like);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
    const offset = (pageNum - 1) * limitNum;

    const total = db.prepare(`SELECT COUNT(*) AS c FROM requests r ${whereClause}`).get(...params).c;
    const rows = db
      .prepare(
        `SELECT r.*,
          u.name AS requester_name,
          (SELECT COUNT(*) FROM responses s WHERE s.request_id = r.id) AS responders,
          EXISTS(SELECT 1 FROM responses s WHERE s.request_id = r.id AND s.donor_id = ?) AS already_responded
         FROM requests r
         JOIN users u ON u.id = r.requester_id
         ${whereClause}
         ORDER BY
           CASE r.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'fulfilled' THEN 2 ELSE 3 END,
           CASE r.urgency WHEN 'critical' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END,
           r.created DESC
         LIMIT ? OFFSET ?`
      )
      .all(req.user.id, ...params, limitNum, offset);

    res.json({
      requests: rows,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  })
);

router.get(
  '/requests/mine',
  requireAuth(),
  asyncHandler((req, res) => {
    const rows = db
      .prepare('SELECT * FROM requests WHERE requester_id = ? ORDER BY created DESC')
      .all(req.user.id);

    const getResponders = db.prepare(
      `SELECT u.id, u.name, u.phone, u.blood_group, u.city, s.message, s.status, s.created
       FROM responses s
       JOIN users u ON u.id = s.donor_id
       WHERE s.request_id = ?
       ORDER BY s.created DESC`
    );

    rows.forEach((r) => {
      r.donors = getResponders.all(r.id);
    });

    res.json(rows);
  })
);

router.post(
  '/requests/:id/respond',
  requireAuth(),
  asyncHandler((req, res) => {
    const requestId = Number(req.params.id);
    const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
    if (!request) throw new AppError('Emergency request not found.', 404);
    if (request.status === 'fulfilled' || request.status === 'cancelled') {
      throw new AppError(`This request is already ${request.status}.`);
    }
    if (request.requester_id === req.user.id) {
      throw new AppError('You cannot respond as a donor to your own request.');
    }

    const me = db.prepare('SELECT id, name, blood_group, phone FROM users WHERE id = ?').get(req.user.id);
    const message = req.body.message ? String(req.body.message).trim() : 'Available and ready to donate.';

    const insertRes = db
      .prepare('INSERT OR IGNORE INTO responses (request_id, donor_id, message, status) VALUES (?, ?, ?, ?)')
      .run(requestId, req.user.id, message, 'pledged');

    if (insertRes.changes === 0) {
      throw new AppError('You have already responded to this emergency request.');
    }

    if (request.status === 'open') {
      db.prepare(`UPDATE requests SET status = 'in_progress', updated = CURRENT_TIMESTAMP WHERE id = ?`).run(requestId);
    }

    createNotification(db, {
      userId: request.requester_id,
      type: 'response',
      title: 'Donor Responded to Your Request!',
      message: `${me.name} (${me.blood_group || 'Donor'}) offered to donate for ${request.patient} at ${request.hospital}.`,
      requestId
    });

    res.json({
      ok: true,
      contact: request.contact,
      hospital: request.hospital,
      message: 'Thank you for stepping up! Please coordinate directly with the hospital contact.'
    });
  })
);

function updateRequestStatusHandler(req, res, forcedStatus = null) {
  const requestId = Number(req.params.id);
  const newStatus = forcedStatus || req.body.status;
  if (!STATUSES.includes(newStatus)) {
    throw new AppError('Invalid request status.');
  }

  const request = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
  if (!request) throw new AppError('Emergency request not found.', 404);

  const isOwner = request.requester_id === req.user.id;
  const isStaff = req.user.role === 'bank';
  if (!isOwner && !isStaff) {
    throw new AppError('Only the requester or authorized blood bank staff can update this request.', 403);
  }

  db.prepare('UPDATE requests SET status = ?, updated = CURRENT_TIMESTAMP WHERE id = ?').run(newStatus, requestId);

  if (newStatus === 'fulfilled') {
    db.prepare(`UPDATE responses SET status = 'completed' WHERE request_id = ? AND status = 'pledged'`).run(requestId);
  }

  const responders = db.prepare('SELECT donor_id FROM responses WHERE request_id = ?').all(requestId);
  responders.forEach((r) => {
    createNotification(db, {
      userId: r.donor_id,
      type: 'status',
      title: `Request Marked ${newStatus.replace('_', ' ').toUpperCase()}`,
      message: `The emergency request for ${request.patient} (${request.blood_group}) at ${request.hospital} is now ${newStatus.replace('_', ' ')}.`,
      requestId
    });
  });

  if (!isOwner) {
    createNotification(db, {
      userId: request.requester_id,
      type: 'status',
      title: 'Blood Bank Updated Request Status',
      message: `Your request for ${request.patient} at ${request.hospital} was updated to ${newStatus.replace('_', ' ')}.`,
      requestId
    });
  }

  res.json({ ok: true, status: newStatus });
}

router.patch(
  '/requests/:id/status',
  requireAuth(),
  asyncHandler((req, res) => updateRequestStatusHandler(req, res))
);

router.post(
  '/requests/:id/fulfil',
  requireAuth(),
  asyncHandler((req, res) => updateRequestStatusHandler(req, res, 'fulfilled'))
);

module.exports = router;
