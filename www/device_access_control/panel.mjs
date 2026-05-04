/**
 * Device Access Control Panel
 * A Home Assistant custom panel for managing per-user device access.
 */

const styles = `
  :host {
    display: block;
    font-family: var(--paper-font-body1_-_font-family, 'Roboto', sans-serif);
    --dac-primary: #1a73e8;
    --dac-danger: #d32f2f;
    --dac-warn: #f57c00;
    --dac-success: #2e7d32;
    --dac-readonly: #7b1fa2;
    --dac-surface: #fff;
    --dac-bg: #f5f5f5;
    --dac-border: #e0e0e0;
    --dac-text: #212121;
    --dac-muted: #757575;
  }

  * { box-sizing: border-box; }

  .container {
    max-width: 1100px;
    margin: 0 auto;
    padding: 24px 16px;
  }

  h1 {
    font-size: 1.6rem;
    font-weight: 500;
    color: var(--dac-text);
    margin: 0 0 8px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h1 svg { opacity: 0.7; }

  .subtitle {
    color: var(--dac-muted);
    font-size: 0.9rem;
    margin-bottom: 24px;
  }

  .card {
    background: var(--dac-surface);
    border-radius: 12px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.1);
    margin-bottom: 20px;
    overflow: hidden;
  }

  .card-header {
    padding: 16px 20px;
    border-bottom: 1px solid var(--dac-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
  }

  .card-header h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 500;
  }

  .card-body { padding: 20px; }

  /* Global policy strip */
  .policy-strip {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .policy-strip label {
    font-size: 0.85rem;
    color: var(--dac-muted);
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .policy-btn {
    padding: 6px 16px;
    border-radius: 20px;
    border: 2px solid var(--dac-border);
    background: none;
    cursor: pointer;
    font-size: 0.85rem;
    font-weight: 500;
    transition: all 0.15s;
    color: var(--dac-text);
  }

  .policy-btn.active[data-policy="allow"] { border-color: var(--dac-success); background: var(--dac-success); color: #fff; }
  .policy-btn.active[data-policy="deny"]  { border-color: var(--dac-danger);  background: var(--dac-danger);  color: #fff; }
  .policy-btn.active[data-policy="readonly"] { border-color: var(--dac-readonly); background: var(--dac-readonly); color: #fff; }

  /* Add Rule Form */
  .form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
    align-items: end;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .form-group label {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--dac-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .form-group select,
  .form-group input {
    padding: 9px 12px;
    border-radius: 8px;
    border: 1.5px solid var(--dac-border);
    font-size: 0.9rem;
    background: var(--dac-bg);
    color: var(--dac-text);
    transition: border-color 0.15s;
    width: 100%;
  }

  .form-group select:focus,
  .form-group input:focus {
    outline: none;
    border-color: var(--dac-primary);
  }

  .btn {
    padding: 9px 20px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 500;
    transition: all 0.15s;
    white-space: nowrap;
  }

  .btn-primary {
    background: var(--dac-primary);
    color: #fff;
  }
  .btn-primary:hover { opacity: 0.88; }
  .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

  .btn-danger-sm {
    padding: 4px 10px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--dac-danger);
    cursor: pointer;
    font-size: 0.8rem;
    font-weight: 500;
    transition: background 0.12s;
  }
  .btn-danger-sm:hover { background: #fde8e8; }

  /* Rules Table */
  .rules-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
  }

  .rules-table th {
    text-align: left;
    padding: 10px 12px;
    border-bottom: 2px solid var(--dac-border);
    color: var(--dac-muted);
    font-weight: 600;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .rules-table td {
    padding: 11px 12px;
    border-bottom: 1px solid var(--dac-border);
    vertical-align: middle;
  }

  .rules-table tr:last-child td { border-bottom: none; }
  .rules-table tr:hover td { background: var(--dac-bg); }

  /* Badges */
  .badge {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 12px;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: capitalize;
  }

  .badge-allow    { background: #e8f5e9; color: var(--dac-success); }
  .badge-deny     { background: #fde8e8; color: var(--dac-danger); }
  .badge-readonly { background: #f3e5f5; color: var(--dac-readonly); }

  .scope-chip {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 8px;
    background: #e3f2fd;
    color: #1565c0;
    font-size: 0.78rem;
    font-weight: 500;
    margin-right: 4px;
  }

  .empty-state {
    text-align: center;
    padding: 40px 20px;
    color: var(--dac-muted);
    font-size: 0.9rem;
  }

  .empty-state svg { opacity: 0.25; display: block; margin: 0 auto 12px; }

  .user-filter {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }

  .user-pill {
    padding: 5px 14px;
    border-radius: 20px;
    border: 1.5px solid var(--dac-border);
    background: none;
    cursor: pointer;
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--dac-muted);
    transition: all 0.12s;
  }

  .user-pill.active {
    border-color: var(--dac-primary);
    background: var(--dac-primary);
    color: #fff;
  }

  .status-bar {
    font-size: 0.8rem;
    padding: 6px 12px;
    border-radius: 6px;
    display: none;
    margin-top: 12px;
  }

  .status-bar.show { display: block; }
  .status-bar.success { background: #e8f5e9; color: var(--dac-success); }
  .status-bar.error   { background: #fde8e8; color: var(--dac-danger); }

  .loading {
    text-align: center;
    padding: 40px;
    color: var(--dac-muted);
  }

  .admin-notice {
    background: #fff8e1;
    border-left: 4px solid #f9a825;
    padding: 10px 16px;
    font-size: 0.85rem;
    color: #5d4037;
    border-radius: 0 8px 8px 0;
    margin-bottom: 16px;
  }

  code {
    background: #f5f5f5;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 0.85em;
    font-family: monospace;
  }

  @media (max-width: 600px) {
    .rules-table th:nth-child(3),
    .rules-table td:nth-child(3) { display: none; }
  }
`;

