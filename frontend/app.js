// ===== CONSTANTS =====
const API_BASE = 'http://localhost:3000/api';

const CATS = {
  infrastructure: { icon:'🚧', label:'Infrastructure', color:'#3b82f6' },
  utilities: { icon:'⚡', label:'Utilities', color:'#f59e0b' },
  sanitation: { icon:'🗑️', label:'Sanitation', color:'#22c55e' },
  parks: { icon:'🌳', label:'Parks & Green', color:'#10b981' },
  vandalism: { icon:'🎨', label:'Vandalism', color:'#ef4444' },
  safety: { icon:'🚨', label:'Safety', color:'#f97316' },
  other: { icon:'📌', label:'Other', color:'#8b5cf6' },
};

const STATUS_META = {
  open: { label:'Open', icon:'○' },
  in_progress: { label:'In Progress', icon:'◉' },
  under_review: { label:'Under Review', icon:'◎' },
  resolved: { label:'Resolved', icon:'✓' },
  closed: { label:'Closed', icon:'×' },
};

let currentUser = null;
let currentView = null;
let prevView = null;
let complaints = []; // Will be loaded from API

// ===== UTILS =====
function uid() { return Math.random().toString(36).substr(2,8).toUpperCase(); }
function timeAgo(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor(diff / 60000);
  if(h>0)return h===1?'1 hr ago':h+' hrs ago';
  if(m>0)return m===1?'1 min ago':m+' min ago';
  return 'Just now';
}
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
}

// ===== API FUNCTIONS =====
async function apiLogin(email, password) {
  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  return res.json();
}

async function apiGetComplaints() {
  const res = await fetch(`${API_BASE}/complaints`);
  return res.json();
}

async function apiSubmitComplaint(data) {
  const res = await fetch(`${API_BASE}/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function apiUpdateStatus(id, status, note) {
  const res = await fetch(`${API_BASE}/complaints/${id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note })
  });
  return res.json();
}

async function apiDeleteComplaint(id) {
  const res = await fetch(`${API_BASE}/complaints/${id}`, { method: 'DELETE' });
  return res.json();
}

// ===== AUTH =====
function switchAuthTab(tab) {
  document.getElementById('tab-login').classList.toggle('active', tab==='login');
  document.getElementById('tab-register').classList.toggle('active', tab==='register');
  document.getElementById('login-form').style.display = tab==='login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab==='register' ? 'block' : 'none';
}

function fillDemo(email, pass) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = pass;
  switchAuthTab('login');
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-password').value;
  const result = await apiLogin(email, pass);
  if (result.success) {
    loginUser(result.user);
  } else {
    document.getElementById('login-error').textContent = 'Invalid email or password';
  }
}

function doRegister() {
  // Simplified, assume registration not implemented in backend
  showToast('Registration not implemented', 'error');
}

function loginUser(user) {
  currentUser = user;
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').classList.add('visible');
  document.getElementById('user-avatar').textContent = user.avatar;
  document.getElementById('user-name-display').textContent = user.name;
  const badge = document.getElementById('user-role-badge');
  badge.textContent = user.role.toUpperCase();
  badge.style.background = user.role==='admin' ? 'rgba(79,139,255,0.2)' : 'rgba(34,212,122,0.2)';
  badge.style.color = user.role==='admin' ? 'var(--accent)' : 'var(--green)';
  buildNav();
  loadComplaints();
  if (user.role==='admin') showView('admin-dashboard');
  else showView('dashboard');
}

function doLogout() {
  currentUser = null;
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('app-screen').classList.remove('visible');
  document.getElementById('login-email').value='';
  document.getElementById('login-password').value='';
}

async function loadComplaints() {
  complaints = await apiGetComplaints();
}

// ===== NAV =====
function buildNav() {
  const nav = document.getElementById('main-nav');
  if (currentUser.role === 'admin') {
    nav.innerHTML = `
      <button class="nav-btn" id="nav-admin-dashboard" onclick="showView('admin-dashboard')"><span class="nav-icon">📊</span>Dashboard</button>
      <button class="nav-btn" id="nav-all-complaints" onclick="showView('all-complaints')"><span class="nav-icon">📋</span>All Complaints</button>`;
  } else {
    nav.innerHTML = `
      <button class="nav-btn" id="nav-dashboard" onclick="showView('dashboard')"><span class="nav-icon">🏠</span>Home</button>
      <button class="nav-btn" id="nav-my-complaints" onclick="showView('my-complaints')"><span class="nav-icon">📋</span>My Complaints</button>
      <button class="nav-btn" id="nav-submit" onclick="openSubmitModal()"><span class="nav-icon">➕</span>Submit Issue</button>`;
  }
}

