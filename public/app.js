'use strict';

/* ══════════════════════════════════════
   CONFIG — point to your Express backend
══════════════════════════════════════ */
const API = 'http://localhost:3000/api';

/* ══════════════════════════════════════
   LOCAL STATE (populated from API)
══════════════════════════════════════ */
let volunteers = [];
let logsData   = [];
let inventory  = [];
let queryCount = 0;

/* ══════════════════════════════════════
   API HELPERS
══════════════════════════════════════ */
async function apiFetch(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || res.statusText);
  return json;
}

const apiGet  = path          => apiFetch(path);
const apiPost = (path, body)  => apiFetch(path, { method: 'POST',  body: JSON.stringify(body) });
const apiPatch = (path, body) => apiFetch(path, { method: 'PATCH', body: JSON.stringify(body) });

/* ══════════════════════════════════════
   INIT — load all data from the backend
══════════════════════════════════════ */
async function initApp() {
  try {
    await apiFetch('/health');
    showToast('Connected to relief_ops_db (SQLite backend)', 'success');
  } catch {
    showToast('⚠ Backend offline — check server.js is running', 'error');
    return;
  }

  await Promise.all([
    loadVolunteers(),
    loadLogs(),
    loadInventory(),
  ]);

  renderDDL();
  renderSchemaDetail();
  renderERD();
  renderObjects();
}

/* ══════════════════════════════════════
   DATA LOADERS
══════════════════════════════════════ */
async function loadVolunteers() {
  const { data } = await apiGet('/volunteers');
  volunteers = data.map(v => ({
    ...v,
    color:       v.color,
    initials:    v.initials,
    skillClass:  { Medical:'red', Logistics:'blue', 'S&R':'amber', Comms:'purple' }[v.skill] || 'blue',
    statusLabel: { Active:'Active', 'En Route':'En Route', Offline:'Offline' }[v.status] || v.status,
    status:      { Active:'green', 'En Route':'amber', Offline:'red' }[v.status] || 'red',
  }));
  renderVolunteers(volunteers.slice(0, 5));
  renderVolunteersFull(volunteers);
  document.getElementById('kpi-volunteers').textContent  = volunteers.length;
  document.getElementById('sb-vol-count').textContent    = volunteers.length;
}

async function loadLogs() {
  const { data } = await apiGet('/distribution');
  logsData = data;
  renderLogs(logsData.slice(0, 5));
  renderLogsFull(logsData);
}

async function loadInventory() {
  const { data } = await apiGet('/inventory');
  inventory = data;
  renderInventory();
}

/* ══════════════════════════════════════
   RENDER FUNCTIONS  (unchanged from original)
══════════════════════════════════════ */
function renderVolunteers(list) {
  document.getElementById('volunteer-tbody').innerHTML = list.map(v => `
    <tr>
      <td><div class="person-cell"><div class="avatar-sm" style="background:${v.color}">${v.initials}</div>${v.name}</div></td>
      <td><span class="tag ${v.skillClass}">${v.skill}</span></td>
      <td>${v.zone}</td>
      <td><span class="status-dot ${v.status}"></span>${v.statusLabel}</td>
      <td class="mono">${v.seen}</td>
    </tr>`).join('');
  document.getElementById('vol-footer').innerHTML =
    `Showing ${list.length} of ${volunteers.length} volunteers · <a href="#" onclick="showTab('volunteers')">View All →</a>`;
}

function renderVolunteersFull(list) {
  document.getElementById('vol-full-tbody').innerHTML = list.map(v => `
    <tr>
      <td class="mono" style="color:var(--muted)">${v.id}</td>
      <td><div class="person-cell"><div class="avatar-sm" style="background:${v.color}">${v.initials}</div>${v.name}</div></td>
      <td><span class="tag ${v.skillClass}">${v.skill}</span></td>
      <td>${v.zone}</td>
      <td class="mono" style="color:var(--muted)">${v.phone}</td>
      <td><span class="status-dot ${v.status}"></span>${v.statusLabel}</td>
      <td class="mono">${v.seen}</td>
    </tr>`).join('');
  document.getElementById('vol-full-footer').innerHTML =
    `${list.length} volunteers · SELECT * FROM volunteers JOIN zones USING(zone_id)`;
}