const SCOPE_LABELS = {
  entity: '📦 Entity',
  domain: '🏷️ Domain',
  area: '🏠 Area',
  device: '🔌 Device',
  label: '🔖 Label',
};

const ACTION_LABELS = {
  allow: 'Allow',
  deny: 'Deny',
  readonly: 'Read Only',
};

class DeviceAccessControlPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._users = [];
    this._entities = [];
    this._domains = [];
    this._areas = [];
    this._devices = [];
    this._rules = {};
    this._defaultPolicy = 'allow';
    this._filterUserId = 'all';
    this._loaded = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._loaded) {
      this._loaded = true;
      this._render();
      this._loadData();
    }
  }

  async _ws(type, params = {}) {
    return new Promise((resolve, reject) => {
      this._hass.connection.sendMessagePromise({ type, ...params })
        .then(resolve)
        .catch(reject);
    });
  }

  async _loadData() {
    try {
      const [cfg, usersRes, entitiesRes] = await Promise.all([
        this._ws('device_access_control/get_config'),
        this._ws('device_access_control/get_users'),
        this._ws('device_access_control/get_entities'),
      ]);

      this._rules = cfg.rules || {};
      this._defaultPolicy = cfg.default_policy || 'allow';
      this._users = (usersRes.users || []).filter(u => u.is_active && !u.system_generated);
      this._entities = entitiesRes.entities || [];
      this._domains = entitiesRes.domains || [];
      this._areas = entitiesRes.areas || [];
      this._devices = entitiesRes.devices || [];

      this._renderContent();
    } catch (e) {
      this._showStatus('Failed to load data: ' + e.message, 'error');
    }
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>${styles}</style>
      <div class="container">
        <h1>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
          </svg>
          Device Access Control
        </h1>
        <p class="subtitle">Restrict which users can view or control specific entities, devices, areas, and domains.</p>
        <div class="admin-notice">
          ⚠️ <strong>Admins are always exempt</strong> from all restrictions. Rules apply to non-admin users only.
        </div>
        <div id="content"><div class="loading">Loading configuration…</div></div>
      </div>
    `;
  }

  _renderContent() {
    const content = this.shadowRoot.getElementById('content');
    content.innerHTML = `
      ${this._renderPolicyCard()}
      ${this._renderAddRuleCard()}
      ${this._renderRulesCard()}
    `;
    this._bindEvents();
    this._updateScopeValueField();
  }

  _renderPolicyCard() {
    const p = this._defaultPolicy;
    return `
    <div class="card">
      <div class="card-header"><h2>Default Policy</h2></div>
      <div class="card-body">
        <p style="margin:0 0 14px; font-size:.88rem; color:var(--dac-muted);">
          Applied when no specific rule matches a user + entity combination.
        </p>
        <div class="policy-strip">
          <label>Set default to:</label>
          <button class="policy-btn ${p==='allow'?'active':''}" data-policy="allow">✅ Allow All</button>
          <button class="policy-btn ${p==='readonly'?'active':''}" data-policy="readonly">👁️ Read Only</button>
          <button class="policy-btn ${p==='deny'?'active':''}" data-policy="deny">🚫 Deny All</button>
        </div>
        <div id="policy-status" class="status-bar"></div>
      </div>
    </div>`;
  }

  _renderAddRuleCard() {
    const userOptions = this._users.map(u =>
      `<option value="${u.id}">${u.name}${u.is_admin ? ' (admin — rules ignored)' : ''}</option>`
    ).join('');

    return `
    <div class="card">
      <div class="card-header"><h2>Add Rule</h2></div>
      <div class="card-body">
        <div class="form-grid">
          <div class="form-group">
            <label>User</label>
            <select id="rule-user">
              <option value="">— Select user —</option>
              ${userOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Scope Type</label>
            <select id="rule-scope-type">
              <option value="entity">Entity (single device)</option>
              <option value="domain">Domain (e.g. light, switch)</option>
              <option value="area">Area (room)</option>
              <option value="device">Device</option>
              <option value="label">Label</option>
            </select>
          </div>
          <div class="form-group">
            <label>Scope Value</label>
            <select id="rule-scope-value-select" style="display:none"></select>
            <input id="rule-scope-value-input" type="text" placeholder="e.g. light.kitchen" />
          </div>
          <div class="form-group">
            <label>Action</label>
            <select id="rule-action">
              <option value="deny">🚫 Deny (hide + block)</option>
              <option value="readonly">👁️ Read Only (show, no control)</option>
              <option value="allow">✅ Allow (explicit allow)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Name (optional)</label>
            <input id="rule-name" type="text" placeholder="e.g. Kids can't touch thermostat" />
          </div>
          <div class="form-group" style="justify-content:flex-end">
            <button class="btn btn-primary" id="add-rule-btn">Add Rule</button>
          </div>
        </div>
        <div id="add-status" class="status-bar"></div>
      </div>
    </div>`;
  }

  _renderRulesCard() {
    const userPills = `
      <div class="user-filter">
        <button class="user-pill ${this._filterUserId==='all'?'active':''}" data-uid="all">All Users</button>
        ${this._users.map(u =>
          `<button class="user-pill ${this._filterUserId===u.id?'active':''}" data-uid="${u.id}">${u.name}</button>`
        ).join('')}
      </div>`;

    const filteredRules = Object.values(this._rules).filter(r =>
      this._filterUserId === 'all' || r.user_id === this._filterUserId
    );

    let tableBody;
    if (filteredRules.length === 0) {
      tableBody = `<tr><td colspan="6">
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
          </svg>
          No rules yet — everything falls through to the default policy.
        </div>
      </td></tr>`;
    } else {
      tableBody = filteredRules.map(rule => {
        const user = this._users.find(u => u.id === rule.user_id);
        const userName = user ? user.name : rule.user_id;
        const scopeLabel = SCOPE_LABELS[rule.scope_type] || rule.scope_type;
        return `
          <tr>
            <td>${rule.name ? `<strong>${rule.name}</strong><br><small style="color:var(--dac-muted)">${rule.rule_id.slice(0,8)}</small>` : `<code>${rule.rule_id.slice(0,8)}</code>`}</td>
            <td>${userName}</td>
            <td><span class="scope-chip">${scopeLabel}</span>${rule.scope_value}</td>
            <td><span class="badge badge-${rule.action}">${ACTION_LABELS[rule.action]}</span></td>
            <td><button class="btn-danger-sm" data-delete="${rule.rule_id}">Delete</button></td>
          </tr>`;
      }).join('');
    }

    return `
    <div class="card">
      <div class="card-header">
        <h2>Active Rules <span style="color:var(--dac-muted);font-weight:400;font-size:.85rem;">(${Object.keys(this._rules).length} total)</span></h2>
        ${userPills}
      </div>
      <div style="overflow-x:auto">
        <table class="rules-table">
          <thead>
            <tr>
              <th>Rule</th>
              <th>User</th>
              <th>Scope</th>
              <th>Action</th>
              <th></th>
            </tr>
          </thead>
          <tbody id="rules-tbody">${tableBody}</tbody>
        </table>
      </div>
    </div>`;
  }

  _updateScopeValueField() {
    const scopeType = this.shadowRoot.getElementById('rule-scope-type')?.value;
    const selectEl = this.shadowRoot.getElementById('rule-scope-value-select');
    const inputEl = this.shadowRoot.getElementById('rule-scope-value-input');
    if (!scopeType || !selectEl || !inputEl) return;

    let options = '';
    let useSelect = true;

    switch (scopeType) {
      case 'entity':
        options = this._entities.map(e =>
          `<option value="${e.entity_id}">${e.name} (${e.entity_id})</option>`
        ).join('');
        break;
      case 'domain':
        options = this._domains.map(d => `<option value="${d}">${d}</option>`).join('');
        break;
      case 'area':
        options = this._areas.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
        break;
      case 'device':
        options = this._devices.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
        break;
      case 'label':
        // Collect unique labels
        const labels = [...new Set(this._entities.flatMap(e => e.labels || []))];
        if (labels.length > 0) {
          options = labels.map(l => `<option value="${l}">${l}</option>`).join('');
        } else {
          useSelect = false;
        }
        break;
      default:
        useSelect = false;
    }

    if (useSelect) {
      selectEl.innerHTML = options;
      selectEl.style.display = 'block';
      inputEl.style.display = 'none';
    } else {
      selectEl.style.display = 'none';
      inputEl.style.display = 'block';
      inputEl.placeholder = scopeType === 'label' ? 'Enter label name' : 'Enter value';
    }
  }

  _getScopeValue() {
    const selectEl = this.shadowRoot.getElementById('rule-scope-value-select');
    const inputEl = this.shadowRoot.getElementById('rule-scope-value-input');
    if (selectEl.style.display !== 'none') return selectEl.value;
    return inputEl.value.trim();
  }

  _showStatus(id, msg, type) {
    const el = this.shadowRoot.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.className = `status-bar show ${type}`;
    setTimeout(() => { el.className = 'status-bar'; }, 3500);
  }

  _bindEvents() {
    // Policy buttons
    this.shadowRoot.querySelectorAll('.policy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const policy = btn.dataset.policy;
        try {
          await this._ws('device_access_control/set_default_policy', { policy });
          this._defaultPolicy = policy;
          this.shadowRoot.querySelectorAll('.policy-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this._showStatus('policy-status', `Default policy set to "${policy}"`, 'success');
        } catch (e) {
          this._showStatus('policy-status', 'Error: ' + e.message, 'error');
        }
      });
    });

    // Scope type change
    this.shadowRoot.getElementById('rule-scope-type')?.addEventListener('change', () => {
      this._updateScopeValueField();
    });

    // Add rule
    this.shadowRoot.getElementById('add-rule-btn')?.addEventListener('click', async () => {
      const userId = this.shadowRoot.getElementById('rule-user').value;
      const scopeType = this.shadowRoot.getElementById('rule-scope-type').value;
      const scopeValue = this._getScopeValue();
      const action = this.shadowRoot.getElementById('rule-action').value;
      const name = this.shadowRoot.getElementById('rule-name').value.trim();

      if (!userId) { this._showStatus('add-status', 'Please select a user.', 'error'); return; }
      if (!scopeValue) { this._showStatus('add-status', 'Please select or enter a scope value.', 'error'); return; }

      try {
        const res = await this._ws('device_access_control/set_rule', {
          user_id: userId, scope_type: scopeType, scope_value: scopeValue, action, name
        });
        this._rules[res.rule_id] = res.rule;
        this._showStatus('add-status', 'Rule added successfully.', 'success');
        this._refreshRulesCard();
      } catch (e) {
        this._showStatus('add-status', 'Error: ' + e.message, 'error');
      }
    });

    // User filter pills
    this.shadowRoot.querySelectorAll('.user-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        this._filterUserId = pill.dataset.uid;
        this._refreshRulesCard();
      });
    });

    // Delete rule buttons
    this.shadowRoot.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ruleId = btn.dataset.delete;
        if (!confirm('Delete this rule?')) return;
        try {
          await this._ws('device_access_control/delete_rule', { rule_id: ruleId });
          delete this._rules[ruleId];
          this._refreshRulesCard();
        } catch (e) {
          alert('Error deleting rule: ' + e.message);
        }
      });
    });
  }

  _refreshRulesCard() {
    // Re-render just the rules card portion
    const content = this.shadowRoot.getElementById('content');
    // Replace the 3rd child (rules card)
    const cards = content.querySelectorAll('.card');
    if (cards.length >= 3) {
      const newCard = document.createElement('div');
      newCard.innerHTML = this._renderRulesCard();
      cards[2].replaceWith(newCard.firstElementChild);
      this._bindRulesEvents();
    }
  }

  _bindRulesEvents() {
    this.shadowRoot.querySelectorAll('.user-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        this._filterUserId = pill.dataset.uid;
        this._refreshRulesCard();
      });
    });

    this.shadowRoot.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ruleId = btn.dataset.delete;
        if (!confirm('Delete this rule?')) return;
        try {
          await this._ws('device_access_control/delete_rule', { rule_id: ruleId });
          delete this._rules[ruleId];
          this._refreshRulesCard();
        } catch (e) {
          alert('Error deleting rule: ' + e.message);
        }
      });
    });
  }
}

customElements.define('device-access-control-panel', DeviceAccessControlPanel);

// Strategy setup helper — appended to panel
(function patchPanelForStrategy() {
  const _orig = DeviceAccessControlPanel.prototype._renderContent;
  DeviceAccessControlPanel.prototype._renderContent = function () {
    _orig.call(this);
    const content = this.shadowRoot.getElementById("content");
    if (!content) return;
    const guide = document.createElement("div");
    guide.innerHTML = `
      <div class="card" style="margin-top:20px">
        <div class="card-header"><h2>🗺️ Lovelace Dashboard Strategy</h2></div>
        <div class="card-body" style="font-size:.88rem;line-height:1.7">
          <p style="margin:0 0 10px">Auto-generate a filtered dashboard for each user using the <strong>dac-strategy</strong>.</p>
          <strong>Step 1</strong> — Add the strategy script as a Lovelace resource:<br>
          <em>Settings → Dashboards → ⋮ → Resources → Add resource</em><br>
          URL: <code>/local/device_access_control/strategy.mjs</code> &nbsp; Type: <strong>JavaScript module</strong>
          <br><br>
          <strong>Step 2</strong> — Create a new dashboard and set its strategy in Raw Config Editor:
          <pre style="background:var(--dac-bg);padding:12px;border-radius:8px;overflow-x:auto;font-size:.82rem">strategy:
  type: custom:dac-strategy
  options:
    group_by: area        # area | domain | none
    show_readonly: true   # show read-only entities greyed out
    hide_denied: true     # hide denied entities entirely</pre>
          <strong>Step 3</strong> — Share the dashboard URL with the restricted user. They'll only see what their rules allow.
        </div>
      </div>`;
    content.appendChild(guide);
  };
})();
