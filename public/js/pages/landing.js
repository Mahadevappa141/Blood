window.LifeLine = window.LifeLine || {};

LifeLine.landing = {
  selectedGroup: 'O+',
  stats: { donors: 0, open: 0, total_requests: 0, successful_donations: 0, banks: 0 },

  renderNavbar(activeRoute = 'home') {
    const u = LifeLine.state.user;
    return `
      <header class="navbar">
        <div class="container navbar-inner">
          <a class="brand" href="#/home" onclick="LifeLine.navigate('home');return false;">
            <div class="brand-mark">${LifeLine.icons.drop}</div>
            <div class="brand-text">
              <span class="brand-name">LifeLine</span>
              <span class="brand-tag">Every Drop Counts. Every Life Matters.</span>
            </div>
          </a>

          <nav class="nav-links" aria-label="Primary Navigation">
            <button class="nav-link ${activeRoute === 'home' ? 'active' : ''}" onclick="LifeLine.navigate('home')">Home</button>
            <button class="nav-link" onclick="LifeLine.scrollToSection('how-it-works')">How It Works</button>
            <button class="nav-link" onclick="LifeLine.scrollToSection('blood-guide')">Blood Guide</button>
            <button class="nav-link" onclick="LifeLine.scrollToSection('about-lifeline')">About LifeLine</button>
            <button class="nav-link" onclick="LifeLine.scrollToSection('faq')">FAQ</button>
          </nav>

          <div class="nav-actions">
            <button class="icon-btn" onclick="LifeLine.toggleTheme()" title="Toggle Light/Dark Mode" aria-label="Toggle Theme">
              ${LifeLine.themeIcon()}
            </button>
            ${
              u
                ? `<button class="btn btn-primary btn-sm" onclick="LifeLine.navigate('${u.role === 'bank' ? 'staff-dashboard' : 'dashboard'}')">
                    Open Dashboard
                  </button>`
                : `<button class="btn btn-ghost btn-sm hide-sm" onclick="LifeLine.navigate('staff-login')">Staff Portal</button>
                   <button class="btn btn-secondary btn-sm hide-sm" onclick="LifeLine.navigate('login')">Donor Login</button>
                   <button class="btn btn-primary btn-sm" onclick="LifeLine.navigate('register')">Become a Donor</button>`
            }
            <button class="mobile-menu-btn" onclick="document.getElementById('mobile-drawer').classList.toggle('open')" aria-label="Menu">
              ${LifeLine.icons.menu}
            </button>
          </div>
        </div>
        <div id="mobile-drawer" class="mobile-drawer">
          <button class="nav-link" style="text-align:left" onclick="LifeLine.navigate('home')">Home</button>
          <button class="nav-link" style="text-align:left" onclick="LifeLine.scrollToSection('how-it-works')">How LifeLine Works</button>
          <button class="nav-link" style="text-align:left" onclick="LifeLine.scrollToSection('blood-guide')">Blood Group Guide</button>
          <button class="nav-link" style="text-align:left" onclick="LifeLine.scrollToSection('about-lifeline')">About LifeLine</button>
          <button class="nav-link" style="text-align:left" onclick="LifeLine.scrollToSection('faq')">FAQ</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:6px">
            <button class="btn btn-secondary btn-sm" onclick="LifeLine.navigate('login')">Donor Login</button>
            <button class="btn btn-purple btn-sm" onclick="LifeLine.navigate('staff-login')">Staff Login</button>
            <button class="btn btn-primary btn-sm" onclick="LifeLine.navigate('register')">Register</button>
          </div>
        </div>
      </header>`;
  },

  async render() {
    const root = document.getElementById('root');
    root.innerHTML = `
      ${this.renderNavbar('home')}
      <main class="fade-in">
        <!-- HERO SECTION -->
        <section class="hero-section">
          <div class="container hero-grid">
            <div>
              <span class="pill pill-red">${LifeLine.icons.pulse} Smart Emergency Blood Network</span>
              <h1 class="hero-title">Donate Blood. Save Lives. <span class="gradient-text">Be Someone's Lifeline.</span></h1>
              <p class="hero-subtitle">
                Every Drop Counts. Every Life Matters. LifeLine connects voluntary blood donors, patients in urgent need, and verified blood banks on a unified real-time platform.
              </p>
              <div class="hero-cta">
                <button class="btn btn-primary btn-lg" onclick="LifeLine.handleHeroCta('register')">
                  ${LifeLine.icons.heart} Become a Donor
                </button>
                <button class="btn btn-purple btn-lg" onclick="LifeLine.handleHeroCta('request')">
                  ${LifeLine.icons.alert} Request Blood
                </button>
              </div>
              <div class="hero-stats" id="hero-stats-grid">
                <div class="hero-stat-box"><div class="hero-stat-val" id="st-donors">...</div><div class="hero-stat-lbl">Registered Donors</div></div>
                <div class="hero-stat-box"><div class="hero-stat-val" id="st-requests" style="color:var(--purple)">...</div><div class="hero-stat-lbl">Emergency Requests</div></div>
                <div class="hero-stat-box"><div class="hero-stat-val" id="st-donations" style="color:var(--green)">...</div><div class="hero-stat-lbl">Successful Donations</div></div>
                <div class="hero-stat-box"><div class="hero-stat-val" id="st-banks" style="color:var(--navy)">...</div><div class="hero-stat-lbl">Registered Blood Banks</div></div>
              </div>
            </div>

            <div class="hero-visual">
              <div class="hero-illustration-card">
                ${LifeLine.heroIllustration()}
                <div class="floating-badge" style="top:-14px;right:14px">
                  <span class="pill pill-green">● Live DB Connected</span>
                </div>
                <div class="floating-badge" style="bottom:-14px;left:16px;animation-delay:1.2s">
                  <span style="color:var(--red-deep)">90-Day Rule</span>
                  <span style="color:var(--ink-muted)">Safety Enforced</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- HOW LIFELINE WORKS -->
        <section id="how-it-works" class="section">
          <div class="container">
            <div class="section-head">
              <span class="pill pill-purple">Simple 4-Step Workflow</span>
              <h2 class="section-title">How LifeLine Works</h2>
              <p class="section-desc">Designed to minimize response delays when every minute matters.</p>
            </div>
            <div class="grid-4">
              ${[
                ['01', 'Register & Set Status', 'Create your donor profile with blood group, city, GPS location, and last donation date.', 'var(--pink-light)', 'var(--red-deep)'],
                ['02', 'Submit or Browse Requests', 'Patients or hospitals post Normal, Urgent, or Critical requests with required units.', 'var(--purple-soft)', 'var(--purple)'],
                ['03', 'Compatible Smart Matching', 'LifeLine automatically matches eligible donors (90+ days since last donation) within 25 km or same city.', 'var(--blue-light)', '#2563EB'],
                ['04', 'Instant Alert & Fulfilment', 'Matched donors receive in-app emergency alerts, respond directly, and track fulfilment.', 'var(--green-soft)', 'var(--green)']
              ]
                .map(
                  ([step, title, desc, bg, color]) => `
                  <div class="card">
                    <div class="feature-icon" style="background:${bg};color:${color};font-weight:800;font-family:var(--font-display)">${step}</div>
                    <h3 style="font-size:1.1rem;margin-bottom:8px">${title}</h3>
                    <p style="color:var(--ink-secondary);font-size:0.92rem">${desc}</p>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </section>

        <!-- WHY CHOOSE LIFELINE -->
        <section class="section section-alt">
          <div class="container">
            <div class="section-head">
              <span class="pill pill-red">Platform Capabilities</span>
              <h2 class="section-title">Why Choose LifeLine</h2>
              <p class="section-desc">Built with role-based security, medical eligibility tracking, and real-time inventory synchronization.</p>
            </div>
            <div class="grid-3">
              ${[
                ['Verified Blood Compatibility', 'Preserves medically accurate ABO & Rh donor-to-recipient matching across all 8 blood groups.', LifeLine.icons.drop, 'pill-red'],
                ['90-Day Recovery Enforcement', 'Automatically calculates next eligible donation date and filters out donors inside the 90-day cooldown.', LifeLine.icons.heart, 'pill-green'],
                ['Priority Emergency Triage', 'Visual escalation for Critical, Urgent, and Normal requests with live responder tracking.', LifeLine.icons.alert, 'pill-orange'],
                ['Blood Bank Staff Portal', 'Dedicated role-verified dashboard for authorized blood bank staff to manage units and low-stock alerts.', LifeLine.icons.hospital, 'pill-purple'],
                ['Geolocation Distance Search', 'Haversine distance calculation finds nearby donors and blood banks with real-time stock visibility.', LifeLine.icons.pin, 'pill-blue'],
                ['Privacy & Role Protection', 'Donor contact details remain protected behind authenticated endpoints with bcrypt + JWT security.', LifeLine.icons.shield, 'pill-green']
              ]
                .map(
                  ([title, desc, icon, cls]) => `
                  <div class="card">
                    <span class="pill ${cls}" style="margin-bottom:12px">${icon}</span>
                    <h3 style="font-size:1.08rem;margin-bottom:8px">${title}</h3>
                    <p style="color:var(--ink-secondary);font-size:0.92rem">${desc}</p>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </section>

        <!-- BLOOD GROUP EXPLORER & AWARENESS -->
        <section id="blood-guide" class="section">
          <div class="container">
            <div class="section-head">
              <span class="pill pill-red">Interactive Compatibility Explorer</span>
              <h2 class="section-title">Blood Group Information &amp; Awareness</h2>
              <p class="section-desc">Select any blood group below to inspect compatible RBC donor and recipient groups.</p>
            </div>

            <div class="bg-selector" id="bg-selector">
              ${LifeLine.GROUPS.map(
                (g) => `<button class="bg-chip ${g === this.selectedGroup ? 'active' : ''}" onclick="LifeLine.landing.selectGroup('${g}')">${g}</button>`
              ).join('')}
            </div>

            <div class="grid-2" style="align-items:stretch">
              <div class="card" id="compat-card"></div>
              <div class="card" style="background:linear-gradient(135deg, var(--pink-light), var(--purple-soft))">
                <span class="pill pill-red" style="margin-bottom:12px">Donation Awareness</span>
                <h3 style="margin-bottom:12px">Why Every Single Donation Matters</h3>
                <ul style="margin:0 0 16px;padding-left:20px;color:var(--ink-secondary);display:flex;flex-direction:column;gap:8px;font-size:0.94rem">
                  <li><strong>One whole blood donation</strong> can be separated into red cells, plasma, and platelets to support multiple patients.</li>
                  <li><strong>90-Day Recovery Rule:</strong> Healthy donors typically wait at least 90 days between whole blood donations, subject to medical screening at the blood bank.</li>
                  <li><strong>Universal Groups:</strong> <strong>O-</strong> is the universal red-cell donor for emergencies, while <strong>AB+</strong> is the universal red-cell recipient.</li>
                </ul>
                <div class="disclaimer-banner">
                  <span>⚕️</span>
                  <span>${LifeLine.MEDICAL_DISCLAIMER}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- SAMPLE TESTIMONIALS -->
        <section class="section section-alt">
          <div class="container">
            <div class="section-head">
              <span class="pill pill-muted">Sample Testimonials (Illustrative Demo Content)</span>
              <h2 class="section-title">Stories from Our Community</h2>
              <p class="section-desc">Clearly labelled sample stories illustrating how donors, families, and blood banks collaborate on LifeLine.</p>
            </div>
            <div class="grid-3">
              ${[
                ['Aarav S. · Sample Donor (O+)', 'Delhi', '"Knowing my 90-day eligibility countdown and receiving a clear hospital alert made stepping up for an emergency effortless."'],
                ['Dr. Ananya V. · Sample Bank Admin', 'City Central Blood Bank', '"Having low-stock alerts alongside live emergency requests lets our staff coordinate O- and AB- reserves without spreadsheet delays."'],
                ['Meera K. · Sample Requester', 'Bengaluru', '"Posting an urgent request alerted compatible donors in our city within seconds and showed us nearby banks with available stock."']
              ]
                .map(
                  ([author, meta, quote]) => `
                  <div class="card">
                    <span class="pill pill-purple" style="margin-bottom:10px">Sample Story</span>
                    <p style="color:var(--ink-secondary);font-size:0.95rem;margin-bottom:16px">${quote}</p>
                    <strong style="display:block;font-size:0.95rem">${author}</strong>
                    <span style="color:var(--ink-muted);font-size:0.82rem">${meta}</span>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </section>

        <!-- ABOUT LIFELINE (PROJECT INFORMATION SECTION) -->
        <section id="about-lifeline" class="section">
          <div class="container">
            <div class="section-head">
              <span class="pill pill-purple">Project Documentation &amp; Architecture</span>
              <h2 class="section-title">About LifeLine</h2>
              <p class="section-desc">
                LifeLine is a smart blood donation and emergency blood management platform designed to connect blood donors, recipients, and blood banks through a centralized digital system.
              </p>
            </div>

            <div class="grid-3" style="margin-bottom:24px">
              <div class="card">
                <span class="pill pill-blue" style="margin-bottom:10px">Project Overview</span>
                <h3 style="font-size:1.1rem;margin-bottom:8px">Centralized Digital Platform</h3>
                <p style="color:var(--ink-secondary);font-size:0.92rem">
                  LifeLine connects voluntary blood donors, patients, and blood bank staff in a unified web platform built to reduce the time required to locate compatible blood donors during emergencies.
                </p>
              </div>
              <div class="card">
                <span class="pill pill-red" style="margin-bottom:10px">Problem Statement</span>
                <h3 style="font-size:1.1rem;margin-bottom:8px">Fragmented Emergency Search</h3>
                <p style="color:var(--ink-secondary);font-size:0.92rem">
                  Finding compatible blood donors during medical emergencies is often delayed by fragmented donor records, slow manual phone outreach, and lack of real-time blood bank stock visibility.
                </p>
              </div>
              <div class="card">
                <span class="pill pill-green" style="margin-bottom:10px">Proposed Solution</span>
                <h3 style="font-size:1.1rem;margin-bottom:8px">Real-Time Matching &amp; Inventory</h3>
                <p style="color:var(--ink-secondary);font-size:0.92rem">
                  LifeLine provides centralized donor registration, compatibility-based donor search, emergency request broadcasting, in-app notifications, and staff-managed blood bank inventory.
                </p>
              </div>
            </div>

            <div class="grid-2" style="margin-bottom:24px">
              <div class="card">
                <h3 style="margin-bottom:14px">Main Objectives</h3>
                <ol style="margin:0;padding-left:20px;color:var(--ink-secondary);display:flex;flex-direction:column;gap:8px;font-size:0.93rem">
                  <li>Connect blood donors and recipients quickly through one platform.</li>
                  <li>Improve emergency blood request management and response tracking.</li>
                  <li>Identify medically compatible donors across all 8 blood groups.</li>
                  <li>Find nearby donors using geolocation coordinates and city filters.</li>
                  <li>Maintain accurate blood bank inventory with low-stock alerts.</li>
                  <li>Improve communication between donors, recipients, and blood banks.</li>
                  <li>Reduce delays in finding blood during critical medical emergencies.</li>
                </ol>
              </div>

              <div class="card">
                <h3 style="margin-bottom:14px">Key Technologies</h3>
                <div style="display:flex;flex-direction:column;gap:10px;font-size:0.92rem;color:var(--ink-secondary)">
                  <div><strong>Frontend:</strong> HTML5, CSS3, and modular Vanilla JavaScript</div>
                  <div><strong>Backend:</strong> Node.js and Express.js REST APIs</div>
                  <div><strong>Database:</strong> SQLite with <code>better-sqlite3</code> (WAL mode)</div>
                  <div><strong>Authentication:</strong> JWT (JSON Web Tokens) and <code>bcryptjs</code> password hashing</div>
                  <div><strong>Other Capabilities:</strong> Browser Geolocation (Haversine distance), SVG data charts, responsive light/dark UI</div>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="card" style="border-color:rgba(22,163,106,0.35)">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
                  <h3>Currently Operational Modules</h3>
                  <span class="pill pill-green">Implemented Now</span>
                </div>
                <ul style="margin:0;padding-left:18px;color:var(--ink-secondary);display:flex;flex-direction:column;gap:6px;font-size:0.9rem">
                  <li>SQLite database persistence across 8 relational tables</li>
                  <li>Separate Donor Login, Staff Role-Verified Login &amp; Donor Registration</li>
                  <li>Compatible donor matching with 90-day eligibility &amp; 25 km geolocation radius</li>
                  <li>Emergency blood request lifecycle (Normal / Urgent / Critical) &amp; responder tracking</li>
                  <li>Staff blood bank inventory management, audit history &amp; CSV reports</li>
                  <li>In-app real-time notification center with unread counters</li>
                </ul>
              </div>

              <div class="card" style="border-color:rgba(112,71,235,0.35)">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
                  <h3>Proposed Future Enhancements</h3>
                  <span class="pill pill-purple">Planned Roadmap (Not Yet Operational)</span>
                </div>
                <ul style="margin:0;padding-left:18px;color:var(--ink-secondary);display:flex;flex-direction:column;gap:6px;font-size:0.9rem">
                  <li>AI-powered blood demand prediction &amp; seasonal forecasting</li>
                  <li>Intelligent ML-based donor recommendation scoring</li>
                  <li>Native iOS &amp; Android mobile applications</li>
                  <li>Hospital Management System (HMS) HL7/FHIR integration</li>
                  <li>Automated SMS &amp; SMTP email gateway notifications</li>
                  <li>Advanced predictive analytics, QR code donor IDs &amp; cloud deployment</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- FAQ -->
        <section id="faq" class="section section-alt">
          <div class="container" style="max-width:860px">
            <div class="section-head">
              <span class="pill pill-blue">Common Questions</span>
              <h2 class="section-title">Frequently Asked Questions</h2>
            </div>
            ${[
              ['How does LifeLine check donor eligibility?', 'LifeLine checks both your availability toggle and the 90-day interval rule since your last recorded donation date. Final medical eligibility is always determined by the blood bank at the time of donation.'],
              ['Who can create a Blood Bank Staff account?', 'Public registration strictly creates Donor/User accounts only. Staff accounts are provisioned by the system administrator and verified on the backend during Staff Login.'],
              ['Does LifeLine replace hospital blood crossmatching?', 'No. All compatibility indicators on LifeLine are informational only and never replace clinical blood typing, infectious screening, or hospital crossmatching.'],
              ['How are nearby donors matched?', 'When GPS coordinates are available, LifeLine uses the Haversine formula to find eligible compatible donors within 25 km (or matching city when coordinates are unavailable).']
            ]
              .map(
                ([q, a], idx) => `
                <div class="faq-item ${idx === 0 ? 'open' : ''}">
                  <button class="faq-btn" onclick="this.parentElement.classList.toggle('open')">
                    <span>${q}</span>
                    <span>+</span>
                  </button>
                  <div class="faq-body">${a}</div>
                </div>`
              )
              .join('')}
          </div>
        </section>
      </main>

      <footer class="footer">
        <div class="container">
          <div class="grid-4" style="margin-bottom:32px">
            <div>
              <div class="brand" style="margin-bottom:12px">
                <div class="brand-mark">${LifeLine.icons.drop}</div>
                <div class="brand-text">
                  <span class="brand-name" style="color:#fff">LifeLine</span>
                  <span class="brand-tag" style="color:#94A3B8">Every Drop Counts.</span>
                </div>
              </div>
              <p style="font-size:0.88rem;color:#94A3B8">
                Smart Blood Donation &amp; Emergency Blood Management Platform connecting donors, patients, and blood banks.
              </p>
            </div>
            <div>
              <h4>Platform</h4>
              <a href="#/home" onclick="LifeLine.navigate('home');return false;">Home</a>
              <a href="#about-lifeline" onclick="LifeLine.scrollToSection('about-lifeline');return false;">About LifeLine</a>
              <a href="#blood-guide" onclick="LifeLine.scrollToSection('blood-guide');return false;">Blood Compatibility</a>
              <a href="#faq" onclick="LifeLine.scrollToSection('faq');return false;">FAQ</a>
            </div>
            <div>
              <h4>Portals</h4>
              <a href="#/register" onclick="LifeLine.navigate('register');return false;">Donor Registration</a>
              <a href="#/login" onclick="LifeLine.navigate('login');return false;">Donor Login</a>
              <a href="#/staff-login" onclick="LifeLine.navigate('staff-login');return false;">Blood Bank Staff Login</a>
            </div>
            <div>
              <h4>Emergency Support Desk</h4>
              <p style="font-size:0.88rem;color:#94A3B8;margin-bottom:6px">Email: support@lifeline-portal.local</p>
              <p style="font-size:0.88rem;color:#94A3B8;margin-bottom:6px">Helpline: 1800-11-LIFELINE</p>
              <p style="font-size:0.8rem;color:#64748B">Note: Demo platform. In real medical emergencies, also contact local emergency services.</p>
            </div>
          </div>
          <div style="border-top:1px solid #1E293B;padding-top:18px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:0.82rem;color:#64748B">
            <span>© ${new Date().getFullYear()} LifeLine Blood Portal. Academic &amp; Healthcare Technology Project.</span>
            <span>Informational matching only — always follow certified blood bank crossmatching protocols.</span>
          </div>
        </div>
      </footer>`;

    this.renderCompatibilityCard();
    this.loadStats();
  },

  selectGroup(group) {
    this.selectedGroup = group;
    document.querySelectorAll('#bg-selector .bg-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.textContent.trim() === group);
    });
    this.renderCompatibilityCard();
  },

  renderCompatibilityCard() {
    const g = this.selectedGroup;
    const canReceiveFrom = LifeLine.DONORS_FOR[g] || [];
    const canDonateTo = LifeLine.RECIPIENTS_FOR[g] || [];
    const card = document.getElementById('compat-card');
    if (!card) return;
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:18px">
        <div class="blood-drop"><span>${g}</span></div>
        <div>
          <h3 style="font-size:1.3rem">Blood Group ${g}</h3>
          <span style="color:var(--ink-muted);font-size:0.88rem">Red Blood Cell (RBC) Compatibility Guide</span>
        </div>
      </div>
      <div style="margin-bottom:16px">
        <div style="font-size:0.85rem;font-weight:700;color:var(--ink-secondary);margin-bottom:8px">Can Receive Blood From:</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${canReceiveFrom.map((x) => `<span class="pill pill-red">${x}</span>`).join('')}
        </div>
      </div>
      <div>
        <div style="font-size:0.85rem;font-weight:700;color:var(--ink-secondary);margin-bottom:8px">Can Donate Blood To:</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${canDonateTo.map((x) => `<span class="pill pill-purple">${x}</span>`).join('')}
        </div>
      </div>`;
  },

  async loadStats() {
    try {
      const s = await LifeLine.api('/stats');
      this.stats = s;
      const set = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      set('st-donors', s.donors ?? 0);
      set('st-requests', s.total_requests ?? s.open ?? 0);
      set('st-donations', s.successful_donations ?? s.fulfilled ?? 0);
      set('st-banks', s.banks ?? 0);
    } catch {
      // Keep graceful fallback
    }
  }
};

LifeLine.handleHeroCta = (target) => {
  if (LifeLine.state.user) {
    if (LifeLine.state.user.role === 'bank') {
      LifeLine.navigate('staff-dashboard');
    } else {
      LifeLine.state.dashTab = target === 'request' ? 'requests' : 'overview';
      LifeLine.navigate('dashboard');
    }
  } else {
    LifeLine.navigate(target === 'request' ? 'login' : 'register');
    if (target === 'request') {
      LifeLine.toast('Please sign in or register to submit an emergency blood request.', 'info');
    }
  }
};

LifeLine.scrollToSection = (id) => {
  if (LifeLine.state.route !== 'home') {
    LifeLine.navigate('home').then(() => {
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
    });
  } else {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
};