function renderLogs(list) {
  document.getElementById('logs-tbody').innerHTML = list.map(l => `
    <tr${l.fresh ? ' class="log-new"' : ''}>
      <td class="mono">${l.id}</td><td class="mono">${l.time}</td>
      <td>${l.item}</td><td>${l.qty}</td>
      <td><span class="zone-tag ${l.zoneClass}">${l.zone}</span></td>
      <td>${l.vol}</td><td>${l.truck}</td>
      <td><span class="status-badge ${l.status}">${l.statusLabel}</span></td>
      <td class="mono coords">${l.coords}</td>
    </tr>`).join('');
  document.getElementById('logs-footer').innerHTML =
    `Showing ${list.length} of ${logsData.length} logs · Trigger: <span class="mono" style="color:var(--teal)">trg_update_inventory</span>`;
}

function renderLogsFull(list) {
  const el = document.getElementById('dist-full-tbody');
  if (!el) return;
  el.innerHTML = list.map(l => `
    <tr${l.fresh ? ' class="log-new"' : ''}>
      <td class="mono">${l.id}</td><td class="mono">${l.time}</td>
      <td>${l.item}</td><td>${l.qty}</td>
      <td><span class="zone-tag ${l.zoneClass}">${l.zone}</span></td>
      <td>${l.vol}</td><td>${l.truck}</td>
      <td><span class="status-badge ${l.status}">${l.statusLabel}</span></td>
      <td class="mono coords">${l.coords}</td>
    </tr>`).join('');
  document.getElementById('dist-full-footer').innerHTML =
    `${list.length} records · POST /api/distribution → sp_log_distribution`;
}

function renderInventory() {
  document.getElementById('inv-tbody').innerHTML = inventory.map(i => {
    const pct      = Math.round(i.pct);
    const barColor = pct < 20 ? 'var(--red)' : pct < 50 ? 'var(--amber)' : 'var(--green)';
    return `<tr>
      <td class="mono" style="color:var(--muted)">${i.item_code}</td>
      <td>${i.name}</td>
      <td><span class="tag blue">${i.cat}</span></td>
      <td class="mono">${i.stock}</td>
      <td class="mono">${i.cap}</td>
      <td>
        <div class="progress-wrap"><div class="progress-bar" style="width:${pct}%;background:${barColor}"></div></div>
        <span class="prog-label">${pct}%</span>
        ${pct < 20 ? '<span class="critical-text"> ⚠ LOW</span>' : ''}
      </td>
      <td style="color:var(--muted);font-size:12px">${i.depot}</td>
      <td><span class="status-badge ${i.badge}">${i.label}</span></td>
    </tr>`;
  }).join('');
}

/* ══════════════════════════════════════
   FILTERS
══════════════════════════════════════ */
function filterVolunteers() {
  const q  = document.getElementById('vol-search').value.toLowerCase();
  const sk = document.getElementById('vol-skill-filter').value;
  renderVolunteers(volunteers.filter(v =>
    (!q  || v.name.toLowerCase().includes(q) || v.zone.toLowerCase().includes(q)) &&
    (!sk || v.skill === sk)));
}

function filterVolunteers2() {
  const q  = document.getElementById('vol-search2').value.toLowerCase();
  const sk = document.getElementById('vol-skill-filter2').value;
  const st = document.getElementById('vol-status-filter').value;
  renderVolunteersFull(volunteers.filter(v =>
    (!q  || v.name.toLowerCase().includes(q) || v.zone.toLowerCase().includes(q)) &&
    (!sk || v.skill === sk) &&
    (!st || v.status === st)));
}

function filterLogs() {
  const zone = document.getElementById('dist-zone-filter').value;
  const st   = document.getElementById('dist-status-filter').value;
  const statusMap = { stable: 'Delivered', warning: 'In Transit', critical: 'Delayed' };
  renderLogsFull(logsData.filter(l =>
    (!zone || l.zone === zone) &&
    (!st   || l.statusLabel === (statusMap[st] || st))));
}