// ===== VIEWS =====
function showView(name, param=null) {
  prevView = currentView;
  currentView = name;
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  const v = document.getElementById('view-'+name);
  if (!v) return;
  v.classList.add('active');
  const navBtn = document.getElementById('nav-'+name);
  if (navBtn) navBtn.classList.add('active');

  if (name==='dashboard') renderCitizenDashboard();
  else if (name==='my-complaints') renderMyComplaints();
  else if (name==='admin-dashboard') renderAdminDashboard();
  else if (name==='all-complaints') renderAllComplaints();
  else if (name==='detail') renderDetailView(param);
}

// ===== CITIZEN DASHBOARD =====
function renderCitizenDashboard() {
  const myComplaints = complaints.filter(c=>c.citizenId===currentUser.id);
  const open = myComplaints.filter(c=>c.status==='open').length;
  const inProg = myComplaints.filter(c=>['in_progress','under_review'].includes(c.status)).length;
  const resolved = myComplaints.filter(c=>c.status==='resolved').length;

  document.getElementById('view-dashboard').innerHTML = `
    <div class="page-header">
      <div class="page-title">Welcome, ${currentUser.name.split(' ')[0]} 👋</div>
      <div class="page-sub">Track your reported issues and stay informed about city progress.</div>
    </div>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--accent),transparent)"></div>
        <div class="stat-label">My Complaints</div><div class="stat-value" style="color:var(--accent)">${myComplaints.length}</div><div class="stat-sub">Total submitted</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--yellow),transparent)"></div>
        <div class="stat-label">Open</div><div class="stat-value" style="color:var(--yellow)">${open}</div><div class="stat-sub">Awaiting action</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--teal),transparent)"></div>
        <div class="stat-label">In Progress</div><div class="stat-value" style="color:var(--teal)">${inProg}</div><div class="stat-sub">Being handled</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--green),transparent)"></div>
        <div class="stat-label">Resolved</div><div class="stat-value" style="color:var(--green)">${resolved}</div><div class="stat-sub">Completed</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-title">📋 Recent Complaints</div>
        <div class="complaints-list">
          ${myComplaints.length===0
            ? '<div class="empty-state"><div class="empty-state-emoji">📭</div><h3>No complaints yet</h3><p>Submit your first issue to get started</p></div>'
            : myComplaints.slice(0,4).map(c=>renderComplaintCard(c,true)).join('')}
        </div>
        ${myComplaints.length>0?`<button class="btn btn-ghost btn-sm" style="margin-top:10px;width:100%" onclick="showView('my-complaints')">View All</button>`:''}
      </div>
      <div class="card">
        <div class="card-title">🚀 Quick Actions</div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="btn btn-primary" onclick="openSubmitModal()">➕ Report New Issue</button>
          <div style="margin-top:6px;padding:12px;background:var(--surface2);border-radius:9px;border:1px solid var(--border)">
            <div style="font-size:0.78rem;color:var(--text2);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px">City Status</div>
            <div style="font-size:0.82rem;color:var(--text2);line-height:1.8">
              Total open city issues: <strong style="color:var(--text)">${complaints.filter(c=>c.status==='open').length}</strong><br>
              Resolved this week: <strong style="color:var(--green)">${complaints.filter(c=>c.status==='resolved').length}</strong><br>
              Avg resolution: <strong style="color:var(--text)">4.2 days</strong>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

// ===== MY COMPLAINTS =====
function renderMyComplaints(filter={}) {
  const myComplaints = complaints.filter(c=>c.citizenId===currentUser.id);
  const filtered = applyFilters(myComplaints, filter);
  document.getElementById('view-my-complaints').innerHTML = `
    <div class="page-header" style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
      <div><div class="page-title">My Complaints</div><div class="page-sub">${filtered.length} complaint${filtered.length!==1?'s':''} submitted</div></div>
      <button class="btn btn-primary" style="width:auto;margin-top:4px" onclick="openSubmitModal()">➕ New Complaint</button>
    </div>
    <div class="toolbar">
      <div class="search-wrap"><span class="search-icon">🔍</span><input type="text" placeholder="Search complaints..." oninput="filterMyComplaints(this.value)"></div>
      <select onchange="filterMyComplaintsByStatus(this.value)">
        <option value="all">All Statuses</option>
        <option value="open">Open</option>
        <option value="in_progress">In Progress</option>
        <option value="under_review">Under Review</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>
    </div>
    <div class="complaints-list" id="my-complaints-list">
      ${filtered.length===0
        ? '<div class="empty-state"><div class="empty-state-emoji">📭</div><h3>No complaints found</h3><p>Submit your first issue</p></div>'
        : filtered.map(c=>renderComplaintCard(c,true)).join('')}
    </div>`;
}

window._mcSearch = ''; window._mcStatus = 'all';
function filterMyComplaints(q) { window._mcSearch=q; refreshMyComplaints(); }
function filterMyComplaintsByStatus(s) { window._mcStatus=s; refreshMyComplaints(); }
function refreshMyComplaints() {
  let data = complaints.filter(c=>c.citizenId===currentUser.id);
  if (window._mcStatus!=='all') data=data.filter(c=>c.status===window._mcStatus);
  if (window._mcSearch) { const q=window._mcSearch.toLowerCase(); data=data.filter(c=>c.title.toLowerCase().includes(q)||c.id.toLowerCase().includes(q)); }
  const el = document.getElementById('my-complaints-list');
  if (el) el.innerHTML = data.length ? data.map(c=>renderComplaintCard(c,true)).join('') : '<div class="empty-state"><div class="empty-state-emoji">🔍</div><h3>No results</h3></div>';
}

// ===== ADMIN DASHBOARD =====
function renderAdminDashboard() {
  const total = complaints.length;
  const open = complaints.filter(c=>c.status==='open').length;
  const inProg = complaints.filter(c=>['in_progress','under_review'].includes(c.status)).length;
  const resolved = complaints.filter(c=>c.status==='resolved').length;
  const critical = complaints.filter(c=>c.priority==='critical'&&c.status!=='resolved').length;

  const byCat = {}; complaints.forEach(c=>{ byCat[c.category]=(byCat[c.category]||0)+1; });
  const catMax = Math.max(...Object.values(byCat),1);
  const catColors = { infrastructure:'var(--accent)',utilities:'var(--yellow)',sanitation:'var(--green)',parks:'#10b981',vandalism:'var(--red)',safety:'var(--orange)',other:'#8b5cf6' };

  const recent = [...complaints].sort((a,b)=>new Date(b.reportedAt)-new Date(a.reportedAt)).slice(0,4);

  document.getElementById('view-admin-dashboard').innerHTML = `
    <div class="page-header" style="display:flex;align-items:flex-start;justify-content:space-between">
      <div><div class="page-title">Admin Dashboard</div><div class="page-sub">City-wide complaint management overview</div></div>
      ${critical>0?`<div style="display:flex;align-items:center;gap:8px;background:rgba(240,74,90,0.1);border:1px solid rgba(240,74,90,0.2);border-radius:9px;padding:8px 14px"><span style="color:var(--red);font-weight:700;font-size:0.85rem">⚠ ${critical} Critical Issue${critical!==1?'s':''} Pending</span></div>`:''}
    </div>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--accent),transparent)"></div>
        <div class="stat-label">Total Complaints</div><div class="stat-value" style="color:var(--accent)">${total}</div><div class="stat-sub">All time</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--yellow),transparent)"></div>
        <div class="stat-label">Open</div><div class="stat-value" style="color:var(--yellow)">${open}</div><div class="stat-sub">Needs action</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--teal),transparent)"></div>
        <div class="stat-label">In Progress</div><div class="stat-value" style="color:var(--teal)">${inProg}</div><div class="stat-sub">Being handled</div></div>
      <div class="stat-card"><div class="stat-card-accent" style="background:linear-gradient(90deg,var(--green),transparent)"></div>
        <div class="stat-label">Resolved</div><div class="stat-value" style="color:var(--green)">${resolved}</div><div class="stat-sub">Completed</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-title">📊 By Category</div>
        <div class="bar-chart">${Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([cat,cnt])=>`
          <div class="bar-item">
            <div class="bar-label">${CATS[cat]?.icon} ${CATS[cat]?.label||cat}</div>
            <div class="bar-track"><div class="bar-fill" style="width:${(cnt/catMax)*100}%;background:${catColors[cat]||'#8b5cf6'}"></div></div>
            <div class="bar-count">${cnt}</div>
          </div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-title">⚡ Recent Activity</div>
        <div class="complaints-list">${recent.map(c=>renderComplaintCard(c,false,true)).join('')}</div>
        <button class="btn btn-ghost btn-sm" style="margin-top:10px;width:100%" onclick="showView('all-complaints')">View All →</button>
      </div>
    </div>`;
}

