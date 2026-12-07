function createNotification(db, { userId, type = 'account', title, message, requestId = null }) {
  return db
    .prepare(
      `INSERT INTO notifications (user_id, type, title, message, request_id)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(userId, type, title, message, requestId);
}

function notifyBankStaffLowStock(db, bankId, bloodGroup, units, threshold) {
  if (units >= threshold) return;
  const staffMembers = db.prepare(`SELECT id FROM users WHERE role = 'bank' AND bank_id = ?`).all(bankId);
  const bank = db.prepare(`SELECT name FROM banks WHERE id = ?`).get(bankId);
  const title = `Low Stock Alert: ${bloodGroup}`;
  const message = `${bank ? bank.name : 'Your blood bank'} has only ${units} unit(s) of ${bloodGroup} remaining (threshold: ${threshold}).`;
  staffMembers.forEach((s) => {
    createNotification(db, { userId: s.id, type: 'stock', title, message });
  });
}

module.exports = {
  createNotification,
  notifyBankStaffLowStock
};
