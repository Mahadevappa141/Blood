window.LifeLine = window.LifeLine || {};

LifeLine.userDash = {
  reqPage: 1,
  reqFilter: { status: 'active', urgency: '', blood_group: '', q: '' },

  navItems() {
    return [
      ['overview', 'Dashboard', LifeLine.icons.dashboard],
      ['donors', 'Find Blood Donors', LifeLine.icons.search],
      ['requests', 'Emergency Requests', LifeLine.icons.alert],
      ['banks', 'Blood Banks', LifeLine.icons.hospital],
      ['donations', 'My Donations', LifeLine.icons.heart],
      ['notifications', 'Notifications', LifeLine.icons.bell],
      ['profile', 'My Profile', LifeLine.icons.user],
      ['settings', 'Settings', LifeLine.icons.settings]
    ];
  },

  async render() {
    const u = LifeLine.state.user;
    if (!u) return LifeLine.navigate('login');
    if (u.role === 'bank') return LifeLine.navigate('staff-dashboard');

    const tab = LifeLine.state.dashTab || 'overview';
    const unread = LifeLine.state.unread || 0;

    document.getElementById('root').innerHTML = `
      <div class="dash-shell">
        <div id="sidebar-backdrop" class="sidebar-backdrop" onclick="LifeLine.toggleSidebar(false)"></div>
        <aside id="app-sidebar" class="sidebar">
          <div class="sidebar-header">
            <a class="brand" href="#/home" onclick="LifeLine.navigate('home');return false;">
              <div class="brand-mark">${LifeLine.icons.drop}</div>
              <div class="brand-text">
                <span class="brand-name">LifeLine</span>
                <span class="brand-tag">Donor Portal</span>
              </div>
            </a>
          </div>

          <nav class="sidebar-nav" aria-label="Donor Dashboard Navigation">
            ${this.navItems()
              .map(
                ([key, label, icon]) => `
                <button class="side-item ${tab === key ? 'active' : ''}" onclick="LifeLine.userDash.switchTab('${key}')">
                  <span class="side-item-left">${icon}<span>${label}</span></span>
                  ${key === 'notifications' && unread > 0 ? `<span class="badge-count">${unread}</span>` : ''}
                </button>`
              )
              .join('')}
          </nav>

          <div class="sidebar-footer">
            <button class="side-item" style="color:var(--red-deep)" onclick="LifeLine.confirmLogout()">
              <span class="side-item-left">${LifeLine.icons.logout}<span>Logout</span></span>
            </button>
          </div>
        </aside>

        <div class="dash-main">
          <header class="dash-topbar">
            <div style="display:flex;align-items:center;gap:12px">
              <button class="mobile-menu-btn" style="display:inline-grid" onclick="LifeLine.toggleSidebar()" aria-label="Toggle Sidebar">
                ${LifeLine.icons.menu}
              </button>
              <div>
                <strong style="font-size:1.05rem">${this.navItems().find((i) => i[0] === tab)?.[1] || 'Dashboard'}</strong>
                <div style="font-size:0.78rem;color:var(--ink-muted)">Welcome, ${LifeLine.esc(u.name)} · ${LifeLine.esc(u.city || 'Location unset')}</div>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:10px">
              <button class="btn btn-primary btn-sm hide-sm" onclick="LifeLine.userDash.switchTab('requests')">+ Emergency Request</button>
              <button class="icon-btn" onclick="LifeLine.userDash.switchTab('notifications')" title="Notifications">
                ${LifeLine.icons.bell}
                ${unread > 0 ? `<span class="badge-count" style="position:absolute;top:-6px;right:-6px;padding:1px 6px">${unread}</span>` : ''}
              </button>
              <button class="icon-btn" onclick="LifeLine.toggleTheme()" title="Toggle Light/Dark Mode">${LifeLine.themeIcon()}</button>
            </div>
          </header>

          <main id="dash-body" class="dash-content fade-in">
            <div class="card">Loading ${LifeLine.esc(tab)}...</div>
          </main>
        </div>
      </div>`;

    await this.loadTab(tab);
  },

  switchTab(tab) {
    LifeLine.state.dashTab = tab;
    LifeLine.toggleSidebar(false);
    this.render();
  },

  async loadTab(tab) {
    const body = document.getElementById('dash-body');
    if (!body) return;
    try {
      if (tab === 'overview') await this.renderOverview(body);
      else if (tab === 'donors') await this.renderDonors(body);
      else if (tab === 'requests') await this.renderRequests(body);
      else if (tab === 'banks') await this.renderBanks(body);
      else if (tab === 'donations') await this.renderDonations(body);
      else if (tab === 'notifications') await this.renderNotifications(body);
      else if (tab === 'profile') await this.renderProfile(body);
      else if (tab === 'settings') await this.renderSettings(body);
    } catch (err) {
      body.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    }
  },

  async renderOverview(body) {
    const u = LifeLine.state.user;
    const [reqData, banks, notifData, stats, analytics] = await Promise.all([
      LifeLine.api('/requests?status=active&limit=4'),
      LifeLine.api(`/banks${LifeLine.state.loc ? `?lat=${LifeLine.state.loc.lat}&lng=${LifeLine.state.loc.lng}` : ''}`),
      LifeLine.api('/notifications'),
      LifeLine.api('/stats'),
      LifeLine.api('/analytics')
    ]);

    LifeLine.state.unread = notifData.unread || 0;
    const elig = u.eligibility || { isEligible: Boolean(u.available), statusText: 'Eligible', daysRemaining: 0, daysSinceLast: null };
    const progressPct = elig.daysSinceLast == null ? 100 : Math.min(100, Math.round((elig.daysSinceLast / 90) * 100));

    const supplyChart = LifeLine.GROUPS.map((g) => ({
      label: g,
      value: stats.blood_supply?.[g] || 0
    }));

    const urgencyColors = { critical: '#D92344', urgent: '#FF9F43', normal: '#7047EB' };
    const urgencySegments = ['critical', 'urgent', 'normal'].map((k) => ({
      label: k.charAt(0).toUpperCase() + k.slice(1),
      value: analytics.requests_by_urgency?.find((x) => x.urgency === k)?.count || 0,
      color: urgencyColors[k]
    }));

    body.innerHTML = `
      <!-- Welcome + Blood ID Card -->
      <div class="grid-2" style="margin-bottom:22px;align-items:stretch">
        <div class="id-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;position:relative;z-index:2">
            <div>
              <span class="pill" style="background:rgba(255,255,255,0.2);color:#fff;margin-bottom:10px">LifeLine Donor ID #LL-${String(u.id).padStart(4, '0')}</span>
              <h2 style="font-size:1.55rem;margin-bottom:4px">Hello, ${LifeLine.esc(u.name)}</h2>
              <p style="opacity:0.88;font-size:0.9rem">${LifeLine.esc(u.city || 'City not set')} · ${LifeLine.esc(u.email)}</p>
            </div>
            <div style="background:#fff;color:var(--red-deep);border-radius:16px;padding:10px 18px;text-align:center;box-shadow:var(--shadow-md)">
              <div style="font-size:0.7rem;font-weight:700;text-transform:uppercase">Blood Group</div>
              <div style="font-size:1.7rem;font-weight:800;font-family:var(--font-display)">${LifeLine.esc(u.blood_group || '?')}</div>
            </div>
          </div>
          <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;position:relative;z-index:2">
            <div>
              <div style="font-size:0.78rem;opacity:0.85">Donation Availability</div>
              <strong>${u.available ? 'Available for Emergencies' : 'Currently Unavailable'}</strong>
            </div>
            <button class="btn btn-sm" style="background:#fff;color:var(--navy)" onclick="LifeLine.userDash.toggleAvailability()">
              ${u.available ? 'Set Unavailable' : 'Set Available'}
            </button>
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
              <h3>90-Day Donation Eligibility</h3>
              <span class="pill ${elig.isEligible ? 'pill-green' : 'pill-orange'}">
                ${elig.isEligible ? 'Eligible Now' : `${elig.daysRemaining}d Remaining`}
              </span>
            </div>
            <p style="color:var(--ink-secondary);font-size:0.92rem;margin-bottom:14px">
              ${LifeLine.esc(elig.statusText)}${u.last_donation ? ` (Last donated: ${LifeLine.formatDate(u.last_donation)})` : ' (No prior donation recorded)'}.
            </p>
            <div class="progress-track" style="margin-bottom:8px">
              <div class="progress-fill" style="width:${progressPct}%;background:${elig.isEligible ? 'var(--green)' : 'var(--orange)'}"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--ink-muted)">
              <span>Day 0</span>
              <span>${progressPct}% of 90-day recovery interval</span>
              <span>Day 90</span>
            </div>
          </div>
          <div style="margin-top:14px;font-size:0.82rem;color:var(--ink-muted)">
            Subject to final medical screening and hemoglobin check at the donation center.
          </div>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">My Total Donations</div><div class="kpi-value">${u.total_donations || 0}</div></div>
          <div class="kpi-icon" style="background:var(--pink-light);color:var(--red-deep)">${LifeLine.icons.heart}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Open Emergencies</div><div class="kpi-value">${stats.open || 0}</div></div>
          <div class="kpi-icon" style="background:var(--orange-soft);color:#D97706">${LifeLine.icons.alert}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Blood Banks Connected</div><div class="kpi-value">${banks.length}</div></div>
          <div class="kpi-icon" style="background:var(--purple-soft);color:var(--purple)">${LifeLine.icons.hospital}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Unread Notifications</div><div class="kpi-value">${notifData.unread || 0}</div></div>
          <div class="kpi-icon" style="background:var(--blue-light);color:#2563EB">${LifeLine.icons.bell}</div>
        </div>
      </div>

      <!-- Charts -->
      <div class="grid-2" style="margin-bottom:22px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Network Blood Stock by Group</h3>
            <span class="pill pill-red">Live Units</span>
          </div>
          ${LifeLine.renderBarChart(supplyChart)}
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Emergency Requests by Priority</h3>
            <span class="pill pill-purple">All Requests</span>
          </div>
          ${LifeLine.renderDonutChart(urgencySegments)}
        </div>
      </div>

      <!-- Nearby Emergencies & Banks / Recent Notifications -->
      <div class="grid-2">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <h3>Nearby Emergency Requests</h3>
            <button class="btn btn-ghost btn-sm" onclick="LifeLine.userDash.switchTab('requests')">View All →</button>
          </div>
          ${
            reqData.requests.length
              ? reqData.requests
                  .map(
                    (r) => `
                  <div style="padding:12px;border:1px solid var(--border);border-radius:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px">
                    <div style="display:flex;align-items:center;gap:12px">
                      <div class="blood-drop sm"><span>${LifeLine.esc(r.blood_group)}</span></div>
                      <div>
                        <strong>${LifeLine.esc(r.patient)}</strong> · ${r.units} unit(s)
                        <div style="font-size:0.82rem;color:var(--ink-muted)">${LifeLine.esc(r.hospital)}, ${LifeLine.esc(r.city)}</div>
                      </div>
                    </div>
                    <span class="pill ${r.urgency === 'critical' ? 'pill-critical' : r.urgency === 'urgent' ? 'pill-orange' : 'pill-purple'}">${r.urgency.toUpperCase()}</span>
                  </div>`
                  )
                  .join('')
              : '<p style="color:var(--ink-muted)">No active emergency requests right now.</p>'
          }
        </div>

        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <h3>Nearby Blood Banks</h3>
              <button class="btn btn-ghost btn-sm" onclick="LifeLine.userDash.switchTab('banks')">Explore →</button>
            </div>
            ${banks
              .slice(0, 3)
              .map(
                (b) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
                  <div>
                    <strong style="font-size:0.92rem">${LifeLine.esc(b.name)}</strong>
                    <div style="font-size:0.8rem;color:var(--ink-muted)">${LifeLine.esc(b.city)}${b.distance != null ? ` · ${b.distance} km` : ''}</div>
                  </div>
                  <span class="pill pill-green">${b.total_units} units</span>
                </div>`
              )
              .join('')}
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <h3>Recent Notifications</h3>
              <button class="btn btn-ghost btn-sm" onclick="LifeLine.userDash.switchTab('notifications')">Inbox →</button>
            </div>
            ${
              notifData.items.slice(0, 3).length
                ? notifData.items
                    .slice(0, 3)
                    .map(
                      (n) => `
                      <div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:0.88rem">
                        <strong>${LifeLine.esc(n.title)}</strong>
                        <div style="color:var(--ink-secondary);font-size:0.82rem">${LifeLine.esc(n.message)}</div>
                      </div>`
                    )
                    .join('')
                : '<p style="color:var(--ink-muted);font-size:0.9rem">No notifications yet.</p>'
            }
          </div>
        </div>
      </div>`;
  },

  async toggleAvailability() {
    try {
      const next = !LifeLine.state.user.available;
      const updated = await LifeLine.api('/me', 'PUT', { available: next });
      LifeLine.state.user = updated;
      LifeLine.toast(`Availability updated to ${next ? 'Available' : 'Unavailable'}.`, 'success');
      this.render();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderDonors(body) {
    const u = LifeLine.state.user;
    body.innerHTML = `
      <div class="card" style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:14px">
          <div>
            <h3>Find Compatible Blood Donors</h3>
            <p style="color:var(--ink-secondary);font-size:0.9rem">Searches eligible donors past the 90-day donation interval.</p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="LifeLine.userDash.useGpsForDonorSearch()">
            ${LifeLine.icons.pin} <span id="donor-gps-lbl">${LifeLine.state.loc ? `GPS Active (${LifeLine.state.loc.lat}, ${LifeLine.state.loc.lng})` : 'Use My GPS Location'}</span>
          </button>
        </div>

        <form onsubmit="LifeLine.userDash.searchDonors(event)" class="form-grid" style="align-items:end">
          <div class="form-group" style="margin:0">
            <label class="form-label">Required Blood Group</label>
            <select id="fd-bg" class="form-control">${LifeLine.bloodOptions(u.blood_group || 'O+')}</select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">City (Optional)</label>
            <input id="fd-city" class="form-control" value="${LifeLine.esc(u.city || '')}" placeholder="e.g., Delhi" />
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Compatibility Filter</label>
            <select id="fd-compat" class="form-control">
              <option value="true">Compatible Blood Groups (Recommended)</option>
              <option value="false">Exact Blood Group Match Only</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Max Radius</label>
            <select id="fd-dist" class="form-control">
              <option value="25">Within 25 km (Standard)</option>
              <option value="50">Within 50 km</option>
              <option value="all">All Matching City / Network</option>
            </select>
          </div>
          <div class="form-group full" style="margin:4px 0 0">
            <button type="submit" class="btn btn-primary">${LifeLine.icons.search} Search Eligible Donors</button>
          </div>
        </form>
      </div>

      <div class="disclaimer-banner" style="margin-bottom:18px">
        <span>⚕️</span>
        <span>${LifeLine.MEDICAL_DISCLAIMER}</span>
      </div>

      <div id="donor-results"></div>`;

    await this.searchDonors();
  },

  async useGpsForDonorSearch() {
    const lbl = document.getElementById('donor-gps-lbl');
    if (lbl) lbl.textContent = 'Locating...';
    const loc = await LifeLine.locate();
    if (lbl) lbl.textContent = loc ? `GPS Active (${loc.lat}, ${loc.lng})` : 'GPS Unavailable';
    this.searchDonors();
  },

  async searchDonors(e) {
    if (e) e.preventDefault();
    const resEl = document.getElementById('donor-results');
    if (!resEl) return;
    resEl.innerHTML = '<div class="card">Searching compatible donors...</div>';
    try {
      const params = new URLSearchParams({
        blood_group: document.getElementById('fd-bg').value,
        city: document.getElementById('fd-city').value,
        compatible: document.getElementById('fd-compat').value,
        max_distance: document.getElementById('fd-dist').value,
        ...(LifeLine.state.loc || {})
      });
      const data = await LifeLine.api(`/donors?${params}`);
      if (!data.donors.length) {
        resEl.innerHTML = LifeLine.emptyState(
          'No Matching Eligible Donors Found',
          `Compatible groups for ${document.getElementById('fd-bg').value}: ${data.compatible_groups.join(', ')}. Try expanding the radius or posting an Emergency Request.`
        );
        return;
      }

      resEl.innerHTML = `
        <div style="margin-bottom:12px;font-size:0.9rem;color:var(--ink-secondary)">
          Found <strong>${data.donors.length}</strong> eligible donor(s) · Compatible groups: ${data.compatible_groups.map((g) => `<span class="pill pill-red">${g}</span>`).join(' ')}
        </div>
        <div class="grid-2">
          ${data.donors
            .map(
              (d) => `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">
                  <div style="display:flex;align-items:center;gap:12px">
                    <div class="blood-drop sm"><span>${LifeLine.esc(d.blood_group)}</span></div>
                    <div>
                      <strong style="font-size:1.02rem">${LifeLine.esc(d.name)}</strong>
                      <div style="font-size:0.84rem;color:var(--ink-muted)">
                        ${LifeLine.esc(d.city || 'City N/A')}${d.distance != null ? ` · <strong>${d.distance} km away</strong>` : ''}
                      </div>
                    </div>
                  </div>
                  <span class="pill ${d.exact_match ? 'pill-red' : 'pill-purple'}">${d.exact_match ? 'Exact Match' : 'Compatible'}</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-top:10px;border-top:1px solid var(--border);font-size:0.84rem">
                  <div>
                    <span class="pill pill-green">Eligible (90+ days)</span>
                    <div style="color:var(--ink-muted);margin-top:4px">Last donation: ${LifeLine.formatDate(d.last_donation)}</div>
                  </div>
                  ${
                    d.phone
                      ? `<a class="btn btn-primary btn-sm" href="tel:${LifeLine.esc(d.phone)}">${LifeLine.icons.phone} Call ${LifeLine.esc(d.phone)}</a>`
                      : '<span class="pill pill-muted">Contact Protected</span>'
                  }
                </div>
              </div>`
            )
            .join('')}
        </div>`;
    } catch (err) {
      resEl.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    }
  },

  async renderRequests(body) {
    const u = LifeLine.state.user;
    body.innerHTML = `
      <div class="grid-2" style="align-items:start;margin-bottom:24px">
        <!-- Create Emergency Request -->
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
            <h3>Submit Emergency Blood Request</h3>
            <span class="pill pill-red">Auto-Alerts Donors</span>
          </div>
          <div id="req-err"></div>
          <form onsubmit="LifeLine.userDash.submitRequest(event)">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Patient Name *</label>
                <input id="rq-patient" class="form-control" required placeholder="Patient full name" />
              </div>
              <div class="form-group">
                <label class="form-label">Required Blood Group *</label>
                <select id="rq-bg" class="form-control" required>${LifeLine.bloodOptions(u.blood_group || 'O+')}</select>
              </div>
              <div class="form-group">
                <label class="form-label">Units Needed *</label>
                <input id="rq-units" type="number" min="1" max="20" value="1" class="form-control" required />
              </div>
              <div class="form-group">
                <label class="form-label">Emergency Level *</label>
                <select id="rq-urgency" class="form-control" required>
                  <option value="normal">Normal</option>
                  <option value="urgent" selected>Urgent</option>
                  <option value="critical">Critical (Immediate)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Hospital Name *</label>
                <input id="rq-hospital" class="form-control" required placeholder="e.g., AIIMS Trauma Centre" />
              </div>
              <div class="form-group">
                <label class="form-label">City *</label>
                <input id="rq-city" class="form-control" required value="${LifeLine.esc(u.city || '')}" placeholder="City" />
              </div>
              <div class="form-group full">
                <label class="form-label">Contact Number *</label>
                <input id="rq-contact" type="tel" class="form-control" required value="${LifeLine.esc(u.phone || '')}" placeholder="+91-..." />
              </div>
              <div class="form-group full">
                <label class="form-label">Additional Clinical / Ward Information</label>
                <textarea id="rq-notes" class="form-control" rows="2" placeholder="Ward number, doctor reference, or timing notes..."></textarea>
              </div>
            </div>
            <button type="submit" id="rq-btn" class="btn btn-primary" style="width:100%">Broadcast Emergency Request</button>
          </form>
        </div>

        <!-- My Requests & Responses -->
        <div class="card">
          <h3 style="margin-bottom:14px">My Submitted Requests &amp; Donor Responses</h3>
          <div id="my-requests-list">Loading your requests...</div>
        </div>
      </div>

      <!-- Live Emergency Feed -->
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px">
          <h3>Live Emergency Blood Requests</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input id="rf-q" class="form-control" style="width:180px;padding:8px 12px" placeholder="Search hospital/city..." value="${LifeLine.esc(this.reqFilter.q)}" oninput="LifeLine.userDash.filterRequests()" />
            <select id="rf-urgency" class="form-control" style="width:130px;padding:8px 10px" onchange="LifeLine.userDash.filterRequests()">
              <option value="">All Levels</option>
              <option value="critical" ${this.reqFilter.urgency === 'critical' ? 'selected' : ''}>Critical</option>
              <option value="urgent" ${this.reqFilter.urgency === 'urgent' ? 'selected' : ''}>Urgent</option>
              <option value="normal" ${this.reqFilter.urgency === 'normal' ? 'selected' : ''}>Normal</option>
            </select>
            <select id="rf-status" class="form-control" style="width:135px;padding:8px 10px" onchange="LifeLine.userDash.filterRequests()">
              <option value="active" ${this.reqFilter.status === 'active' ? 'selected' : ''}>Open / Active</option>
              <option value="fulfilled" ${this.reqFilter.status === 'fulfilled' ? 'selected' : ''}>Fulfilled</option>
              <option value="all" ${this.reqFilter.status === 'all' ? 'selected' : ''}>All History</option>
            </select>
          </div>
        </div>
        <div id="all-requests-list">Loading emergency requests...</div>
      </div>`;

    await Promise.all([this.loadMyRequests(), this.loadAllRequests()]);
  },

  async submitRequest(e) {
    e.preventDefault();
    const errEl = document.getElementById('req-err');
    const btn = document.getElementById('rq-btn');
    errEl.innerHTML = '';
    btn.disabled = true;
    try {
      const loc = LifeLine.state.loc || (await LifeLine.locate()) || {};
      const data = await LifeLine.api('/requests', 'POST', {
        patient: document.getElementById('rq-patient').value,
        blood_group: document.getElementById('rq-bg').value,
        units: Number(document.getElementById('rq-units').value),
        urgency: document.getElementById('rq-urgency').value,
        hospital: document.getElementById('rq-hospital').value,
        city: document.getElementById('rq-city').value,
        contact: document.getElementById('rq-contact').value,
        notes: document.getElementById('rq-notes').value,
        ...loc
      });
      LifeLine.toast(`Emergency request posted! ${data.alerted} compatible nearby donor(s) alerted.`, 'success');
      e.target.reset();
      await Promise.all([this.loadMyRequests(), this.loadAllRequests()]);
    } catch (err) {
      errEl.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  },

  async loadMyRequests() {
    const el = document.getElementById('my-requests-list');
    if (!el) return;
    const rows = await LifeLine.api('/requests/mine');
    if (!rows.length) {
      el.innerHTML = LifeLine.emptyState('No Requests Submitted', 'Requests you create and responding donors will appear here.');
      return;
    }

    el.innerHTML = rows
      .map(
        (r) => `
        <div class="card request-card urgency-${r.urgency}" style="margin-bottom:12px;padding:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
            <strong>${LifeLine.esc(r.patient)} · ${LifeLine.esc(r.blood_group)} (${r.units}u)</strong>
            <span class="pill ${r.status === 'fulfilled' ? 'pill-green' : r.status === 'cancelled' ? 'pill-muted' : 'pill-orange'}">${r.status.replace('_', ' ').toUpperCase()}</span>
          </div>
          <div style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:10px">${LifeLine.esc(r.hospital)}, ${LifeLine.esc(r.city)}</div>
          <div style="background:var(--bg-muted);padding:10px;border-radius:10px;margin-bottom:10px">
            <div style="font-size:0.78rem;font-weight:700;color:var(--ink-muted);margin-bottom:6px">DONOR RESPONSES (${r.donors.length})</div>
            ${
              r.donors.length
                ? r.donors
                    .map(
                      (d) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.85rem;padding:4px 0">
                      <span><strong>${LifeLine.esc(d.name)}</strong> (${d.blood_group || 'Donor'})</span>
                      ${d.phone ? `<a href="tel:${LifeLine.esc(d.phone)}">${LifeLine.esc(d.phone)}</a>` : '<span>No phone</span>'}
                    </div>`
                    )
                    .join('')
                : '<span style="font-size:0.84rem;color:var(--ink-muted)">Waiting for matching donors to respond...</span>'
            }
          </div>
          ${
            r.status === 'open' || r.status === 'in_progress'
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn btn-success btn-sm" onclick="LifeLine.userDash.updateRequestStatus(${r.id}, 'fulfilled')">Mark as Fulfilled</button>
                  <button class="btn btn-secondary btn-sm" onclick="LifeLine.userDash.updateRequestStatus(${r.id}, 'cancelled')">Cancel Request</button>
                </div>`
              : ''
          }
        </div>`
      )
      .join('');
  },

  filterRequests() {
    this.reqFilter.q = document.getElementById('rf-q')?.value || '';
    this.reqFilter.urgency = document.getElementById('rf-urgency')?.value || '';
    this.reqFilter.status = document.getElementById('rf-status')?.value || 'active';
    this.reqPage = 1;
    this.loadAllRequests();
  },

  async loadAllRequests() {
    const el = document.getElementById('all-requests-list');
    if (!el) return;
    const params = new URLSearchParams({
      status: this.reqFilter.status,
      urgency: this.reqFilter.urgency,
      q: this.reqFilter.q,
      page: String(this.reqPage),
      limit: '6'
    });
    const data = await LifeLine.api(`/requests?${params}`);
    const u = LifeLine.state.user;

    if (!data.requests.length) {
      el.innerHTML = LifeLine.emptyState('No Emergency Requests Match Filter', 'Try switching status to All History or clearing your search.');
      return;
    }

    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px">
        ${data.requests
          .map((r) => {
            const isMine = r.requester_id === u.id;
            const isActive = r.status === 'open' || r.status === 'in_progress';
            const pillCls = r.urgency === 'critical' ? 'pill-critical' : r.urgency === 'urgent' ? 'pill-orange' : 'pill-purple';
            return `
              <div class="card request-card urgency-${r.urgency}" style="padding:18px">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
                  <div style="display:flex;gap:14px;align-items:center">
                    <div class="blood-drop"><span>${LifeLine.esc(r.blood_group)}</span></div>
                    <div>
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <strong style="font-size:1.05rem">${LifeLine.esc(r.patient)}</strong>
                        <span class="pill ${pillCls}">${r.urgency.toUpperCase()}</span>
                        <span class="pill pill-muted">${r.units} unit(s)</span>
                        <span class="pill ${r.status === 'fulfilled' ? 'pill-green' : 'pill-blue'}">${r.status.replace('_', ' ')}</span>
                      </div>
                      <div style="font-size:0.88rem;color:var(--ink-secondary);margin-top:4px">
                        ${LifeLine.esc(r.hospital)}, ${LifeLine.esc(r.city)} · Posted ${LifeLine.formatDateTime(r.created)}
                      </div>
                      ${r.notes ? `<p style="font-size:0.84rem;color:var(--ink-muted);margin-top:4px">${LifeLine.esc(r.notes)}</p>` : ''}
                    </div>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
                    <span style="font-size:0.82rem;color:var(--ink-muted)">${r.responders} donor(s) pledged</span>
                    ${
                      isActive && !isMine
                        ? r.already_responded
                          ? '<span class="pill pill-green">You Responded ✓</span>'
                          : `<button class="btn btn-primary btn-sm" onclick="LifeLine.userDash.respondToRequest(${r.id})">I Can Donate</button>`
                        : isMine
                        ? '<span class="pill pill-purple">Your Request</span>'
                        : ''
                    }
                  </div>
                </div>
              </div>`;
          })
          .join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px">
        <span style="font-size:0.84rem;color:var(--ink-muted)">Page ${data.pagination.page} of ${data.pagination.totalPages} (${data.pagination.total} total)</span>
        <div style="display:flex;gap:8px">
          <button class="btn btn-secondary btn-sm" ${data.pagination.page <= 1 ? 'disabled' : ''} onclick="LifeLine.userDash.reqPage--;LifeLine.userDash.loadAllRequests()">Prev</button>
          <button class="btn btn-secondary btn-sm" ${data.pagination.page >= data.pagination.totalPages ? 'disabled' : ''} onclick="LifeLine.userDash.reqPage++;LifeLine.userDash.loadAllRequests()">Next</button>
        </div>
      </div>`;
  },

  async respondToRequest(id) {
    try {
      const res = await LifeLine.api(`/requests/${id}/respond`, 'POST', {});
      LifeLine.toast(`Response recorded! Contact ${res.contact} at ${res.hospital}.`, 'success');
      await this.loadAllRequests();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  updateRequestStatus(id, status) {
    LifeLine.confirmDialog({
      title: `Mark Request as ${status.toUpperCase()}?`,
      message: `This will update the emergency request status to "${status}" and notify responding donors.`,
      confirmText: status === 'fulfilled' ? 'Yes, Mark Fulfilled' : 'Confirm Update',
      confirmClass: status === 'fulfilled' ? 'btn-success' : 'btn-primary',
      onConfirm: async () => {
        try {
          await LifeLine.api(`/requests/${id}/status`, 'PATCH', { status });
          LifeLine.toast(`Request updated to ${status}.`, 'success');
          await Promise.all([this.loadMyRequests(), this.loadAllRequests()]);
        } catch (err) {
          LifeLine.toast(err.message, 'error');
        }
      }
    });
  },

  async renderBanks(body) {
    body.innerHTML = `
      <div class="card" style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <h3>Blood Banks &amp; Live Inventory</h3>
            <p style="color:var(--ink-secondary);font-size:0.9rem">Inspect verified blood bank stock levels across all 8 blood groups.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <select id="bk-bg" class="form-control" style="width:160px" onchange="LifeLine.userDash.loadBanks()">${LifeLine.bloodOptions('', 'All Blood Groups')}</select>
            <input id="bk-city" class="form-control" style="width:170px" placeholder="Filter by city..." oninput="LifeLine.userDash.loadBanks()" />
          </div>
        </div>
      </div>
      <div id="banks-grid">Loading blood banks...</div>`;
    await this.loadBanks();
  },

  async loadBanks() {
    const el = document.getElementById('banks-grid');
    if (!el) return;
    const params = new URLSearchParams({
      blood_group: document.getElementById('bk-bg')?.value || '',
      city: document.getElementById('bk-city')?.value || '',
      ...(LifeLine.state.loc || {})
    });
    const banks = await LifeLine.api(`/banks?${params}`);
    if (!banks.length) {
      el.innerHTML = LifeLine.emptyState('No Matching Blood Banks', 'No blood banks matched your filter with stock available.');
      return;
    }

    el.innerHTML = `
      <div class="grid-2">
        ${banks
          .map(
            (b) => `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px">
                <div>
                  <h3 style="font-size:1.12rem">${LifeLine.esc(b.name)}</h3>
                  <div style="font-size:0.85rem;color:var(--ink-muted)">${LifeLine.esc(b.city)}${b.address ? ` · ${LifeLine.esc(b.address)}` : ''}</div>
                </div>
                <span class="pill pill-purple">${b.distance != null ? `${b.distance} km` : `${b.total_units} units`}</span>
              </div>
              <div style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:14px">
                📞 <a href="tel:${LifeLine.esc(b.phone)}">${LifeLine.esc(b.phone)}</a> · 🕒 ${LifeLine.esc(b.operating_hours || '24/7')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
                ${LifeLine.GROUPS.map((g) => {
                  const qty = b.stock[g] || 0;
                  const cls = qty === 0 ? 'pill-muted' : qty < 5 ? 'pill-orange' : 'pill-green';
                  return `<div style="padding:8px;border:1px solid var(--border);border-radius:10px;text-align:center">
                    <div style="font-weight:800;font-size:0.88rem">${g}</div>
                    <span class="pill ${cls}" style="margin-top:4px;padding:2px 8px">${qty}u</span>
                  </div>`;
                }).join('')}
              </div>
            </div>`
          )
          .join('')}
      </div>`;
  },

  async renderDonations(body) {
    const data = await LifeLine.api('/donations/mine');
    const elig = data.summary.eligibility;

    body.innerHTML = `
      <div class="grid-2" style="margin-bottom:22px;align-items:start">
        <div class="card">
          <h3 style="margin-bottom:10px">Donation Eligibility Summary</h3>
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
            <div class="blood-drop"><span>${LifeLine.esc(data.summary.blood_group || '?')}</span></div>
            <div>
              <span class="pill ${elig.isEligible ? 'pill-green' : 'pill-orange'}">${elig.isEligible ? 'Eligible to Donate' : 'Recovery Period Active'}</span>
              <div style="font-size:0.88rem;color:var(--ink-secondary);margin-top:6px">${LifeLine.esc(elig.statusText)}</div>
              ${elig.nextEligibleDate && !elig.eligibleByDate ? `<div style="font-size:0.82rem;color:var(--ink-muted)">Next eligible date: ${LifeLine.formatDate(elig.nextEligibleDate)}</div>` : ''}
            </div>
          </div>
          <div class="disclaimer-banner">
            <span>⚕️</span>
            <span>${LifeLine.esc(data.disclaimer)}</span>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-bottom:12px">Log a Completed Donation</h3>
          <form onsubmit="LifeLine.userDash.logDonation(event)">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Donation Date *</label>
                <input id="dn-date" type="date" class="form-control" required max="${new Date().toISOString().slice(0, 10)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Units *</label>
                <input id="dn-units" type="number" min="1" max="2" value="1" class="form-control" required />
              </div>
              <div class="form-group full">
                <label class="form-label">Blood Bank / Hospital Location *</label>
                <input id="dn-loc" class="form-control" required placeholder="e.g., City Central Blood Bank, Delhi" />
              </div>
              <div class="form-group full">
                <label class="form-label">Notes (Optional)</label>
                <input id="dn-notes" class="form-control" placeholder="e.g., Voluntary donation drive" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Record Donation</button>
          </form>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px">My Donation History (${data.history.length})</h3>
        ${
          data.history.length
            ? `<div class="table-wrap"><table class="data-table">
                <thead><tr><th>Date</th><th>Blood Group</th><th>Units</th><th>Location</th><th>Status</th></tr></thead>
                <tbody>
                  ${data.history
                    .map(
                      (h) => `<tr>
                        <td><strong>${LifeLine.formatDate(h.donation_date)}</strong></td>
                        <td><span class="pill pill-red">${LifeLine.esc(h.blood_group)}</span></td>
                        <td>${h.units} unit(s)</td>
                        <td>${LifeLine.esc(h.location)}${h.notes ? `<div style="font-size:0.78rem;color:var(--ink-muted)">${LifeLine.esc(h.notes)}</div>` : ''}</td>
                        <td><span class="pill pill-green">${LifeLine.esc(h.status)}</span></td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : LifeLine.emptyState('No Donations Recorded Yet', 'When you donate blood, record it above to track your 90-day eligibility.')
        }
      </div>`;
  },

  async logDonation(e) {
    e.preventDefault();
    try {
      await LifeLine.api('/donations', 'POST', {
        donation_date: document.getElementById('dn-date').value,
        units: Number(document.getElementById('dn-units').value),
        location: document.getElementById('dn-loc').value,
        notes: document.getElementById('dn-notes').value
      });
      LifeLine.state.user = await LifeLine.api('/me');
      LifeLine.toast('Donation recorded and eligibility updated!', 'success');
      this.render();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderNotifications(body) {
    const data = await LifeLine.api('/notifications');
    LifeLine.state.unread = data.unread || 0;

    body.innerHTML = `
      <div class="card" style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <h3>Notification Centre</h3>
          <p style="color:var(--ink-secondary);font-size:0.9rem">${data.unread} unread alert(s) across emergency requests, responses, and account updates.</p>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="LifeLine.userDash.markAllRead()">Mark All as Read</button>
      </div>
      <div id="notif-list">
        ${
          data.items.length
            ? data.items
                .map(
                  (n) => `
                  <div class="card" style="margin-bottom:10px;border-left:4px solid ${n.is_read ? 'var(--border)' : 'var(--red-deep)'}">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
                      <div>
                        <span class="pill ${n.type === 'emergency' ? 'pill-red' : n.type === 'response' ? 'pill-green' : 'pill-purple'}" style="margin-bottom:6px">${n.type.toUpperCase()}</span>
                        <h4 style="font-size:1rem;margin-bottom:4px">${LifeLine.esc(n.title)}</h4>
                        <p style="color:var(--ink-secondary);font-size:0.9rem">${LifeLine.esc(n.message)}</p>
                      </div>
                      <span style="font-size:0.78rem;color:var(--ink-muted);white-space:nowrap">${LifeLine.formatDateTime(n.created)}</span>
                    </div>
                  </div>`
                )
                .join('')
            : LifeLine.emptyState('All Caught Up', 'No notifications in your inbox yet.')
        }
      </div>`;
  },

  async markAllRead() {
    await LifeLine.api('/notifications/read', 'POST', {});
    LifeLine.state.unread = 0;
    LifeLine.toast('All notifications marked as read.', 'success');
    this.render();
  },

  async renderProfile(body) {
    const u = LifeLine.state.user;
    body.innerHTML = `
      <div class="card" style="max-width:760px">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:22px">
          <div class="blood-drop"><span>${LifeLine.esc(u.blood_group || '?')}</span></div>
          <div>
            <h3>${LifeLine.esc(u.name)}</h3>
            <span style="color:var(--ink-muted);font-size:0.9rem">${LifeLine.esc(u.email)} · Donor Profile</span>
          </div>
        </div>

        <form onsubmit="LifeLine.userDash.saveProfile(event)">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Full Name</label>
              <input id="pr-name" class="form-control" required value="${LifeLine.esc(u.name)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input id="pr-phone" class="form-control" required value="${LifeLine.esc(u.phone || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Blood Group</label>
              <select id="pr-bg" class="form-control">${LifeLine.bloodOptions(u.blood_group)}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Age</label>
              <input id="pr-age" type="number" min="18" max="65" class="form-control" value="${u.age || ''}" />
            </div>
            <div class="form-group">
              <label class="form-label">Gender</label>
              <input id="pr-gender" class="form-control" value="${LifeLine.esc(u.gender || '')}" placeholder="Optional" />
            </div>
            <div class="form-group">
              <label class="form-label">City</label>
              <input id="pr-city" class="form-control" value="${LifeLine.esc(u.city || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Last Donation Date</label>
              <input id="pr-last" type="date" class="form-control" value="${LifeLine.esc(u.last_donation || '')}" max="${new Date().toISOString().slice(0, 10)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Address</label>
              <input id="pr-addr" class="form-control" value="${LifeLine.esc(u.address || '')}" />
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin:8px 0 18px">
            <label style="display:inline-flex;align-items:center;gap:8px;font-weight:600;cursor:pointer">
              <input id="pr-avail" type="checkbox" ${u.available ? 'checked' : ''} /> Available for emergency blood donation
            </label>
            <button type="button" class="btn btn-secondary btn-sm" onclick="LifeLine.auth.captureLocation('pr-gps')">
              ${LifeLine.icons.pin} <span id="pr-gps">Update GPS Coordinates</span>
            </button>
          </div>
          <button type="submit" class="btn btn-primary">Save Profile Changes</button>
        </form>
      </div>`;
  },

  async saveProfile(e) {
    e.preventDefault();
    try {
      const updated = await LifeLine.api('/me', 'PUT', {
        name: document.getElementById('pr-name').value,
        phone: document.getElementById('pr-phone').value,
        blood_group: document.getElementById('pr-bg').value,
        age: document.getElementById('pr-age').value || null,
        gender: document.getElementById('pr-gender').value,
        city: document.getElementById('pr-city').value,
        address: document.getElementById('pr-addr').value,
        last_donation: document.getElementById('pr-last').value || null,
        available: document.getElementById('pr-avail').checked,
        ...(LifeLine.state.loc || {})
      });
      LifeLine.state.user = updated;
      LifeLine.toast('Profile saved successfully.', 'success');
      this.render();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderSettings(body) {
    body.innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="card">
          <h3 style="margin-bottom:12px">Appearance &amp; Preferences</h3>
          <p style="color:var(--ink-secondary);font-size:0.9rem;margin-bottom:16px">Switch between Light and Dark healthcare interface themes.</p>
          <button class="btn btn-secondary" onclick="LifeLine.toggleTheme()">
            ${LifeLine.themeIcon()} Toggle Light / Dark Mode
          </button>
        </div>

        <div class="card">
          <h3 style="margin-bottom:12px">Change Account Password</h3>
          <form onsubmit="LifeLine.userDash.changePassword(event)">
            <div class="form-group">
              <label class="form-label">Current Password</label>
              <input id="cp-old" type="password" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">New Password (6+ chars)</label>
              <input id="cp-new" type="password" class="form-control" minlength="6" required />
            </div>
            <button type="submit" class="btn btn-primary">Update Password</button>
          </form>
        </div>
      </div>`;
  },

  async changePassword(e) {
    e.preventDefault();
    try {
      const res = await LifeLine.api('/me/password', 'PUT', {
        current_password: document.getElementById('cp-old').value,
        new_password: document.getElementById('cp-new').value
      });
      LifeLine.toast(res.message, 'success');
      e.target.reset();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  }
};