/* ══════════════════════════════════════
   TAB NAVIGATION
══════════════════════════════════════ */
function showTab(name) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pane = document.getElementById('tab-' + name);
  if (pane) pane.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => {
    if (n.getAttribute('onclick') && n.getAttribute('onclick').includes(`'${name}'`)) n.classList.add('active');
  });
  if (name === 'volunteers')  renderVolunteersFull(volunteers);
  if (name === 'distribution') renderLogsFull(logsData);
  if (name === 'inventory')   renderInventory();
}

/* ══════════════════════════════════════
   SQL CONSOLE  (now hits POST /api/sql)
══════════════════════════════════════ */
const PRESETS = [
  { label:'All Volunteers',     sql:'SELECT vol_id, name, skill, status, last_seen FROM volunteers ORDER BY status;' },
  { label:'Critical Inventory', sql:'SELECT * FROM v_critical_inventory;' },
  { label:'Delivery Summary',   sql:'SELECT * FROM v_delivery_summary;' },
  { label:'Active Volunteers',  sql:'SELECT * FROM v_active_volunteers;' },
  { label:'Offline Volunteers', sql:'SELECT * FROM v_offline_volunteers;' },
  { label:'Zone A Deliveries',  sql:"SELECT log_code, item_name, quantity, vol_name, delivery_status FROM distribution_log WHERE zone_name='Zone A';" },
  { label:'Pending Restocks',   sql:"SELECT * FROM restock_requests WHERE status != 'Fulfilled' ORDER BY priority;" },
  { label:'Low Stock',          sql:"SELECT item_name, stock_level, capacity, ROUND(stock_level*100.0/capacity,1)||'%' AS pct FROM inventory ORDER BY stock_level*1.0/capacity ASC;" },
  { label:'JOIN Example',       sql:'SELECT v.name, v.skill, z.zone_name, z.area_name FROM volunteers v JOIN zones z ON v.zone_id=z.zone_id;' },
  { label:'All Tables',         sql:"SELECT name, type FROM sqlite_master WHERE type IN ('table','view','trigger','index') ORDER BY type, name;" },
];

function initSQLPresets() {
  const bar = document.getElementById('sql-presets');
  bar.innerHTML = PRESETS.map((p,i) => `<button class="sql-preset" onclick="runPreset(${i})">${p.label}</button>`).join('');
}

function runPreset(idx) {
  const sql = typeof idx === 'string' ? idx : PRESETS[idx].sql;
  document.getElementById('sql-input').value = sql;
  runQuery();
}

async function runQuery() {
  const input = document.getElementById('sql-input').value.trim();
  if (!input) { showToast('Write a query first', 'error'); return; }
  const area = document.getElementById('sql-result-area');
  area.innerHTML = '<div class="sql-empty">Running query…</div>';

  const t0 = performance.now();
  try {
    const json = await apiPost('/sql', { sql: input });
    const elapsed = (performance.now() - t0).toFixed(1);
    queryCount++;
    document.getElementById('kpi-queries').textContent = queryCount;
    document.getElementById('db-q-count').textContent  = queryCount;

    const results = json.results;

    if (!results || results.length === 0) {
      area.innerHTML = `<div class="sql-empty"><i class="fa-solid fa-circle-check" style="color:var(--green);font-size:18px;display:block;margin-bottom:.4rem"></i>
        Query executed — ${json.changes ?? 0} row(s) affected.</div>
        <div class="sql-meta"><span>${json.changes ?? 0} changes</span><span>${elapsed}ms · SQLite backend</span></div>`;
      return;
    }

    const { columns, values } = results[0];
    area.innerHTML = `
      <div class="sql-result">
        <table class="sql-result-table">
          <thead><tr>${columns.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
          <tbody>${values.map(r=>`<tr>${r.map(c=>`<td>${c ?? '<span style="color:var(--muted)">NULL</span>'}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="sql-meta"><span>${values.length} row${values.length!==1?'s':''} returned</span><span>${elapsed} ms · SQLite backend</span></div>`;
    showToast(`${values.length} row${values.length!==1?'s':''} · ${elapsed}ms`, 'success');
  } catch(e) {
    area.innerHTML = `<div class="sql-error"><i class="fa-solid fa-circle-xmark"></i> ${e.message}</div>`;
    showToast('SQL Error: ' + e.message.slice(0, 50), 'error');
  }
}

function clearConsole() {
  document.getElementById('sql-input').value = '';
  document.getElementById('sql-result-area').innerHTML =
    '<div class="sql-empty"><i class="fa-solid fa-terminal" style="font-size:24px;color:var(--muted);display:block;margin-bottom:.5rem;"></i>Run a query to see results</div>';
}

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    const inp = document.getElementById('sql-input');
    if (document.activeElement === inp) { e.preventDefault(); runQuery(); }
  }
  if (e.key === 'Escape')
    document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
});