// ===== ALL COMPLAINTS (ADMIN) =====
let _af = { search:'', status:'all', category:'all', priority:'all', sort:'newest' };
function renderAllComplaints() {
  const filtered = applyFilters(complaints, _af);
  document.getElementById('view-all-complaints').innerHTML = `
    <div class="page-header">
      <div class="page-title">All Complaints</div>
      <div class="page-sub">${filtered.length} complaint${filtered.length!==1?'s':''} ${_af.status!=='all'?'— '+_af.status:''}</div>
    </div>
    <div class="toolbar">
      <div class="search-wrap"><span class="search-icon">🔍</span><input type="text" placeholder="Search by title, ID, location..." value="${_af.search}" oninput="adminFilter('search',this.value)"></div>
      <select onchange="adminFilter('status',this.value)">
        <option value="all" ${_af.status==='all'?'selected':''}>All Statuses</option>
        <option value="open" ${_af.status==='open'?'selected':''}>Open</option>
        <option value="in_progress" ${_af.status==='in_progress'?'selected':''}>In Progress</option>
        <option value="under_review" ${_af.status==='under_review'?'selected':''}>Under Review</option>
        <option value="resolved" ${_af.status==='resolved'?'selected':''}>Resolved</option>
        <option value="closed" ${_af.status==='closed'?'selected':''}>Closed</option>
      </select>
      <select onchange="adminFilter('category',this.value)">
        <option value="all">All Categories</option>
        ${Object.entries(CATS).map(([k,v])=>`<option value="${k}" ${_af.category===k?'selected':''}>${v.icon} ${v.label}</option>`).join('')}
      </select>
      <select onchange="adminFilter('priority',this.value)">
        <option value="all">All Priorities</option>
        <option value="critical" ${_af.priority==='critical'?'selected':''}>🔴 Critical</option>
        <option value="high" ${_af.priority==='high'?'selected':''}>🟠 High</option>
        <option value="medium" ${_af.priority==='medium'?'selected':''}>🟡 Medium</option>
        <option value="low" ${_af.priority==='low'?'selected':''}>🟢 Low</option>
      </select>
      <select onchange="adminFilter('sort',this.value)">
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
        <option value="priority">By Priority</option>
      </select>
    </div>
    <div class="complaints-list" id="admin-complaints-list">
      ${filtered.length===0
        ? '<div class="empty-state"><div class="empty-state-emoji">🔍</div><h3>No complaints found</h3><p>Try adjusting your filters</p></div>'
        : filtered.map(c=>renderComplaintCard(c,false,true)).join('')}
    </div>`;
}
let _filterTimer;
function adminFilter(key, val) {
  _af[key] = val;
  clearTimeout(_filterTimer);
  _filterTimer = setTimeout(renderAllComplaints, 200);
}

