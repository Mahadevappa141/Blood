const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Preserved blood compatibility map: which donor groups can give RBCs to a recipient group
const DONORS_FOR = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': GROUPS,
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-']
};

const RECIPIENTS_FOR = GROUPS.reduce((acc, donorGroup) => {
  acc[donorGroup] = GROUPS.filter((recipientGroup) => DONORS_FOR[recipientGroup].includes(donorGroup));
  return acc;
}, {});

const DONATION_INTERVAL_DAYS = 90;
const MEDICAL_DISCLAIMER =
  'Informational matching only. Compatibility results and eligibility estimates do not replace clinical blood typing, infectious disease screening, or hospital blood bank crossmatching.';

function km(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const h =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function getEligibilityInfo(lastDonationDate, available = 1) {
  if (!lastDonationDate) {
    return {
      eligibleByDate: true,
      isEligible: Boolean(available),
      daysSinceLast: null,
      daysRemaining: 0,
      nextEligibleDate: null,
      statusText: available ? 'Eligible to donate now' : 'Currently marked unavailable'
    };
  }

  const last = new Date(lastDonationDate);
  if (Number.isNaN(last.getTime())) {
    return {
      eligibleByDate: true,
      isEligible: Boolean(available),
      daysSinceLast: null,
      daysRemaining: 0,
      nextEligibleDate: null,
      statusText: available ? 'Eligible to donate now' : 'Currently marked unavailable'
    };
  }

  const now = new Date();
  const diffDays = Math.floor((now.getTime() - last.getTime()) / 86400000);
  const daysRemaining = Math.max(0, DONATION_INTERVAL_DAYS - diffDays);
  const nextDate = new Date(last.getTime() + DONATION_INTERVAL_DAYS * 86400000);
  const eligibleByDate = diffDays >= DONATION_INTERVAL_DAYS;
  const isEligible = Boolean(available) && eligibleByDate;

  let statusText = 'Eligible to donate now';
  if (!eligibleByDate) {
    statusText = `Wait ${daysRemaining} more day(s) (90-day medical recovery rule)`;
  } else if (!available) {
    statusText = 'Temporarily marked unavailable by donor';
  }

  return {
    eligibleByDate,
    isEligible,
    daysSinceLast: Math.max(0, diffDays),
    daysRemaining,
    nextEligibleDate: nextDate.toISOString().slice(0, 10),
    statusText
  };
}

function eligibleSqlFilter() {
  return `available = 1 AND role = 'user' AND (last_donation IS NULL OR last_donation <= date('now', '-90 day'))`;
}

/**
 * Find eligible compatible donors within maxDistanceKm (default 25 km) or matching city.
 * Preserves existing blood compatibility + 90-day eligibility + 25km/city rules.
 */
function matchDonors(db, bloodGroup, { lat = null, lng = null, city = '', excludeId = 0, compatible = true, maxDistanceKm = 25, includeUnavailable = false } = {}) {
  if (!GROUPS.includes(bloodGroup)) {
    throw new Error('Invalid blood group.');
  }

  const targetGroups = compatible ? DONORS_FOR[bloodGroup] : [bloodGroup];
  const placeholders = targetGroups.map(() => '?').join(',');
  const baseFilter = includeUnavailable ? `role = 'user'` : eligibleSqlFilter();

  const rows = db
    .prepare(
      `SELECT id, name, phone, blood_group, age, city, lat, lng, last_donation, available, total_donations
       FROM users
       WHERE ${baseFilter} AND id != ? AND blood_group IN (${placeholders})`
    )
    .all(excludeId || 0, ...targetGroups);

  const normalizedCity = (city || '').trim().toLowerCase();

  return rows
    .map((d) => {
      const distance =
        lat != null && lng != null && d.lat != null && d.lng != null
          ? Number(km(lat, lng, d.lat, d.lng).toFixed(1))
          : null;
      const eligibility = getEligibilityInfo(d.last_donation, d.available);
      return {
        ...d,
        distance,
        exact_match: d.blood_group === bloodGroup,
        eligibility
      };
    })
    .filter((d) => {
      if (lat != null && lng != null && d.distance != null) {
        if (maxDistanceKm == null) return true;
        return d.distance <= maxDistanceKm || (normalizedCity && (d.city || '').trim().toLowerCase() === normalizedCity);
      }
      if (normalizedCity) {
        return (d.city || '').trim().toLowerCase() === normalizedCity;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.distance != null && b.distance != null) return a.distance - b.distance;
      if (a.distance != null) return -1;
      if (b.distance != null) return 1;
      return (b.exact_match ? 1 : 0) - (a.exact_match ? 1 : 0);
    });
}

module.exports = {
  GROUPS,
  DONORS_FOR,
  RECIPIENTS_FOR,
  DONATION_INTERVAL_DAYS,
  MEDICAL_DISCLAIMER,
  km,
  getEligibilityInfo,
  eligibleSqlFilter,
  matchDonors
};