/* ══════════════════════════════════════
   SCHEMA DETAIL  (static, matches DDL)
══════════════════════════════════════ */
const schemaInfo = [
  { table:'zones', cols:[
    {name:'zone_id',type:'INTEGER',pk:true},{name:'zone_name',type:'TEXT'},{name:'area_name',type:'TEXT'},{name:'lat',type:'REAL'},{name:'lng',type:'REAL'}
  ]},
  { table:'volunteers', cols:[
    {name:'vol_id',type:'INTEGER',pk:true},{name:'name',type:'TEXT'},{name:'initials',type:'TEXT'},{name:'skill',type:'TEXT'},
    {name:'zone_id',type:'INTEGER',fk:'zones'},{name:'phone',type:'TEXT'},{name:'status',type:'TEXT'},{name:'color_hex',type:'TEXT'},{name:'last_seen',type:'TEXT'}
  ]},
  { table:'inventory', cols:[
    {name:'item_id',type:'INTEGER',pk:true},{name:'item_code',type:'TEXT'},{name:'item_name',type:'TEXT'},{name:'category',type:'TEXT'},
    {name:'stock_level',type:'INTEGER'},{name:'capacity',type:'INTEGER'},{name:'depot',type:'TEXT'},{name:'last_updated',type:'TEXT'}
  ]},
  { table:'distribution_log', cols:[
    {name:'log_id',type:'INTEGER',pk:true},{name:'log_code',type:'TEXT'},{name:'log_time',type:'TEXT'},
    {name:'item_id',type:'INTEGER',fk:'inventory'},{name:'item_name',type:'TEXT'},{name:'quantity',type:'TEXT'},
    {name:'zone_id',type:'INTEGER',fk:'zones'},{name:'zone_name',type:'TEXT'},
    {name:'vol_id',type:'INTEGER',fk:'volunteers'},{name:'vol_name',type:'TEXT'},
    {name:'vehicle',type:'TEXT'},{name:'delivery_status',type:'TEXT'},{name:'coords',type:'TEXT'},{name:'is_fresh',type:'INTEGER'}
  ]},
  { table:'restock_requests', cols:[
    {name:'req_id',type:'INTEGER',pk:true},{name:'item_id',type:'INTEGER',fk:'inventory'},{name:'item_name',type:'TEXT'},
    {name:'qty_requested',type:'INTEGER'},{name:'depot',type:'TEXT'},{name:'priority',type:'TEXT'},{name:'status',type:'TEXT'},{name:'requested_at',type:'TEXT'}
  ]},
];

function renderSchemaDetail() {
  const el = document.getElementById('schema-detail');
  el.innerHTML = schemaInfo.map(t => `
    <div class="schema-section">
      <div class="schema-table-name"><i class="fa-solid fa-table"></i>${t.table}</div>
      ${t.cols.map(c => `
        <div class="schema-col">
          ${c.pk ? '<span class="pk">PK</span>' : c.fk ? `<span class="fk">FK→${c.fk}</span>` : '<span style="width:30px;display:inline-block"></span>'}
          <span style="color:var(--text)">${c.name}</span>
          <span class="schema-col-type">${c.type}</span>
        </div>`).join('')}
    </div>`).join('<hr style="border:none;border-top:1px solid var(--border);margin:.75rem 0"/>');
}