// ===== DETAIL VIEW =====
function showDetail(id, backView=null) {
  currentDetailId = id;
  showView('detail', id);
}
let currentDetailId = null;
function renderDetailView(id) {
  if (!id) id = currentDetailId;
  if (!id) { showView(prevView||'dashboard'); return; }
  const c = complaints.find(x=>x.id===id);
  if (!c) return;
  const cat = CATS[c.category]||CATS.other;
  const isAdmin = currentUser.role==='admin';
  const isMine = c.citizenId===currentUser.id;
  const canSeeFullDetail = isAdmin || isMine;
  if (!canSeeFullDetail) { showToast("Access denied", "error"); showView('dashboard'); return; }

  const tlHtml = [...c.statusHistory].reverse().map((h,i,arr)=>`
    <div class="tl-item">
      <div class="tl-spine">
        <div class="tl-dot ${h.status}">${STATUS_META[h.status]?.icon||'●'}</div>
        ${i<arr.length-1?'<div class="tl-line"></div>':''}
      </div>
      <div class="tl-content">
        <div class="tl-status-label"><span class="badge badge-${h.status}">${STATUS_META[h.status]?.label||h.status}</span></div>
        <div class="tl-note">${h.note}</div>
        <div class="tl-author">by ${h.author}</div>
        <div class="tl-time">${formatDate(h.timestamp)}</div>
      </div>
    </div>`).join('');

  const adminPanel = isAdmin ? `
    <div class="card">
      <div class="card-title">⚙️ Admin Actions</div>
      <div class="status-form">
        <select id="new-status">
          ${['open','in_progress','under_review','resolved','closed'].map(s=>`<option value="${s}" ${c.status===s?'selected':''}>${STATUS_META[s]?.label||s}</option>`).join('')}
        </select>
        <textarea placeholder="Add a status note for the citizen..." id="status-note">${c.adminNote||''}</textarea>
        <button class="btn btn-primary" style="width:auto" onclick="adminUpdateStatus('${c.id}')">Update Status</button>
      </div>
    </div>
    <div class="card" style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-danger btn-sm" onclick="adminDelete('${c.id}')">🗑️ Delete Complaint</button>
      <button class="btn btn-warning btn-sm" onclick="adminMarkResolved('${c.id}')">✓ Mark Resolved</button>
    </div>` : '';

  document.getElementById('view-detail').innerHTML = `
    <button class="back-btn" onclick="showView('${isAdmin?'all-complaints':'my-complaints'}')">← Back to ${isAdmin?'All Complaints':'My Complaints'}</button>
    <div class="detail-grid">
      <div>
        <div class="detail-header-card">
          <div style="display:flex;gap:1rem;align-items:flex-start;margin-bottom:1rem">
            <div class="detail-cat-icon">${cat.icon}</div>
            <div style="flex:1">
              <div class="detail-title">${c.title}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <span class="badge badge-${c.status}">${STATUS_META[c.status]?.label||c.status}</span>
                <span class="badge badge-${c.priority}">${c.priority.charAt(0).toUpperCase()+c.priority.slice(1)}</span>
                <span class="badge" style="background:rgba(139,149,168,0.1);color:var(--text2);border-color:var(--border)">${cat.label}</span>
              </div>
            </div>
          </div>
          <div class="detail-desc">${c.description}</div>
          <div class="info-grid">
            <div class="info-item"><div class="info-label">Tracking ID</div><div class="info-value" style="font-family:monospace;color:var(--accent)">${c.id}</div></div>
            <div class="info-item"><div class="info-label">Location</div><div class="info-value">📍 ${c.location.address}</div></div>
            <div class="info-item"><div class="info-label">District</div><div class="info-value">${c.location.district}</div></div>
            <div class="info-item"><div class="info-label">Reported By</div><div class="info-value">${c.citizenName}</div></div>
            <div class="info-item"><div class="info-label">Submitted</div><div class="info-value">${formatDate(c.reportedAt)}</div></div>
            <div class="info-item"><div class="info-label">Last Updated</div><div class="info-value">${timeAgo(c.updatedAt)}</div></div>
          </div>
          ${c.adminNote?`<div style="margin-top:1rem;padding:10px 12px;background:rgba(79,139,255,0.07);border:1px solid rgba(79,139,255,0.15);border-radius:8px;font-size:0.85rem"><strong style="color:var(--accent)">📢 Admin Note:</strong> <span style="color:var(--text2)">${c.adminNote}</span></div>`:''}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:1rem">
        <div class="card">
          <div class="card-title">📅 Status Timeline</div>
          <div class="timeline">${tlHtml}</div>
        </div>
        ${adminPanel}
      </div>
    </div>`;
}

