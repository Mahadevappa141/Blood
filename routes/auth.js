const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const { signToken, sanitizeUser, requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { GROUPS, getEligibilityInfo } = require('../services/bloodService');
const { createNotification } = require('../services/notificationService');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function enrichUser(user) {
  const clean = sanitizeUser(user);
  if (!clean) return null;
  clean.eligibility = getEligibilityInfo(clean.last_donation, clean.available);
  if (clean.role === 'bank' && clean.bank_id) {
    clean.bank = db.prepare('SELECT id, name, city, address, phone, email, license_no, operating_hours FROM banks WHERE id = ?').get(clean.bank_id) || null;
  }
  return clean;
}

router.post(
  '/register',
  asyncHandler((req, res) => {
    const {
      name,
      email,
      phone,
      password,
      confirm_password,
      blood_group,
      age,
      gender,
      city,
      address,
      last_donation,
      available,
      lat,
      lng
    } = req.body;

    if (req.body.role && req.body.role !== 'user') {
      throw new AppError('Public registration is only permitted for donor/user accounts.', 403);
    }

    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').trim();
    const cleanCity = (city || '').trim();

    if (!cleanName || cleanName.length < 2) {
      throw new AppError('Full name (at least 2 characters) is required.');
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      throw new AppError('Please enter a valid email address.');
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 7) {
      throw new AppError('Please enter a valid phone number.');
    }
    if (!password || password.length < 6) {
      throw new AppError('Password must be at least 6 characters long.');
    }
    if (confirm_password !== undefined && password !== confirm_password) {
      throw new AppError('Passwords do not match.');
    }
    if (!GROUPS.includes(blood_group)) {
      throw new AppError('Please select a valid blood group.');
    }

    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 65) {
      throw new AppError('Donor age must be between 18 and 65 years.');
    }
    if (!cleanCity) {
      throw new AppError('City is required.');
    }

    if (last_donation) {
      const parsedDate = new Date(last_donation);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate > new Date()) {
        throw new AppError('Last donation date must be a valid date in the past.');
      }
    }

    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(cleanEmail);
    if (existing) {
      throw new AppError('An account with this email is already registered.', 409);
    }

    const hash = bcrypt.hashSync(password, 10);
    const isAvail = available === undefined ? 1 : available ? 1 : 0;

    const result = db
      .prepare(
        `INSERT INTO users (name, email, phone, password, role, blood_group, age, gender, city, address, lat, lng, last_donation, available)
         VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        cleanName,
        cleanEmail,
        cleanPhone,
        hash,
        blood_group,
        parsedAge,
        gender ? String(gender).trim() : null,
        cleanCity,
        address ? String(address).trim() : null,
        lat != null && lat !== '' ? Number(lat) : null,
        lng != null && lng !== '' ? Number(lng) : null,
        last_donation || null,
        isAvail
      );

    const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);

    createNotification(db, {
      userId: newUser.id,
      type: 'account',
      title: 'Welcome to LifeLine!',
      message: `Your donor profile (${blood_group}) is active. Thank you for joining LifeLine.`
    });

    res.status(201).json({
      token: signToken(newUser),
      user: enrichUser(newUser)
    });
  })
);

router.post(
  '/login',
  asyncHandler((req, res) => {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const portal = req.body.portal || 'auto';

    if (!cleanEmail || !password) {
      throw new AppError('Email and password are required.');
    }

    const user = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(cleanEmail);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      throw new AppError('Invalid email or password.', 401);
    }

    if (portal === 'user' && user.role === 'bank') {
      throw new AppError('Staff accounts must sign in through the Blood Bank Staff Login portal.', 403);
    }

    res.json({
      token: signToken(user),
      user: enrichUser(user)
    });
  })
);

router.post(
  '/staff/login',
  asyncHandler((req, res) => {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!cleanEmail || !password) {
      throw new AppError('Staff email and password are required.');
    }

    const user = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(cleanEmail);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      throw new AppError('Invalid staff credentials.', 401);
    }

    if (user.role !== 'bank') {
      throw new AppError('Access denied. This portal is restricted to authorized blood bank staff.', 403);
    }

    res.json({
      token: signToken(user),
      user: enrichUser(user)
    });
  })
);

router.post(
  '/forgot-password',
  asyncHandler((req, res) => {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      throw new AppError('Please provide a valid registered email address.');
    }
    res.json({
      ok: true,
      message:
        'If an account matches that email, password recovery instructions have been logged for your administrator. (Note: Automated SMTP/SMS delivery is listed under planned enhancements in this local demo.)'
    });
  })
);

router.get(
  '/me',
  requireAuth(),
  asyncHandler((req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) throw new AppError('Account not found.', 404);
    res.json(enrichUser(user));
  })
);

router.put(
  '/me',
  requireAuth(),
  asyncHandler((req, res) => {
    const { name, phone, blood_group, age, gender, city, address, lat, lng, last_donation, available } = req.body;

    if (blood_group && !GROUPS.includes(blood_group)) {
      throw new AppError('Invalid blood group.');
    }
    if (age !== undefined && age !== null && age !== '') {
      const parsedAge = Number(age);
      if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 65) {
        throw new AppError('Age must be between 18 and 65.');
      }
    }
    if (last_donation) {
      const parsedDate = new Date(last_donation);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate > new Date()) {
        throw new AppError('Last donation date cannot be in the future.');
      }
    }

    db.prepare(
      `UPDATE users SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        blood_group = COALESCE(?, blood_group),
        age = COALESCE(?, age),
        gender = COALESCE(?, gender),
        city = COALESCE(?, city),
        address = COALESCE(?, address),
        lat = COALESCE(?, lat),
        lng = COALESCE(?, lng),
        last_donation = ?,
        available = COALESCE(?, available),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(
      name ? String(name).trim() : null,
      phone ? String(phone).trim() : null,
      blood_group || null,
      age !== undefined && age !== '' && age !== null ? Number(age) : null,
      gender !== undefined ? (gender ? String(gender).trim() : null) : null,
      city ? String(city).trim() : null,
      address !== undefined ? (address ? String(address).trim() : null) : null,
      lat !== undefined && lat !== '' && lat !== null ? Number(lat) : null,
      lng !== undefined && lng !== '' && lng !== null ? Number(lng) : null,
      last_donation === undefined
        ? db.prepare('SELECT last_donation FROM users WHERE id = ?').get(req.user.id).last_donation
        : last_donation || null,
      available === undefined || available === null ? null : available ? 1 : 0,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json(enrichUser(updated));
  })
);

router.put(
  '/me/password',
  requireAuth(),
  asyncHandler((req, res) => {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password || new_password.length < 6) {
      throw new AppError('Current password and a new password (6+ characters) are required.');
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!bcrypt.compareSync(current_password, user.password)) {
      throw new AppError('Current password is incorrect.', 401);
    }
    db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
      bcrypt.hashSync(new_password, 10),
      req.user.id
    );
    createNotification(db, {
      userId: req.user.id,
      type: 'account',
      title: 'Password Updated',
      message: 'Your account password was changed successfully.'
    });
    res.json({ ok: true, message: 'Password updated successfully.' });
  })
);

router.post(
  '/logout',
  requireAuth(),
  asyncHandler((_req, res) => {
    res.json({ ok: true, message: 'Logged out successfully.' });
  })
);

module.exports = router;