/* ══════════════════════════════════════
   ERD SVG  (unchanged)
══════════════════════════════════════ */
function renderERD() {
  document.getElementById('erd-container').innerHTML = `
<svg class="erd-svg" viewBox="0 0 720 480" xmlns="http://www.w3.org/2000/svg" style="width:100%;font-family:'IBM Plex Mono',monospace;">
  <defs>
    <marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="rgba(0,212,170,0.6)"/>
    </marker>
  </defs>
  <line x1="180" y1="120" x2="280" y2="200" stroke="rgba(0,212,170,0.35)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arr)"/>
  <line x1="540" y1="120" x2="440" y2="200" stroke="rgba(0,212,170,0.35)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arr)"/>
  <line x1="360" y1="280" x2="200" y2="350" stroke="rgba(0,212,170,0.35)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arr)"/>
  <line x1="360" y1="280" x2="540" y2="350" stroke="rgba(0,212,170,0.35)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arr)"/>
  <line x1="360" y1="280" x2="360" y2="350" stroke="rgba(168,85,247,0.45)" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arr)"/>
  ${erdBox(60,60,160,120,'zones','#f5a623',[['PK','zone_id'],['','zone_name'],['','area_name'],['','lat/lng']])}
  ${erdBox(420,60,160,130,'volunteers','#3b82f6',[['PK','vol_id'],['','name'],['','skill'],['FK','zone_id'],['','status']])}
  ${erdBox(250,200,220,145,'distribution_log','#00d4aa',[['PK','log_id'],['','log_code / time'],['FK','item_id'],['FK','zone_id'],['FK','vol_id'],['','delivery_status']])}
  ${erdBox(60,360,165,110,'inventory','#22c55e',[['PK','item_id'],['','item_name'],['','stock_level'],['','capacity']])}
  ${erdBox(480,360,170,110,'restock_requests','#a855f7',[['PK','req_id'],['FK','item_id'],['','priority'],['','status']])}
  <text x="205" y="168" font-size="9" fill="rgba(0,212,170,0.7)">1</text>
  <text x="255" y="195" font-size="9" fill="rgba(0,212,170,0.7)">N</text>
  <text x="490" y="168" font-size="9" fill="rgba(0,212,170,0.7)">1</text>
  <text x="440" y="195" font-size="9" fill="rgba(0,212,170,0.7)">N</text>
</svg>`;
}

function erdBox(x, y, w, h, title, color, rows) {
  const hdr = 22;
  let out = `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#181c23" stroke="${color}" stroke-width="1.5" stroke-opacity="0.7"/>
    <rect x="${x}" y="${y}" width="${w}" height="${hdr}" rx="6" fill="${color}" fill-opacity="0.18"/>
    <rect x="${x+0.5}" y="${y+hdr-4}" width="${w-1}" height="4" fill="${color}" fill-opacity="0.18"/>
    <text x="${x+w/2}" y="${y+15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${color}">${title}</text>`;
  rows.forEach((r, i) => {
    const ry = y + hdr + 8 + i * 16;
    const [badge, name] = r;
    if (badge === 'PK') out += `<rect x="${x+6}" y="${ry-9}" width="14" height="11" rx="2" fill="rgba(245,166,35,0.15)" stroke="rgba(245,166,35,0.4)" stroke-width="0.8"/><text x="${x+13}" y="${ry}" font-size="7" fill="#f5a623" text-anchor="middle">PK</text>`;
    else if (badge === 'FK') out += `<rect x="${x+6}" y="${ry-9}" width="14" height="11" rx="2" fill="rgba(59,130,246,0.15)" stroke="rgba(59,130,246,0.4)" stroke-width="0.8"/><text x="${x+13}" y="${ry}" font-size="7" fill="#3b82f6" text-anchor="middle">FK</text>`;
    out += `<text x="${x+26}" y="${ry}" font-size="9.5" fill="#9ca3af">${name}</text>`;
  });
  return out + '</g>';
}

