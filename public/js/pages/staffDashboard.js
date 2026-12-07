window.LifeLine = window.LifeLine || {};

LifeLine.staffDash = {
  invFilterGroup: '',
  invLowOnly: false,

  navItems() {
    return [
      ['overview', 'Overview', LifeLine.icons.dashboard],
      ['inventory', 'Blood Inventory', LifeLine.icons.inventory],
      ['requests', 'Emergency Requests', LifeLine.icons.alert],
      ['donors', 'Donor Directory', LifeLine.icons.search],
      ['reports', 'Reports & Analytics', LifeLine.icons.chart],
      ['profile', 'Staff Profile', LifeLine.icons.user],
      ['settings', 'Settings', LifeLine.icons.settings]
    ];
  },

  async render() {
    const u = LifeLine.state.user;
    if (!u) return LifeLine.navigate('staff-login');
    if (u.role !== 'bank') return LifeLine.navigate('dashboard');

    const tab = LifeLine.state.staffTab || 'overview';
    const unread = LifeLine.state.unread || 0;

    document.getElementById('root').innerHTML = `
      <div class="dash-shell">
        <div id="sidebar-backdrop" class="sidebar-backdrop" onclick="LifeLine.toggleSidebar(false)"></div>
        <aside id="app-sidebar" class="sidebar staff-sidebar">
          <div class="sidebar-header">
            <a class="brand" href="#/home" onclick="LifeLine.navigate('home');return false;">
              <div class="brand-mark">${LifeLine.icons.drop}</div>
              <div class="brand-text">
                <span class="brand-name">LifeLine Staff</span>
                <span class="brand-tag">${LifeLine.esc(u.bank?.name || 'Blood Bank Portal')}</span>
              </div>
            </a>
          </div>

          <nav class="sidebar-nav" aria-label="Staff Dashboard Navigation">
            ${this.navItems()
              .map(
                ([key, label, icon]) => `
                <button class="side-item ${tab === key ? 'active' : ''}" onclick="LifeLine.staffDash.switchTab('${key}')">
                  <span class="side-item-left">${icon}<span>${label}</span></span>
                  ${key === 'overview' && unread > 0 ? `<span class="badge-count">${unread}</span>` : ''}
                </button>`
              )
              .join('')}
          </nav>

          <div class="sidebar-footer">
            <button class="side-item" style="color:#FCA5A5" onclick="LifeLine.confirmLogout()">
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
                <strong style="font-size:1.05rem">${this.navItems().find((i) => i[0] === tab)?.[1] || 'Staff Overview'}</strong>
                <div style="font-size:0.78rem;color:var(--ink-muted)">
                  ${LifeLine.esc(u.name)} · ${LifeLine.esc(u.bank?.name || 'Assigned Bank')} (${LifeLine.esc(u.bank?.city || '')})
                </div>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:10px">
              <button class="btn btn-purple btn-sm hide-sm" onclick="LifeLine.staffDash.openStockModal()">+ Update Stock</button>
              <button class="icon-btn" onclick="LifeLine.toggleTheme()" title="Toggle Light/Dark Mode">${LifeLine.themeIcon()}</button>
            </div>
          </header>

          <main id="staff-body" class="dash-content fade-in">
            <div class="card">Loading ${LifeLine.esc(tab)}...</div>
          </main>
        </div>
      </div>`;

    await this.loadTab(tab);
  },

  switchTab(tab) {
    LifeLine.state.staffTab = tab;
    LifeLine.toggleSidebar(false);
    this.render();
  },

  async loadTab(tab) {
    const body = document.getElementById('staff-body');
    if (!body) return;
    try {
      if (tab === 'overview') await this.renderOverview(body);
      else if (tab === 'inventory') await this.renderInventory(body);
      else if (tab === 'requests') await this.renderRequests(body);
      else if (tab === 'donors') await this.renderDonors(body);
      else if (tab === 'reports') await this.renderReports(body);
      else if (tab === 'profile') await this.renderProfile(body);
      else if (tab === 'settings') await this.renderSettings(body);
    } catch (err) {
      body.innerHTML = `<div class="form-error">${LifeLine.esc(err.message)}</div>`;
    }
  },

  async renderOverview(body) {
    const [bankData, reqData, notifData] = await Promise.all([
      LifeLine.api('/banks/mine'),
      LifeLine.api('/requests?status=active&limit=6'),
      LifeLine.api('/notifications')
    ]);

    LifeLine.state.unread = notifData.unread || 0;
    const { bank, total_units, inventory, low_stock, history } = bankData;

    const barItems = inventory.map((row) => ({
      label: row.blood_group,
      value: row.units
    }));

    const adequateCount = inventory.filter((r) => r.status === 'Adequate').length;
    const lowCount = inventory.filter((r) => r.status === 'Low Stock').length;
    const outCount = inventory.filter((r) => r.status === 'Out of Stock').length;

    body.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,#172554 0%,#312E81 60%,#7047EB 100%);color:#fff;margin-bottom:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
          <div>
            <span class="pill" style="background:rgba(255,255,255,0.16);color:#fff;margin-bottom:8px">License: ${LifeLine.esc(bank.license_no || 'Verified')}</span>
            <h2 style="font-size:1.6rem;margin-bottom:4px">${LifeLine.esc(bank.name)}</h2>
            <p style="opacity:0.86;font-size:0.92rem">${LifeLine.esc(bank.address || bank.city)} · ${LifeLine.esc(bank.phone)} · ${LifeLine.esc(bank.operating_hours || '24/7')}</p>
          </div>
          <button class="btn" style="background:#fff;color:var(--navy)" onclick="LifeLine.staffDash.switchTab('inventory')">Manage Blood Inventory →</button>
        </div>
      </div>

      ${
        low_stock.length
          ? `<div class="form-error" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:20px">
              <div>
                <strong>⚠ Low-Stock Alert (${low_stock.length} group${low_stock.length > 1 ? 's' : ''}):</strong>
                ${low_stock.map((l) => `${l.blood_group} (${l.units}u)`).join(', ')} below safety threshold.
              </div>
              <button class="btn btn-primary btn-sm" onclick="LifeLine.staffDash.openStockModal('${low_stock[0].blood_group}')">Restock Now</button>
            </div>`
          : ''
      }

      <div class="kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">Total Blood Units</div><div class="kpi-value">${total_units}</div></div>
          <div class="kpi-icon" style="background:var(--pink-light);color:var(--red-deep)">${LifeLine.icons.drop}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Low-Stock Groups</div><div class="kpi-value" style="color:var(--orange)">${low_stock.length}</div></div>
          <div class="kpi-icon" style="background:var(--orange-soft);color:#D97706">${LifeLine.icons.alert}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Active Emergencies</div><div class="kpi-value" style="color:var(--purple)">${reqData.pagination.total}</div></div>
          <div class="kpi-icon" style="background:var(--purple-soft);color:var(--purple)">${LifeLine.icons.pulse}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Recent Stock Logs</div><div class="kpi-value">${history.length}</div></div>
          <div class="kpi-icon" style="background:var(--green-soft);color:var(--green)">${LifeLine.icons.inventory}</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:22px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Blood Group-Wise Stock</h3>
            <span class="pill pill-orange">Amber &lt; 5 units</span>
          </div>
          ${LifeLine.renderBarChart(barItems, { threshold: 5 })}
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Inventory Health Breakdown</h3>
            <span class="pill pill-purple">8 Blood Groups</span>
          </div>
          ${LifeLine.renderDonutChart([
            { label: 'Adequate (≥5u)', value: adequateCount, color: '#16A36A' },
            { label: 'Low Stock (1–4u)', value: lowCount, color: '#FF9F43' },
            { label: 'Out of Stock (0u)', value: outCount, color: '#D92344' }
          ])}
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Recent Stock Updates</h3>
            <button class="btn btn-ghost btn-sm" onclick="LifeLine.staffDash.switchTab('inventory')">Full Log →</button>
          </div>
          ${
            history.slice(0, 5).length
              ? history
                  .slice(0, 5)
                  .map(
                    (h) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--border);font-size:0.88rem">
                      <div>
                        <span class="pill pill-red">${h.blood_group}</span>
                        <strong style="margin-left:6px">${h.previous_units} → ${h.new_units} units</strong>
                        <div style="font-size:0.78rem;color:var(--ink-muted)">${LifeLine.esc(h.reason || 'Stock update')} · ${LifeLine.esc(h.staff_name || 'Staff')}</div>
                      </div>
                      <span class="pill ${h.change_amount >= 0 ? 'pill-green' : 'pill-orange'}">${h.change_amount >= 0 ? `+${h.change_amount}` : h.change_amount}</span>
                    </div>`
                  )
                  .join('')
              : '<p style="color:var(--ink-muted)">No stock updates recorded yet.</p>'
          }
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Priority Emergency Requests</h3>
            <button class="btn btn-ghost btn-sm" onclick="LifeLine.staffDash.switchTab('requests')">Manage →</button>
          </div>
          ${
            reqData.requests.slice(0, 4).length
              ? reqData.requests
                  .slice(0, 4)
                  .map(
                    (r) => `
                    <div style="padding:10px;border:1px solid var(--border);border-radius:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px">
                      <div>
                        <strong>${LifeLine.esc(r.blood_group)} (${r.units}u) · ${LifeLine.esc(r.patient)}</strong>
                        <div style="font-size:0.8rem;color:var(--ink-muted)">${LifeLine.esc(r.hospital)}, ${LifeLine.esc(r.city)}</div>
                      </div>
                      <span class="pill ${r.urgency === 'critical' ? 'pill-critical' : 'pill-orange'}">${r.urgency.toUpperCase()}</span>
                    </div>`
                  )
                  .join('')
              : '<p style="color:var(--ink-muted)">No open emergency requests.</p>'
          }
        </div>
      </div>`;
  },

  async renderInventory(body) {
    const bankData = await LifeLine.api('/banks/mine');
    let rows = bankData.inventory;
    if (this.invFilterGroup) {
      rows = rows.filter((r) => r.blood_group === this.invFilterGroup);
    }
    if (this.invLowOnly) {
      rows = rows.filter((r) => r.units < r.min_threshold);
    }

    body.innerHTML = `
      <div class="card" style="margin-bottom:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px">
          <div>
            <h3>Blood Inventory Management · ${LifeLine.esc(bankData.bank.name)}</h3>
            <p style="color:var(--ink-secondary);font-size:0.9rem">Only authorized staff assigned to this blood bank can modify these stock levels.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <select class="form-control" style="width:150px" onchange="LifeLine.staffDash.invFilterGroup=this.value;LifeLine.staffDash.renderInventory(document.getElementById('staff-body'))">
              ${LifeLine.bloodOptions(this.invFilterGroup, 'All Groups')}
            </select>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.88rem;font-weight:600;cursor:pointer">
              <input type="checkbox" ${this.invLowOnly ? 'checked' : ''} onchange="LifeLine.staffDash.invLowOnly=this.checked;LifeLine.staffDash.renderInventory(document.getElementById('staff-body'))" />
              Low-Stock Only
            </label>
            <button class="btn btn-primary btn-sm" onclick="LifeLine.staffDash.openStockModal()">+ Add / Update Stock</button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Blood Group</th>
                <th>Available Units</th>
                <th>Stock Status</th>
                <th>Last Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map((r) => {
                  const statusCls = r.status === 'Adequate' ? 'pill-green' : r.status === 'Low Stock' ? 'pill-orange' : 'pill-red';
                  return `
                    <tr>
                      <td><div style="display:flex;align-items:center;gap:10px"><div class="blood-drop sm"><span>${r.blood_group}</span></div><strong>${r.blood_group}</strong></div></td>
                      <td><strong style="font-size:1.08rem">${r.units}</strong> <span style="color:var(--ink-muted);font-size:0.82rem">(min ${r.min_threshold})</span></td>
                      <td><span class="pill ${statusCls}">${r.status}</span></td>
                      <td style="color:var(--ink-muted);font-size:0.85rem">${LifeLine.formatDateTime(r.updated)}</td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap">
                          <button class="btn btn-secondary btn-sm" onclick="LifeLine.staffDash.quickAdjust('${r.blood_group}', 1)">+1</button>
                          <button class="btn btn-secondary btn-sm" onclick="LifeLine.staffDash.quickAdjust('${r.blood_group}', -1)">-1</button>
                          <button class="btn btn-purple btn-sm" onclick="LifeLine.staffDash.openStockModal('${r.blood_group}', ${r.units})">Update</button>
                        </div>
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px">Inventory Change History</h3>
        ${
          bankData.history.length
            ? `<div class="table-wrap"><table class="data-table">
                <thead><tr><th>Timestamp</th><th>Blood Group</th><th>Previous</th><th>New Units</th><th>Delta</th><th>Reason</th><th>Staff</th></tr></thead>
                <tbody>
                  ${bankData.history
                    .map(
                      (h) => `<tr>
                        <td style="font-size:0.84rem;color:var(--ink-muted)">${LifeLine.formatDateTime(h.created)}</td>
                        <td><span class="pill pill-red">${h.blood_group}</span></td>
                        <td>${h.previous_units}</td>
                        <td><strong>${h.new_units}</strong></td>
                        <td><span class="pill ${h.change_amount >= 0 ? 'pill-green' : 'pill-orange'}">${h.change_amount >= 0 ? `+${h.change_amount}` : h.change_amount}</span></td>
                        <td>${LifeLine.esc(h.reason || '—')}</td>
                        <td>${LifeLine.esc(h.staff_name || 'Staff')}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : LifeLine.emptyState('No History Yet', 'Stock additions and updates will appear here.')
        }
      </div>`;
  },

  async quickAdjust(bloodGroup, delta) {
    try {
      await LifeLine.api('/inventory', 'PUT', {
        blood_group: bloodGroup,
        units: Math.abs(delta),
        mode: delta > 0 ? 'add' : 'issue',
        reason: delta > 0 ? 'Quick +1 unit addition' : 'Quick -1 unit issuance'
      });
      LifeLine.toast(`${bloodGroup} inventory updated.`, 'success');
      await this.renderInventory(document.getElementById('staff-body'));
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  openStockModal(bloodGroup = 'O+', currentUnits = 0) {
    LifeLine.openModal(`
      <h3 style="margin-bottom:12px">Update Blood Bank Stock</h3>
      <form onsubmit="LifeLine.staffDash.submitStockModal(event)">
        <div class="form-group">
          <label class="form-label">Blood Group</label>
          <select id="sm-bg" class="form-control">${LifeLine.bloodOptions(bloodGroup)}</select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Operation Mode</label>
            <select id="sm-mode" class="form-control">
              <option value="set">Set Exact Units</option>
              <option value="add">Add New Units (+)</option>
              <option value="issue">Issue / Dispatch Units (-)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Units</label>
            <input id="sm-units" type="number" min="0" value="${currentUnits}" class="form-control" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Reason / Reference Note</label>
          <input id="sm-reason" class="form-control" placeholder="e.g., Donor camp restock or hospital dispatch" />
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px">
          <button type="button" class="btn btn-secondary" onclick="LifeLine.closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Stock Update</button>
        </div>
      </form>
    `);
  },

  async submitStockModal(e) {
    e.preventDefault();
    try {
      const res = await LifeLine.api('/inventory', 'PUT', {
        blood_group: document.getElementById('sm-bg').value,
        mode: document.getElementById('sm-mode').value,
        units: Number(document.getElementById('sm-units').value),
        reason: document.getElementById('sm-reason').value
      });
      LifeLine.closeModal();
      LifeLine.toast(`${res.blood_group} updated to ${res.units} units (${res.status}).`, 'success');
      this.render();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderRequests(body) {
    const data = await LifeLine.api('/requests?status=all&limit=30');
    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div>
            <h3>Emergency Blood Requests Console</h3>
            <p style="color:var(--ink-secondary);font-size:0.9rem">Coordinate critical hospital needs and update fulfilment status.</p>
          </div>
          <span class="pill pill-purple">${data.requests.length} Requests</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Patient</th><th>Group / Units</th><th>Hospital &amp; City</th><th>Urgency</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${data.requests
                .map(
                  (r) => `<tr>
                    <td><strong>${LifeLine.esc(r.patient)}</strong><div style="font-size:0.78rem;color:var(--ink-muted)">${LifeLine.esc(r.contact)}</div></td>
                    <td><span class="pill pill-red">${r.blood_group}</span> <strong>${r.units}u</strong></td>
                    <td>${LifeLine.esc(r.hospital)}<div style="font-size:0.78rem;color:var(--ink-muted)">${LifeLine.esc(r.city)}</div></td>
                    <td><span class="pill ${r.urgency === 'critical' ? 'pill-critical' : r.urgency === 'urgent' ? 'pill-orange' : 'pill-purple'}">${r.urgency.toUpperCase()}</span></td>
                    <td><span class="pill ${r.status === 'fulfilled' ? 'pill-green' : 'pill-blue'}">${r.status.replace('_', ' ')}</span></td>
                    <td>
                      <select class="form-control" style="padding:6px 10px;width:140px" onchange="LifeLine.staffDash.updateReqStatus(${r.id}, this.value)">
                        ${['open', 'in_progress', 'fulfilled', 'cancelled']
                          .map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`)
                          .join('')}
                      </select>
                    </td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async updateReqStatus(id, status) {
    try {
      await LifeLine.api(`/requests/${id}/status`, 'PATCH', { status });
      LifeLine.toast(`Request #${id} updated to ${status}.`, 'success');
      this.renderRequests(document.getElementById('staff-body'));
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderDonors(body) {
    body.innerHTML = `
      <div class="card" style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <h3>Registered Donor Directory</h3>
            <p style="color:var(--ink-secondary);font-size:0.9rem">Filter registered donors by blood group, city, and 90-day eligibility status.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="sd-bg" class="form-control" style="width:145px" onchange="LifeLine.staffDash.loadDonors()">${LifeLine.bloodOptions('', 'All Groups')}</select>
            <input id="sd-city" class="form-control" style="width:150px" placeholder="City..." oninput="LifeLine.staffDash.loadDonors()" />
            <select id="sd-elig" class="form-control" style="width:160px" onchange="LifeLine.staffDash.loadDonors()">
              <option value="true">Eligible Only</option>
              <option value="false">Include All Donors</option>
            </select>
          </div>
        </div>
      </div>
      <div id="staff-donor-table">Loading donor directory...</div>`;
    await this.loadDonors();
  },

  async loadDonors() {
    const el = document.getElementById('staff-donor-table');
    if (!el) return;
    const params = new URLSearchParams({
      blood_group: document.getElementById('sd-bg')?.value || '',
      city: document.getElementById('sd-city')?.value || '',
      eligible_only: document.getElementById('sd-elig')?.value || 'true',
      max_distance: 'all'
    });
    const data = await LifeLine.api(`/donors?${params}`);
    if (!data.donors.length) {
      el.innerHTML = LifeLine.emptyState('No Donors Found', 'Try widening your city or blood group filter.');
      return;
    }

    el.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Donor Name</th><th>Blood Group</th><th>City</th><th>Last Donation</th><th>Eligibility</th><th>Contact</th></tr></thead>
          <tbody>
            ${data.donors
              .map(
                (d) => `<tr>
                  <td><strong>${LifeLine.esc(d.name)}</strong><div style="font-size:0.78rem;color:var(--ink-muted)">${d.total_donations || 0} donation(s)</div></td>
                  <td><span class="pill pill-red">${LifeLine.esc(d.blood_group)}</span></td>
                  <td>${LifeLine.esc(d.city || '—')}</td>
                  <td>${LifeLine.formatDate(d.last_donation)}</td>
                  <td><span class="pill ${d.eligibility.isEligible ? 'pill-green' : 'pill-orange'}">${d.eligibility.isEligible ? 'Eligible' : `${d.eligibility.daysRemaining}d wait`}</span></td>
                  <td>${d.phone ? `<a href="tel:${LifeLine.esc(d.phone)}">${LifeLine.esc(d.phone)}</a>` : '<span class="pill pill-muted">Protected</span>'}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  },

  async renderReports(body) {
    const [bankData, analytics] = await Promise.all([LifeLine.api('/banks/mine'), LifeLine.api('/analytics')]);
    this.latestReportData = bankData;

    const donorBars = LifeLine.GROUPS.map((g) => ({
      label: g,
      value: analytics.donors_by_group?.find((x) => x.blood_group === g)?.count || 0,
      color: '#7047EB'
    }));

    body.innerHTML = `
      <div class="card" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <h3>Reports &amp; Monthly Inventory Analytics</h3>
          <p style="color:var(--ink-secondary);font-size:0.9rem">Live stock movement summary for ${LifeLine.esc(bankData.bank.name)}.</p>
        </div>
        <button class="btn btn-primary btn-sm" onclick="LifeLine.staffDash.exportCsv()">Download Inventory CSV</button>
      </div>

      <div class="grid-2" style="margin-bottom:20px">
        <div class="card">
          <h3 style="margin-bottom:12px">Current Bank Stock Distribution</h3>
          ${LifeLine.renderBarChart(bankData.inventory.map((i) => ({ label: i.blood_group, value: i.units })), { threshold: 5 })}
        </div>
        <div class="card">
          <h3 style="margin-bottom:12px">Registered Donors Across Network</h3>
          ${LifeLine.renderBarChart(donorBars)}
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px">Monthly Inventory Movement Summary</h3>
        ${
          bankData.monthly_summary.length
            ? `<div class="table-wrap"><table class="data-table">
                <thead><tr><th>Month</th><th>Units Added (+)</th><th>Units Issued (-)</th><th>Total Transactions</th></tr></thead>
                <tbody>
                  ${bankData.monthly_summary
                    .map(
                      (m) => `<tr>
                        <td><strong>${LifeLine.esc(m.month)}</strong></td>
                        <td><span class="pill pill-green">+${m.units_added}</span></td>
                        <td><span class="pill pill-orange">-${m.units_issued}</span></td>
                        <td>${m.transactions}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : LifeLine.emptyState('No Monthly Transactions', 'Stock additions and issuances will populate monthly summaries.')
        }
      </div>`;
  },

  exportCsv() {
    const data = this.latestReportData;
    if (!data) return;
    const lines = ['Blood Group,Available Units,Min Threshold,Status,Last Updated'];
    data.inventory.forEach((r) => {
      lines.push(`${r.blood_group},${r.units},${r.min_threshold},${r.status},"${r.updated || ''}"`);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeline-inventory-${data.bank.city.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    LifeLine.toast('Inventory CSV report exported.', 'success');
  },

  async renderProfile(body) {
    const u = LifeLine.state.user;
    const bank = u.bank || {};
    body.innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="card">
          <h3 style="margin-bottom:14px">Staff Member Profile</h3>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:0.94rem">
            <div><strong>Name:</strong> ${LifeLine.esc(u.name)}</div>
            <div><strong>Email:</strong> ${LifeLine.esc(u.email)}</div>
            <div><strong>Role:</strong> <span class="pill pill-purple">Authorized Blood Bank Staff</span></div>
            <div><strong>Assigned Bank:</strong> ${LifeLine.esc(bank.name || '—')}</div>
            <div><strong>License No:</strong> ${LifeLine.esc(bank.license_no || '—')}</div>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-bottom:14px">Update Blood Bank Contact Details</h3>
          <form onsubmit="LifeLine.staffDash.saveBankProfile(event)">
            <div class="form-group">
              <label class="form-label">Bank Phone</label>
              <input id="bp-phone" class="form-control" value="${LifeLine.esc(bank.phone || '')}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Bank Address</label>
              <input id="bp-addr" class="form-control" value="${LifeLine.esc(bank.address || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Operating Hours</label>
              <input id="bp-hours" class="form-control" value="${LifeLine.esc(bank.operating_hours || '24/7 Emergency Service')}" />
            </div>
            <button type="submit" class="btn btn-purple">Save Bank Details</button>
          </form>
        </div>
      </div>`;
  },

  async saveBankProfile(e) {
    e.preventDefault();
    try {
      const updatedBank = await LifeLine.api('/banks/mine', 'PUT', {
        phone: document.getElementById('bp-phone').value,
        address: document.getElementById('bp-addr').value,
        operating_hours: document.getElementById('bp-hours').value
      });
      LifeLine.state.user.bank = updatedBank;
      LifeLine.toast('Blood bank details updated.', 'success');
      this.render();
    } catch (err) {
      LifeLine.toast(err.message, 'error');
    }
  },

  async renderSettings(body) {
    return LifeLine.userDash.renderSettings(body);
  }
};
