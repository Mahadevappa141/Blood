const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'blood.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS banks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT,
      phone TEXT NOT NULL,
      email TEXT,
      lat REAL,
      lng REAL,
      license_no TEXT,
      operating_hours TEXT DEFAULT '24/7 Emergency Service',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'bank')),
      bank_id INTEGER REFERENCES banks(id),
      blood_group TEXT,
      age INTEGER,
      gender TEXT,
      city TEXT,
      address TEXT,
      lat REAL,
      lng REAL,
      last_donation TEXT,
      available INTEGER NOT NULL DEFAULT 1,
      total_donations INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory (
      bank_id INTEGER NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      blood_group TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 0 CHECK(units >= 0),
      min_threshold INTEGER NOT NULL DEFAULT 5,
      updated TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (bank_id, blood_group)
    );

    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER NOT NULL REFERENCES users(id),
      patient TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 1 CHECK(units >= 1),
      hospital TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL,
      lng REAL,
      contact TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'urgent' CHECK(urgency IN ('normal', 'urgent', 'critical')),
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'fulfilled', 'cancelled')),
      created TEXT DEFAULT CURRENT_TIMESTAMP,
      updated TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      donor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'pledged' CHECK(status IN ('pledged', 'completed', 'declined')),
      created TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (request_id, donor_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL DEFAULT 'account' CHECK(type IN ('emergency', 'response', 'status', 'stock', 'account')),
      title TEXT NOT NULL DEFAULT 'Notification',
      message TEXT NOT NULL,
      request_id INTEGER REFERENCES requests(id) ON DELETE SET NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS donation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      request_id INTEGER REFERENCES requests(id) ON DELETE SET NULL,
      bank_id INTEGER REFERENCES banks(id) ON DELETE SET NULL,
      blood_group TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 1,
      donation_date TEXT NOT NULL,
      location TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'recorded' CHECK(status IN ('verified', 'recorded')),
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bank_id INTEGER NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      blood_group TEXT NOT NULL,
      previous_units INTEGER NOT NULL,
      new_units INTEGER NOT NULL,
      change_amount INTEGER NOT NULL,
      reason TEXT,
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_users_role_bg ON users(role, blood_group);
    CREATE INDEX IF NOT EXISTS idx_requests_status_urgency ON requests(status, urgency);
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_inv_history_bank ON inventory_history(bank_id, created);
  `);
}

function seedDatabase() {
  const bankCount = db.prepare('SELECT COUNT(*) AS c FROM banks').get().c;
  if (bankCount > 0) return;

  const insertBank = db.prepare(`
    INSERT INTO banks (name, city, address, phone, email, lat, lng, license_no, operating_hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const banksData = [
    ['City Central Blood Bank', 'Delhi', '14 Ring Road, AIIMS Enclave, New Delhi', '011-26590001', 'central.delhi@lifeline.org', 28.6139, 77.2090, 'DL-BB-2024-001', '24/7 Emergency Service'],
    ['Lifeline Blood Centre', 'Mumbai', '42 Dr. E. Moses Road, Worli, Mumbai', '022-24920002', 'centre.mumbai@lifeline.org', 19.0760, 72.8777, 'MH-BB-2024-019', '24/7 Emergency Service'],
    ['Red Drop Blood Bank', 'Chennai', '88 Greams Lane, Thousand Lights, Chennai', '044-28290003', 'reddrop.chennai@lifeline.org', 13.0827, 80.2707, 'TN-BB-2024-042', '06:00 AM - 11:00 PM (On-Call 24/7)'],
    ['Metro Care Blood Institute', 'Bengaluru', '19 Residency Road, Ashok Nagar, Bengaluru', '080-22210004', 'metro.blr@lifeline.org', 12.9716, 77.5946, 'KA-BB-2024-087', '24/7 Emergency Service']
  ];

  const bankIds = banksData.map((b) => insertBank.run(...b).lastInsertRowid);

  const stockMatrix = [
    { 'A+': 18, 'A-': 4, 'B+': 22, 'B-': 3, 'AB+': 11, 'AB-': 2, 'O+': 26, 'O-': 3 },
    { 'A+': 14, 'A-': 7, 'B+': 16, 'B-': 4, 'AB+': 9, 'AB-': 5, 'O+': 19, 'O-': 2 },
    { 'A+': 12, 'A-': 5, 'B+': 15, 'B-': 6, 'AB+': 8, 'AB-': 3, 'O+': 21, 'O-': 4 },
    { 'A+': 16, 'A-': 6, 'B+': 19, 'B-': 5, 'AB+': 10, 'AB-': 4, 'O+': 24, 'O-': 5 }
  ];

  const insertInv = db.prepare('INSERT INTO inventory (bank_id, blood_group, units, min_threshold) VALUES (?, ?, ?, ?)');
  bankIds.forEach((bankId, idx) => {
    Object.entries(stockMatrix[idx]).forEach(([group, units]) => {
      insertInv.run(bankId, group, units, 5);
    });
  });

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, phone, password, role, bank_id, blood_group, age, gender, city, address, lat, lng, last_donation, available, total_donations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const staffHash = bcrypt.hashSync('bank123', 10);
  const staff2Hash = bcrypt.hashSync('staff123', 10);
  const donorHash = bcrypt.hashSync('donor123', 10);

  const staff1Id = insertUser.run(
    'Dr. Ananya Verma', 'bank@demo.com', '+91-9811001100', staffHash, 'bank', bankIds[0],
    'O+', 34, 'Female', 'Delhi', 'City Central Blood Bank Wing B', 28.6139, 77.2090, null, 0, 0
  ).lastInsertRowid;

  insertUser.run(
    'Rajesh Kulkarni', 'staff.mumbai@lifeline.org', '+91-9820002200', staff2Hash, 'bank', bankIds[1],
    'A+', 39, 'Male', 'Mumbai', 'Lifeline Blood Centre Worli', 19.0760, 72.8777, null, 0, 0
  );

  // Seed demo donor + diverse compatible donors
  const daysAgo = (days) => {
    const d = new Date(Date.now() - days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  const donor1Id = insertUser.run(
    'Aarav Sharma', 'donor@demo.com', '+91-9876543210', donorHash, 'user', null,
    'O+', 27, 'Male', 'Delhi', 'Connaught Place, New Delhi', 28.6289, 77.2150, daysAgo(118), 1, 4
  ).lastInsertRowid;

  const donor2Id = insertUser.run(
    'Priya Nair', 'priya.nair@example.com', '+91-9811223344', donorHash, 'user', null,
    'O-', 25, 'Female', 'Delhi', 'Saket, South Delhi', 28.5245, 77.2066, daysAgo(140), 1, 3
  ).lastInsertRowid;

  const donor3Id = insertUser.run(
    'Kabir Mehta', 'kabir.mehta@example.com', '+91-9899112233', donorHash, 'user', null,
    'A+', 31, 'Male', 'Delhi', 'Karol Bagh, Delhi', 28.6514, 77.1907, daysAgo(105), 1, 2
  ).lastInsertRowid;

  const donor4Id = insertUser.run(
    'Sneha Iyer', 'sneha.iyer@example.com', '+91-9820445566', donorHash, 'user', null,
    'B+', 29, 'Female', 'Mumbai', 'Bandra West, Mumbai', 19.0596, 72.8295, daysAgo(35), 1, 2
  ).lastInsertRowid;

  const donor5Id = insertUser.run(
    'Vikram Reddy', 'vikram.reddy@example.com', '+91-9840778899', donorHash, 'user', null,
    'AB+', 33, 'Male', 'Chennai', 'Adyar, Chennai', 13.0012, 80.2565, daysAgo(150), 1, 5
  ).lastInsertRowid;

  const donor6Id = insertUser.run(
    'Meera Krishnan', 'meera.k@example.com', '+91-9880334455', donorHash, 'user', null,
    'A-', 26, 'Female', 'Bengaluru', 'Indiranagar, Bengaluru', 12.9784, 77.6408, null, 1, 1
  ).lastInsertRowid;

  // Seed emergency requests
  const insertReq = db.prepare(`
    INSERT INTO requests (requester_id, patient, blood_group, units, hospital, city, lat, lng, contact, urgency, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const req1Id = insertReq.run(
    donor3Id, 'Rohan Kapoor', 'O+', 2, 'AIIMS Trauma Centre', 'Delhi', 28.5672, 77.2100,
    '+91-9899112233', 'critical', 'Emergency post-operative transfusion needed immediately at ICU Ward 4.', 'open'
  ).lastInsertRowid;

  const req2Id = insertReq.run(
    donor4Id, 'Neha Deshmukh', 'B+', 1, 'KEM Memorial Hospital', 'Mumbai', 19.0028, 72.8421,
    '+91-9820445566', 'urgent', 'Scheduled surgery support required by tomorrow morning.', 'open'
  ).lastInsertRowid;

  const req3Id = insertReq.run(
    donor5Id, 'Arjun Subramanian', 'AB+', 2, 'Apollo Specialty Hospital', 'Chennai', 13.0633, 80.2518,
    '+91-9840778899', 'normal', 'Thalassemia routine transfusion support.', 'open'
  ).lastInsertRowid;

  const req4Id = insertReq.run(
    donor1Id, 'Sunita Verma', 'O+', 1, 'Safdarjung Hospital', 'Delhi', 28.5681, 77.2063,
    '+91-9876543210', 'urgent', 'Maternity ward transfusion completed successfully.', 'fulfilled'
  ).lastInsertRowid;

  // Seed donor response
  db.prepare('INSERT INTO responses (request_id, donor_id, message, status) VALUES (?, ?, ?, ?)')
    .run(req4Id, donor2Id, 'Donated 1 unit at Safdarjung blood wing.', 'completed');

  // Seed donation history for Aarav (donor@demo.com)
  const insertDonation = db.prepare(`
    INSERT INTO donation_history (donor_id, request_id, bank_id, blood_group, units, donation_date, location, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDonation.run(donor1Id, null, bankIds[0], 'O+', 1, daysAgo(118), 'City Central Blood Bank, Delhi', 'Voluntary whole blood donation', 'verified');
  insertDonation.run(donor1Id, null, bankIds[0], 'O+', 1, daysAgo(225), 'AIIMS Blood Donation Camp, Delhi', 'Community drive participation', 'verified');
  insertDonation.run(donor1Id, null, bankIds[0], 'O+', 1, daysAgo(330), 'City Central Blood Bank, Delhi', 'Regular quarterly donation', 'verified');
  insertDonation.run(donor1Id, null, null, 'O+', 1, daysAgo(440), 'Red Cross Mobile Unit, Delhi', 'First-time camp donation', 'verified');
  insertDonation.run(donor2Id, req4Id, bankIds[0], 'O-', 1, daysAgo(140), 'Safdarjung Hospital, Delhi', 'Emergency response donation', 'verified');

  // Seed inventory history for City Central Blood Bank
  const insertInvHistory = db.prepare(`
    INSERT INTO inventory_history (bank_id, staff_id, blood_group, previous_units, new_units, change_amount, reason, created)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  insertInvHistory.run(bankIds[0], staff1Id, 'O+', 20, 26, 6, 'Voluntary donor camp collection', '-2 days');
  insertInvHistory.run(bankIds[0], staff1Id, 'A-', 7, 4, -3, 'Issued to AIIMS Trauma ICU', '-1 days');
  insertInvHistory.run(bankIds[0], staff1Id, 'O-', 5, 3, -2, 'Emergency neonatal unit dispatch', '-12 hours');
  insertInvHistory.run(bankIds[0], staff1Id, 'B+', 18, 22, 4, 'Morning component processing', '-4 hours');

  // Seed notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, request_id, is_read)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(donor1Id, 'emergency', 'Critical Blood Request Nearby', 'CRITICAL: O+ blood needed at AIIMS Trauma Centre, Delhi (2 units).', req1Id, 0);
  insertNotif.run(donor1Id, 'account', 'Eligibility Status Active', '90+ days have passed since your last donation. You are eligible to donate again!', null, 0);
  insertNotif.run(donor2Id, 'emergency', 'Critical Match: O- Donor Needed', 'Your O- blood group is compatible with an open Critical request at AIIMS Trauma Centre, Delhi.', req1Id, 0);
  insertNotif.run(staff1Id, 'stock', 'Low Stock Alert: AB- & O-', 'AB- (2 units), O- (3 units), B- (3 units), and A- (4 units) are below the 5-unit safety threshold.', null, 0);
  insertNotif.run(staff1Id, 'emergency', 'Critical Request in Delhi', 'AIIMS Trauma Centre requested 2 units of O+ blood (Critical).', req1Id, 0);
}

initSchema();
seedDatabase();

module.exports = db;