/* ══════════════════════════════════════
   DB OBJECTS LIST  (unchanged)
══════════════════════════════════════ */
const dbObjects = {
  sp: [
    { name:'sp_log_distribution',       desc:'POST /api/distribution — inserts log, decrements inventory, checks thresholds' },
    { name:'sp_flag_late_delivery',      desc:'PATCH /api/distribution/:id — marks deliveries as Delayed' },
    { name:'sp_restock_auto',            desc:'POST /api/restock — auto-generates restock requests from trigger data' },
    { name:'sp_volunteer_status_update', desc:'PATCH /api/volunteers/:id — batch-updates volunteer statuses' },
  ],
  triggers: [
    { name:'trg_update_inventory', desc:'AFTER INSERT on distribution_log → decrements stock_level' },
    { name:'trg_low_stock_alert',  desc:'AFTER UPDATE on inventory → fires when stock < 20% capacity' },
    { name:'trg_flag_delayed',     desc:'AFTER INSERT on distribution_log → marks Zone C as Delayed' },
  ],
  views: [
    { name:'v_active_volunteers',  desc:'Volunteers with status != Offline joined with zones' },
    { name:'v_offline_volunteers', desc:'Volunteers with status = Offline' },
    { name:'v_critical_inventory', desc:'Items where stock_level / capacity < 20%' },
    { name:'v_delivery_summary',   desc:'COUNT of deliveries by status per zone (GROUP BY)' },
  ],
  indexes: [
    { name:'idx_vol_zone',     desc:'ON volunteers(zone_id)' },
    { name:'idx_vol_status',   desc:'ON volunteers(status)' },
    { name:'idx_log_zone',     desc:'ON distribution_log(zone_id)' },
    { name:'idx_log_status',   desc:'ON distribution_log(delivery_status)' },
    { name:'idx_inv_depot',    desc:'ON inventory(depot)' },
    { name:'idx_rst_priority', desc:'ON restock_requests(priority)' },
  ],
};

function renderObjects() {
  const ol = document.getElementById('objects-list');
  const vl = document.getElementById('views-list');
  ol.innerHTML = `
    <div style="font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:4px 10px;margin-bottom:2px">Stored Procedures → REST Routes</div>
    ${dbObjects.sp.map(o => dbObj(o.name,'sp',o.desc)).join('')}
    <div style="font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:4px 10px;margin-top:12px;margin-bottom:2px">Triggers</div>
    ${dbObjects.triggers.map(o => dbObj(o.name,'trg',o.desc)).join('')}`;
  vl.innerHTML = `
    <div style="font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:4px 10px;margin-bottom:2px">Views</div>
    ${dbObjects.views.map(o => dbObj(o.name,'vw',o.desc)).join('')}
    <div style="font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:4px 10px;margin-top:12px;margin-bottom:2px">Indexes</div>
    ${dbObjects.indexes.map(o => dbObj(o.name,'idx',o.desc)).join('')}`;
}

function dbObj(name, type, desc) {
  return `<div class="db-object" title="${desc}">
    <span class="db-object-name">${name}</span>
    <span class="db-object-type ${type}">${type.toUpperCase()}</span>
  </div><div style="font-size:10px;color:var(--muted);padding:0 10px 6px 10px;line-height:1.4">${desc}</div>`;
}