// ===== ADMIN ACTIONS =====
async function adminUpdateStatus(id) {
  const newStatus = document.getElementById('new-status').value;
  const note = document.getElementById('status-note').value.trim() || `Status updated to ${newStatus}`;
  await apiUpdateStatus(id, newStatus, note);
  await loadComplaints();
  showToast('Status updated successfully', 'success');
  renderDetailView(id);
}

async function adminDelete(id) {
  await apiDeleteComplaint(id);
  await loadComplaints();
  showToast('Complaint deleted', 'info');
  showView('all-complaints');
}

async function adminMarkResolved(id) {
  await apiUpdateStatus(id, 'resolved', 'Marked as resolved by admin');
  await loadComplaints();
  showToast('Marked as resolved ✓', 'success');
  renderDetailView(id);
}

// ===== SUBMIT COMPLAINT =====
function openSubmitModal() {
  document.getElementById('submit-form-wrap').style.display='block';
  document.getElementById('submit-success').classList.remove('visible');
  ['f-title','f-desc','f-address'].forEach(i=>document.getElementById(i).value='');
  document.getElementById('modal-overlay-submit') || (document.getElementById('submit-modal').classList.add('open'));
  document.getElementById('submit-modal').classList.add('open');
}

async function submitComplaint() {
  const title = document.getElementById('f-title').value.trim();
  const desc = document.getElementById('f-desc').value.trim();
  const category = document.getElementById('f-category').value;
  const address = document.getElementById('f-address').value.trim();
  if (!title || !desc || !category || !address) { showToast('Please fill all required fields', 'error'); return; }
  const data = {
    title,
    description: desc,
    category,
    location: { address, district: document.getElementById('f-district').value },
    priority: document.getElementById('f-priority').value,
    user: currentUser
  };
  const newC = await apiSubmitComplaint(data);
  await loadComplaints();
  showToast('Complaint submitted!', 'success');
  closeModal('submit-modal');
  showView('my-complaints');
}

