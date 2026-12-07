window.LifeLine = window.LifeLine || {};

LifeLine.GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

LifeLine.DONORS_FOR = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-']
};

LifeLine.RECIPIENTS_FOR = {
  'A+': ['A+', 'AB+'],
  'A-': ['A+', 'A-', 'AB+', 'AB-'],
  'B+': ['B+', 'AB+'],
  'B-': ['B+', 'B-', 'AB+', 'AB-'],
  'AB+': ['AB+'],
  'AB-': ['AB+', 'AB-'],
  'O+': ['A+', 'B+', 'AB+', 'O+'],
  'O-': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
};

LifeLine.MEDICAL_DISCLAIMER =
  'Informational matching only: blood compatibility and 90-day eligibility indicators do not replace laboratory blood typing, screening, or hospital blood bank crossmatching.';

LifeLine.state = {
  user: null,
  loc: null,
  unread: 0,
  notifications: [],
  route: 'home',
  dashTab: 'overview',
  staffTab: 'overview'
};

LifeLine.getToken = () => localStorage.getItem('lifeline_token') || sessionStorage.getItem('lifeline_token');

LifeLine.setToken = (token, remember = true) => {
  localStorage.removeItem('lifeline_token');
  sessionStorage.removeItem('lifeline_token');
  if (!token) return;
  if (remember) localStorage.setItem('lifeline_token', token);
  else sessionStorage.setItem('lifeline_token', token);
};

LifeLine.api = async (path, method = 'GET', body = undefined) => {
  const token = LifeLine.getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 401 && path !== '/login' && path !== '/staff/login') {
      LifeLine.setToken(null);
      LifeLine.state.user = null;
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
};

LifeLine.locate = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        LifeLine.state.loc = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5))
        };
        resolve(LifeLine.state.loc);
      },
      () => resolve(null),
      { timeout: 6000 }
    );
  });