function renderDDL() {
  document.getElementById('ddl-display').textContent = `-- relief_ops_db — SQLite 3 (better-sqlite3)
-- All DDL is defined in backend/db.js and executed on server start.
-- Run: GET /api/schema/ddl to fetch the live DDL from the server.

CREATE TABLE zones ( zone_id INTEGER PRIMARY KEY AUTOINCREMENT, zone_name TEXT, area_name TEXT, lat REAL, lng REAL );
CREATE TABLE volunteers ( vol_id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, initials TEXT, skill TEXT CHECK(skill IN ('Medical','Logistics','S&R','Comms')), zone_id INTEGER REFERENCES zones(zone_id), phone TEXT, status TEXT DEFAULT 'Active', color_hex TEXT, last_seen TEXT );
CREATE TABLE inventory ( item_id INTEGER PRIMARY KEY AUTOINCREMENT, item_code TEXT UNIQUE, item_name TEXT, category TEXT, stock_level INTEGER, capacity INTEGER, depot TEXT, last_updated TEXT );
CREATE TABLE distribution_log ( log_id INTEGER PRIMARY KEY AUTOINCREMENT, log_code TEXT UNIQUE, log_time TEXT, item_id INTEGER REFERENCES inventory(item_id), item_name TEXT, quantity TEXT, zone_id INTEGER REFERENCES zones(zone_id), zone_name TEXT, vol_id INTEGER REFERENCES volunteers(vol_id), vol_name TEXT, vehicle TEXT, delivery_status TEXT DEFAULT 'In Transit', coords TEXT, is_fresh INTEGER DEFAULT 1 );
CREATE TABLE restock_requests ( req_id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, item_name TEXT, qty_requested INTEGER, depot TEXT, priority TEXT DEFAULT 'NORMAL', status TEXT DEFAULT 'Pending', requested_at TEXT );

CREATE TRIGGER trg_update_inventory AFTER INSERT ON distribution_log BEGIN UPDATE inventory SET stock_level = MAX(0, stock_level - 10) WHERE item_name = NEW.item_name; END;
CREATE TRIGGER trg_low_stock_alert AFTER UPDATE OF stock_level ON inventory WHEN NEW.stock_level * 1.0 / NEW.capacity < 0.2 BEGIN INSERT INTO restock_requests (item_name, qty_requested, depot, priority, status) VALUES (NEW.item_name, NEW.capacity - NEW.stock_level, NEW.depot, 'CRITICAL', 'Auto-Triggered'); END;
CREATE TRIGGER trg_flag_delayed AFTER INSERT ON distribution_log BEGIN UPDATE distribution_log SET delivery_status = 'Delayed' WHERE log_id = NEW.log_id AND NEW.zone_name = 'Zone C'; END;

CREATE VIEW v_active_volunteers AS SELECT v.vol_id, v.name, v.skill, z.zone_name, v.phone, v.status, v.last_seen FROM volunteers v JOIN zones z ON v.zone_id = z.zone_id WHERE v.status != 'Offline';
CREATE VIEW v_critical_inventory AS SELECT item_id, item_code, item_name, stock_level, capacity, ROUND(stock_level * 100.0 / capacity, 1) AS pct_remaining, depot FROM inventory WHERE stock_level * 1.0 / capacity < 0.2 ORDER BY pct_remaining ASC;
CREATE VIEW v_delivery_summary AS SELECT zone_name, COUNT(*) AS total_deliveries, SUM(CASE WHEN delivery_status='Delivered' THEN 1 ELSE 0 END) AS delivered FROM distribution_log GROUP BY zone_name;`;
}

