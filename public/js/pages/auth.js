window.LifeLine = window.LifeLine || {};

LifeLine.auth = {
  togglePassword(inputId, btn) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    btn.textContent = isPass ? 'Hide' : 'Show';
  },

  openForgotPassword(roleHint = 'donor') {
    LifeLine.openModal(`
      <h3 style="margin-bottom:8px">Reset Password</h3>
      <p style="color:var(--ink-secondary);font-size:0.9rem;margin-bottom:16px">
        Enter your registered ${roleHint === 'staff' ? 'staff' : 'donor'} email address to initiate password recovery.
      </p>
      <div id="fp-msg"></div>
      <form onsubmit="LifeLine.auth.submitForgotPassword(event)">
        <div class="form-group">
          <label class="form-label">Email Address</label>
          <input id="fp-email" type="email" class="form-control" required placeholder="you@example.com" />
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px">
          <button type="button" class="btn btn-secondary" onclick="LifeLine.closeModal()">Close</button>
          <button type="submit" class="btn btn-primary">Send Recovery Request</button>
        </div>
      </form>
    `);
  },

  async submitForgotPassword(e) {
    e.preventDefault();
    const msg = document.getElementById('fp-msg');
    try {
      const res = await LifeLine.api('/forgot-password', 'POST', { email: document.getElementById('fp-email').value });
      msg.innerHTML = `<div class="form-success">${LifeLine.esc(res.message)}</div>`;
    } catch (err) {
      msg.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    }
  },

  renderDonorLogin() {
    document.getElementById('root').innerHTML = `
      ${LifeLine.landing.renderNavbar('login')}
      <section class="auth-page fade-in">
        <div class="auth-split">
          <div class="auth-aside donor-theme">
            <div>
              <span class="pill" style="background:rgba(255,255,255,0.18);color:#fff;margin-bottom:18px">Donor &amp; Recipient Portal</span>
              <h2 style="font-size:1.9rem;margin-bottom:12px">Welcome Back, Lifesaver</h2>
              <p style="opacity:0.9;font-size:0.96rem">
                Sign in to manage your availability, respond to nearby emergencies, locate compatible donors, and track your 90-day donation eligibility.
              </p>
            </div>
            <div style="background:rgba(255,255,255,0.14);border-radius:14px;padding:16px;font-size:0.86rem">
              <strong style="display:block;margin-bottom:6px">Demo Donor Credentials</strong>
              <div>Email: <code>donor@demo.com</code></div>
              <div>Password: <code>donor123</code></div>
              <button type="button" class="btn btn-sm" style="margin-top:10px;background:#fff;color:var(--red-deep)" onclick="LifeLine.auth.fillDemo('donor')">
                Fill Demo Donor
              </button>
            </div>
          </div>

          <div class="auth-main">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
              <h2>Donor / User Login</h2>
              <a href="#/home" onclick="LifeLine.navigate('home');return false;" style="font-size:0.86rem;font-weight:600">← Back to Homepage</a>
            </div>
            <div id="login-err"></div>
            <form onsubmit="LifeLine.auth.submitDonorLogin(event)">
              <div class="form-group">
                <label class="form-label" for="dl-email">Email Address</label>
                <input id="dl-email" type="email" class="form-control" required placeholder="donor@demo.com" />
              </div>
              <div class="form-group">
                <label class="form-label" for="dl-pass">Password</label>
                <div class="input-wrap">
                  <input id="dl-pass" type="password" class="form-control" required placeholder="Enter your password" />
                  <button type="button" class="password-toggle" onclick="LifeLine.auth.togglePassword('dl-pass', this)">Show</button>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;font-size:0.88rem">
                <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer">
                  <input id="dl-remember" type="checkbox" checked /> Remember me
                </label>
                <button type="button" class="btn-ghost" style="border:0;cursor:pointer;color:var(--red-deep);font-weight:600" onclick="LifeLine.auth.openForgotPassword('donor')">
                  Forgot password?
                </button>
              </div>
              <button type="submit" id="dl-btn" class="btn btn-primary" style="width:100%">Log In to Donor Dashboard</button>
            </form>

            <div style="margin-top:22px;padding-top:18px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:0.88rem">
              <span>New to LifeLine? <a href="#/register" onclick="LifeLine.navigate('register');return false;"><strong>Register as a New Donor</strong></a></span>
              <a href="#/staff-login" onclick="LifeLine.navigate('staff-login');return false;" style="color:var(--purple);font-weight:600">Blood Bank Staff? →</a>
            </div>
          </div>
        </div>
      </section>`;
  },

  renderStaffLogin() {
    document.getElementById('root').innerHTML = `
      ${LifeLine.landing.renderNavbar('staff-login')}
      <section class="auth-page fade-in">
        <div class="auth-split">
          <div class="auth-aside staff-theme">
            <div>
              <span class="pill" style="background:rgba(255,255,255,0.16);color:#fff;margin-bottom:18px">${LifeLine.icons.shield} Role-Verified Clinical Access</span>
              <h2 style="font-size:1.9rem;margin-bottom:12px">Blood Bank Staff Portal</h2>
              <p style="opacity:0.9;font-size:0.96rem">
                Authorized personnel only. Manage blood group inventory, receive low-stock alerts, review emergency hospital requests, and generate monthly inventory reports.
              </p>
            </div>
            <div style="background:rgba(255,255,255,0.12);border-radius:14px;padding:16px;font-size:0.86rem">
              <strong style="display:block;margin-bottom:6px">Demo Blood Bank Staff Account</strong>
              <div>Email: <code>bank@demo.com</code></div>
              <div>Password: <code>bank123</code></div>
              <button type="button" class="btn btn-sm" style="margin-top:10px;background:#fff;color:var(--navy)" onclick="LifeLine.auth.fillDemo('staff')">
                Fill Demo Staff
              </button>
            </div>
          </div>

          <div class="auth-main">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
              <h2>Staff / Blood Bank Login</h2>
              <a href="#/home" onclick="LifeLine.navigate('home');return false;" style="font-size:0.86rem;font-weight:600">← Homepage</a>
            </div>
            <div class="disclaimer-banner" style="margin-bottom:16px">
              <span>🔒</span>
              <span>Staff authentication is strictly verified on the backend. Public registration cannot create staff accounts.</span>
            </div>
            <div id="staff-login-err"></div>
            <form onsubmit="LifeLine.auth.submitStaffLogin(event)">
              <div class="form-group">
                <label class="form-label" for="sl-email">Staff Email Address</label>
                <input id="sl-email" type="email" class="form-control" required placeholder="bank@demo.com" />
              </div>
              <div class="form-group">
                <label class="form-label" for="sl-pass">Staff Password</label>
                <div class="input-wrap">
                  <input id="sl-pass" type="password" class="form-control" required placeholder="Enter staff password" />
                  <button type="button" class="password-toggle" onclick="LifeLine.auth.togglePassword('sl-pass', this)">Show</button>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;font-size:0.88rem">
                <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer">
                  <input id="sl-remember" type="checkbox" checked /> Keep session active
                </label>
                <button type="button" class="btn-ghost" style="border:0;cursor:pointer;color:var(--purple);font-weight:600" onclick="LifeLine.auth.openForgotPassword('staff')">
                  Forgot password?
                </button>
              </div>
              <button type="submit" id="sl-btn" class="btn btn-purple" style="width:100%">Secure Staff Sign In</button>
            </form>

            <div style="margin-top:22px;padding-top:18px;border-top:1px solid var(--border);font-size:0.88rem">
              Looking for donor services? <a href="#/login" onclick="LifeLine.navigate('login');return false;"><strong>Switch to Donor Login</strong></a>
            </div>
          </div>
        </div>
      </section>`;
  },

  renderRegister() {
    document.getElementById('root').innerHTML = `
      ${LifeLine.landing.renderNavbar('register')}
      <section class="auth-page fade-in">
        <div class="card" style="width:100%;max-width:780px;padding:34px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:20px">
            <div>
              <span class="pill pill-red" style="margin-bottom:8px">Become a Voluntary Blood Donor</span>
              <h2>Create Your LifeLine Donor Account</h2>
            </div>
            <a href="#/home" onclick="LifeLine.navigate('home');return false;" style="font-size:0.88rem;font-weight:600">← Back to Homepage</a>
          </div>

          <div id="reg-err"></div>
          <form onsubmit="LifeLine.auth.submitRegister(event)">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="rg-name">Full Name *</label>
                <input id="rg-name" class="form-control" required minlength="2" placeholder="e.g., Priya Sharma" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-email">Email Address *</label>
                <input id="rg-email" type="email" class="form-control" required placeholder="priya@example.com" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-phone">Phone Number *</label>
                <input id="rg-phone" type="tel" class="form-control" required placeholder="+91-9876543210" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-bg">Blood Group *</label>
                <select id="rg-bg" class="form-control" required>${LifeLine.bloodOptions('', 'Select Blood Group')}</select>
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-pass">Password (6+ chars) *</label>
                <div class="input-wrap">
                  <input id="rg-pass" type="password" class="form-control" required minlength="6" placeholder="Minimum 6 characters" />
                  <button type="button" class="password-toggle" onclick="LifeLine.auth.togglePassword('rg-pass', this)">Show</button>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-cpass">Confirm Password *</label>
                <div class="input-wrap">
                  <input id="rg-cpass" type="password" class="form-control" required minlength="6" placeholder="Re-enter password" />
                  <button type="button" class="password-toggle" onclick="LifeLine.auth.togglePassword('rg-cpass', this)">Show</button>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-age">Age (18 – 65 years) *</label>
                <input id="rg-age" type="number" class="form-control" required min="18" max="65" placeholder="e.g., 25" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-gender">Gender (Optional)</label>
                <select id="rg-gender" class="form-control">
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-city">City *</label>
                <input id="rg-city" class="form-control" required placeholder="e.g., Delhi" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rg-last">Last Blood Donation Date (Optional)</label>
                <input id="rg-last" type="date" class="form-control" max="${new Date().toISOString().slice(0, 10)}" />
              </div>
              <div class="form-group full">
                <label class="form-label" for="rg-addr">Address (Optional)</label>
                <input id="rg-addr" class="form-control" placeholder="Street, locality or landmark" />
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin:6px 0 18px;padding:12px 14px;background:var(--bg-muted);border-radius:12px">
              <label style="display:inline-flex;align-items:center;gap:8px;font-weight:600;cursor:pointer">
                <input id="rg-avail" type="checkbox" checked /> I am currently available to donate blood
              </label>
              <button type="button" class="btn btn-secondary btn-sm" onclick="LifeLine.auth.captureLocation('rg-loc-status')">
                ${LifeLine.icons.pin} <span id="rg-loc-status">Detect GPS Location (Optional)</span>
              </button>
            </div>

            <button type="submit" id="rg-btn" class="btn btn-primary btn-lg" style="width:100%">Create Donor Account</button>
          </form>

          <p style="margin-top:16px;font-size:0.84rem;color:var(--ink-muted)">
            Note: Public registration creates Donor/User accounts only. Already registered? <a href="#/login" onclick="LifeLine.navigate('login');return false;"><strong>Log in here</strong></a>.
          </p>
        </div>
      </section>`;
  },

  fillDemo(type) {
    if (type === 'donor') {
      document.getElementById('dl-email').value = 'donor@demo.com';
      document.getElementById('dl-pass').value = 'donor123';
    } else {
      document.getElementById('sl-email').value = 'bank@demo.com';
      document.getElementById('sl-pass').value = 'bank123';
    }
  },

  async captureLocation(labelId) {
    const lbl = document.getElementById(labelId);
    if (lbl) lbl.textContent = 'Detecting...';
    const loc = await LifeLine.locate();
    if (lbl) {
      lbl.textContent = loc ? `GPS Ready (${loc.lat}, ${loc.lng})` : 'GPS Unavailable';
    }
  },

  async submitDonorLogin(e) {
    e.preventDefault();
    const errEl = document.getElementById('login-err');
    const btn = document.getElementById('dl-btn');
    errEl.innerHTML = '';
    btn.disabled = true;
    try {
      const remember = document.getElementById('dl-remember').checked;
      const data = await LifeLine.api('/login', 'POST', {
        email: document.getElementById('dl-email').value,
        password: document.getElementById('dl-pass').value,
        portal: 'user'
      });
      LifeLine.setToken(data.token, remember);
      LifeLine.state.user = data.user;
      LifeLine.toast(`Welcome back, ${data.user.name}!`, 'success');
      LifeLine.state.dashTab = 'overview';
      LifeLine.navigate('dashboard');
    } catch (err) {
      errEl.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  },

  async submitStaffLogin(e) {
    e.preventDefault();
    const errEl = document.getElementById('staff-login-err');
    const btn = document.getElementById('sl-btn');
    errEl.innerHTML = '';
    btn.disabled = true;
    try {
      const remember = document.getElementById('sl-remember').checked;
      const data = await LifeLine.api('/staff/login', 'POST', {
        email: document.getElementById('sl-email').value,
        password: document.getElementById('sl-pass').value
      });
      LifeLine.setToken(data.token, remember);
      LifeLine.state.user = data.user;
      LifeLine.toast(`Authenticated as Blood Bank Staff (${data.user.bank?.name || 'Staff'})`, 'success');
      LifeLine.state.staffTab = 'overview';
      LifeLine.navigate('staff-dashboard');
    } catch (err) {
      errEl.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  },

  async submitRegister(e) {
    e.preventDefault();
    const errEl = document.getElementById('reg-err');
    const btn = document.getElementById('rg-btn');
    errEl.innerHTML = '';

    const pass = document.getElementById('rg-pass').value;
    const cpass = document.getElementById('rg-cpass').value;
    if (pass !== cpass) {
      errEl.innerHTML = '<div class="form-error">Password and Confirm Password do not match.</div>';
      return;
    }

    btn.disabled = true;
    try {
      const loc = LifeLine.state.loc || {};
      const payload = {
        name: document.getElementById('rg-name').value,
        email: document.getElementById('rg-email').value,
        phone: document.getElementById('rg-phone').value,
        password: pass,
        confirm_password: cpass,
        blood_group: document.getElementById('rg-bg').value,
        age: Number(document.getElementById('rg-age').value),
        gender: document.getElementById('rg-gender').value,
        city: document.getElementById('rg-city').value,
        address: document.getElementById('rg-addr').value,
        last_donation: document.getElementById('rg-last').value || null,
        available: document.getElementById('rg-avail').checked,
        ...loc
      };

      const data = await LifeLine.api('/register', 'POST', payload);
      LifeLine.setToken(data.token, true);
      LifeLine.state.user = data.user;
      LifeLine.toast('Registration successful! Welcome to LifeLine.', 'success');
      LifeLine.state.dashTab = 'overview';
      LifeLine.navigate('dashboard');
    } catch (err) {
      errEl.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  }
};