// ===== SHARED FUNCTIONS =====
function applyFilters(data, f) {
  let filtered = [...data];
  if (f.search) {
    const q = f.search.toLowerCase();
    filtered = filtered.filter(c => c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.location.address.toLowerCase().includes(q));
  }
  if (f.status !== 'all') filtered = filtered.filter(c => c.status === f.status);
  if (f.category !== 'all') filtered = filtered.filter(c => c.category === f.category);
  if (f.priority !== 'all') filtered = filtered.filter(c => c.priority === f.priority);
  if (f.sort === 'newest') filtered.sort((a,b) => new Date(b.reportedAt) - new Date(a.reportedAt));
  else if (f.sort === 'oldest') filtered.sort((a,b) => new Date(a.reportedAt) - new Date(b.reportedAt));
  else if (f.sort === 'priority') {
    const prio = { critical:4, high:3, medium:2, low:1 };
    filtered.sort((a,b) => prio[b.priority] - prio[a.priority]);
  }
  return filtered;
}

function renderComplaintCard(c, isCitizen=false, showCitizen=false) {
  const cat = CATS[c.category] || CATS.other;
  const isAdmin = currentUser.role === 'admin';
  const canClick = isAdmin || (isCitizen && c.citizenId === currentUser.id);
  return `
    <div class="complaint-card" data-priority="${c.priority}" onclick="${canClick ? `showDetail('${c.id}')` : ''}" style="${!canClick ? 'cursor:default' : ''}">
      <div class="complaint-cat-icon">${cat.icon}</div>
      <div class="complaint-body">
        <div class="complaint-top">
          <div class="complaint-title">${c.title}</div>
          <div class="complaint-desc">${c.description.length > 100 ? c.description.substring(0,100) + '...' : c.description}</div>
        </div>
        <div class="complaint-meta">
          <span class="complaint-id">${c.id}</span>
          <span class="complaint-date">${timeAgo(c.reportedAt)}</span>
          ${showCitizen ? `<span>${c.citizenName}</span>` : ''}
        </div>
      </div>
      <div class="complaint-right">
        <span class="badge badge-${c.status}">${STATUS_META[c.status]?.label}</span>
        <span class="badge badge-${c.priority}">${c.priority.charAt(0).toUpperCase()+c.priority.slice(1)}</span>
      </div>
    </div>`;
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function closeModalOutside(event, id) {
  if (event.target.id === id) closeModal(id);
}

function showToast(msg, type='info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}