/* ══════════════════════════════════════
   MODALS
══════════════════════════════════════ */
function openModal(type)  { document.getElementById('modal-' + type).classList.add('open'); }
function closeModal(type) { document.getElementById('modal-' + type).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(o =>
  o.addEventListener('click', e => { if (e.target === o) o.classList.remove('open'); }));

/* ══════════════════════════════════════
   SUBMIT HANDLERS  (now POST to API)
══════════════════════════════════════ */
async function submitDistribution() {
  const zone_name = document.getElementById('dist-zone').value.split(' — ')[0];
  const item_name = document.getElementById('dist-item').value;
  const quantity  = document.getElementById('dist-qty').value;
  const vol_name  = document.getElementById('dist-vol').value;
  const vehicle   = document.getElementById('dist-veh').value;
  const coords    = document.getElementById('dist-gps').value || '13.090°N 80.270°E';

  if (!quantity) { showToast('Please enter a quantity', 'error'); return; }

  try {
    const { message } = await apiPost('/distribution', { zone_name, item_name, quantity, vol_name, vehicle, coords });
    await loadLogs();
    document.getElementById('kpi-deliveries').textContent =
      parseInt(document.getElementById('kpi-deliveries').textContent) + 1;
    closeModal('distribution');
    document.getElementById('dist-qty').value = '';
    document.getElementById('dist-gps').value = '';
    showToast(message, 'success');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function submitVolunteer() {
  const name    = document.getElementById('vol-name').value.trim();
  const skill   = document.getElementById('vol-skill-sel').value;
  const zoneRaw = document.getElementById('vol-zone').value.split(' — ')[0];
  const phone   = document.getElementById('vol-phone').value.trim() || 'N/A';

  if (!name) { showToast('Please enter a name', 'error'); return; }

  const zoneIdMap = { 'Zone A': 1, 'Zone B': 2, 'Zone C': 3, 'Zone D': 4 };

  try {
    await apiPost('/volunteers', { name, skill, zone_id: zoneIdMap[zoneRaw] || 1, phone });
    await loadVolunteers();
    closeModal('volunteer');
    document.getElementById('vol-name').value  = '';
    document.getElementById('vol-phone').value = '';
    showToast(`INSERT INTO volunteers — ${name} (${zoneRaw})`, 'success');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function submitRestock() {
  const item_name     = document.getElementById('rst-item').value;
  const qty_requested = document.getElementById('rst-qty').value;
  const depot         = document.getElementById('rst-depot').value;
  const priority      = document.getElementById('rst-priority').value;

  if (!qty_requested) { showToast('Please enter a quantity', 'error'); return; }

  try {
    await apiPost('/restock', { item_name, qty_requested, depot, priority });
    closeModal('restock');
    document.getElementById('rst-qty').value = '';
    showToast(`INSERT INTO restock_requests — ${qty_requested}× ${item_name} [${priority}]`, 'success');

    const feed = document.getElementById('alert-feed');
    const el = document.createElement('div');
    el.className = 'alert-item alert-info';
    el.innerHTML = `<div class="alert-icon"><i class="fa-solid fa-boxes-packing"></i></div>
      <div class="alert-body"><strong>Restock Request — ${item_name}</strong>
      <p>${qty_requested} units → ${depot} · Priority: ${priority} · POST /api/restock</p>
      <span class="alert-time">Just now</span></div>`;
    feed.prepend(el);
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

/* ══════════════════════════════════════
   MARK READ / EXPORT
══════════════════════════════════════ */
function markAlertsRead() {
  document.querySelectorAll('.alert-item').forEach(el => el.style.opacity = '0.4');
  showToast('All alerts marked as read', 'success');
}

function exportCSV() {
  const headers = ['Log ID','Time','Item','Qty','Zone','Volunteer','Vehicle','Status','Coords'];
  const rows    = logsData.map(l => [l.id,l.time,l.item,l.qty,l.zone,l.vol,l.truck,l.statusLabel,l.coords]);
  const csv     = [headers,...rows].map(r=>r.map(c=>`"${c}"`).join(',')).join('\n');
  const blob    = new Blob([csv], { type: 'text/csv' });
  const a       = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'relief_logs_' + new Date().toISOString().slice(0,10) + '.csv';
  a.click();
  showToast('CSV exported from distribution_log', 'success');
}

/* ══════════════════════════════════════
   TOAST
══════════════════════════════════════ */
function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast     = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark';
  toast.innerHTML = `<i class="fa-solid ${icon}"></i> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

/* ══════════════════════════════════════
   CLOCK + SYNC TIMER
══════════════════════════════════════ */
function updateClock() { document.getElementById('clock').textContent = new Date().toLocaleTimeString(); }
setInterval(updateClock, 1000);
updateClock();

let syncSecs = 0;
setInterval(() => {
  syncSecs++;
  const el = document.getElementById('last-sync');
  if (!el) return;
  el.textContent = syncSecs < 60 ? syncSecs + 's ago' : Math.floor(syncSecs/60) + 'm ago';
  if (syncSecs > 30) { syncSecs = 0; el.textContent = 'just now'; }
}, 1000);

/* ══════════════════════════════════════
   BOOT
══════════════════════════════════════ */
initSQLPresets();
initApp();