// ═══════════════════════════════════════════════
// VIEW: FEEDBACK SUBMISSIONS & DETAIL REPORT (WITH FILTERS & CSV EXPORTS)
// ═══════════════════════════════════════════════

let currentFeedbackFilter = {
  search: '',
  type: 'all',
  minRating: 'all',
  sort: 'newest'
};

let feedbackControlsCache = null;
let submitFeedbackTab = 'forms'; // 'forms' | 'templates'

function switchSubmitFeedbackTab(tab) {
  submitFeedbackTab = tab;
  pageSubmit();
}

async function loadFeedbackControls() {
  if (isDemo) {
    const curY = new Date().getFullYear();
    const statusMap = {};
    ['manager', 'peer', 'hr', 'self', '360', 'exit'].forEach(t => {
      statusMap[t] = { can_submit: true, submitted: false, unlocked: false, locked: false, reason: `Open for ${curY}` };
    });
    feedbackControlsCache = { forms_enabled: true, active_year: curY, type_status: statusMap, overrides: [] };
    return feedbackControlsCache;
  }
  try {
    feedbackControlsCache = await API.getFeedbackControls();
    return feedbackControlsCache;
  } catch (err) {
    console.warn('Could not load feedback controls:', err);
    return null;
  }
}

async function pageSubmit() {
  const main = document.getElementById('pageContent');
  main.innerHTML = `<div class="loading"><div class="spinner"></div> Loading Annual Feedback Forms…</div>`;

  await loadMeta();
  const controls = await loadFeedbackControls();
  const myTeam = allTeams.find(t => t.id === currentProfile?.team_id);
  const activeYear = controls?.active_year || new Date().getFullYear();
  const formsEnabled = controls ? Boolean(controls.forms_enabled) : false;
  const typeStatus = controls?.type_status || {};

  const cards = [
    { type: 'manager', color: '#4f46e5', icon: '🏆', name: 'Manager Feedback', desc: "Review your manager's leadership, support & direction" },
    { type: 'peer', color: '#059669', icon: '🤝', name: 'Peer Review', desc: 'Give structured feedback to teammates and peers' },
    { type: 'hr', color: '#d97706', icon: '🏛️', name: 'HR & Culture', desc: 'Evaluate HR responsiveness, culture & workplace experience' },
    { type: 'self', color: '#e11d48', icon: '🪞', name: 'Self Assessment', desc: 'Reflect on your own KRAs, accomplishments & growth areas' },
    { type: '360', color: '#0284c7', icon: '🔄', name: 'Cross Functional Feedback', desc: 'Evaluate colleagues working across different teams & functions' },
    { type: 'exit', color: '#ca8a04', icon: '🚪', name: 'Exit Interview', desc: 'Feedback upon departure or offboarding' }
  ];

  const unlockedAnyCount = cards.filter(c => typeStatus[c.type]?.unlocked).length;

  const statusBannerHtml = formsEnabled
    ? `<div style="background:rgba(5,150,105,.08);border:1px solid rgba(5,150,105,.28);border-radius:14px;padding:14px 18px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="font-size:20px">🔓</div>
          <div>
            <div style="font-weight:700;font-size:13px;color:var(--a3)">Annual Feedback Window (${activeYear}) is Open</div>
            <div style="font-size:12px;color:var(--t2);margin-top:2px">Each feedback form can be filled <strong>once per year</strong> and locks automatically after submission. Ask HR or Super Admin to unlock if you need to correct a submission.</div>
          </div>
        </div>
        ${canSeeAll() ? `<button class="btn btn-ghost btn-sm" onclick="navigate('allFeedback')">⚙️ Manage Enable / Lock Controls →</button>` : ''}
      </div>`
    : `<div style="background:rgba(220,38,38,.08);border:1px solid rgba(220,38,38,.28);border-radius:14px;padding:14px 18px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="font-size:20px">🔒</div>
          <div>
            <div style="font-weight:700;font-size:13px;color:var(--a4)">Annual Feedback Forms (${activeYear}) are Currently Disabled</div>
            <div style="font-size:12px;color:var(--t2);margin-top:2px">
              ${unlockedAnyCount > 0
                ? `Global feedback is closed, but HR / Super Admin has unlocked <strong>${unlockedAnyCount} form${unlockedAnyCount===1?'':'s'}</strong> specifically for you below.`
                : 'Feedback submission is controlled by HR &amp; Super Admin. Once enabled, you can fill each form once per year.'}
            </div>
          </div>
        </div>
        ${canSeeAll() ? `<button class="btn btn-primary btn-sm" style="width:auto" onclick="navigate('allFeedback')">🔓 Enable / Manage Controls →</button>` : ''}
      </div>`;

  const isHrOrSuper = canSeeAll();
  if (!isHrOrSuper) submitFeedbackTab = 'forms';

  const tabNavHtml = isHrOrSuper ? `
    <div class="qr-tab-nav mb20">
      <button class="qr-tab-btn ${submitFeedbackTab==='forms'?'active':''}" onclick="switchSubmitFeedbackTab('forms')">
        📝 Annual Feedback Forms
      </button>
      <button class="qr-tab-btn ${submitFeedbackTab==='templates'?'active':''}" onclick="switchSubmitFeedbackTab('templates')">
        ⚙️ Edit Form Templates <span class="badge-pill" style="background:rgba(79,70,229,.14);color:var(--a1)">HR / Super Admin</span>
      </button>
    </div>
  ` : '';

  main.innerHTML = `<div class="page-header">
    <div>
      <div class="page-title">Annual Feedback Form (${activeYear})</div>
      <div class="page-sub">${submitFeedbackTab === 'templates' ? 'Edit questions &amp; rating metrics for all annual feedback forms' : `Yearly feedback forms (1 submission per year per form)${myTeam ? ` &bull; Your team: <strong>${escapeHtml(myTeam.name)}</strong>` : ''}`}</div>
    </div>
  </div><div class="content fade-up">
    ${tabNavHtml}
    ${submitFeedbackTab === 'templates' && isHrOrSuper ? `
      <div id="submitTemplateArea">${buildQuestionTemplatesEditorHtml()}</div>
    ` : `
      ${statusBannerHtml}
      <div class="type-grid">
        ${cards.map(c => {
          const st = typeStatus[c.type] || { can_submit: formsEnabled, submitted: false, unlocked: false, locked: !formsEnabled };
          let badgeHtml = `<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3);font-size:10px">✅ Open (${activeYear})</span>`;
          if (st.multi_receiver && st.can_submit) {
            badgeHtml = st.submitted_count > 0
              ? `<span class="badge" style="background:rgba(5,150,105,.14);color:var(--a3);font-size:10px">✅ Open (${st.submitted_count} submitted • Multi-Peer)</span>`
              : `<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3);font-size:10px">✅ Open (Multiple Peers Allowed)</span>`;
          } else if (st.unlocked && st.submitted) {
            badgeHtml = `<span class="badge" style="background:rgba(245,158,11,.15);color:var(--a2);font-size:10px">🔓 Unlocked to Refill (${activeYear})</span>`;
          } else if (st.unlocked && !st.submitted) {
            badgeHtml = `<span class="badge" style="background:rgba(5,150,105,.14);color:var(--a3);font-size:10px">🔓 Enabled for You (${activeYear})</span>`;
          } else if (st.submitted && !st.can_submit) {
            badgeHtml = `<span class="badge" style="background:rgba(220,38,38,.12);color:var(--a4);font-size:10px">🔒 Submitted &amp; Locked (${activeYear})</span>`;
          } else if (!st.can_submit) {
            badgeHtml = `<span class="badge" style="background:rgba(100,116,139,.14);color:var(--t3);font-size:10px">🔒 Locked by HR / Admin</span>`;
          }
          const lockedStyle = st.can_submit ? '' : 'opacity:.65;';
          return `
            <div class="type-card" style="--tc:${c.color};${lockedStyle}" onclick="selectFormType('${c.type}',this)">
              <div class="type-icon">${c.icon}</div>
              <div class="type-name">${c.name}</div>
              <div class="type-desc">${c.desc}</div>
              <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                ${badgeHtml}
                ${isHrOrSuper ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:3px 9px;font-size:10px" onclick="event.stopPropagation();openFeedbackTemplateEditor('${c.type}')">✏️ Edit Template</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div id="formArea"></div>
    `}
  </div>`;
}

async function pageAllFeedback() {
  if (!canManage()) {
    return accessDenied();
  }
  await loadMeta();
  const isHrOrSuper = canSeeAll();
  const isMgrOnly = currentProfile?.role === 'manager';

  const [rawData, controls, teamQrData] = await Promise.all([
    fetchFeedback(false),
    isHrOrSuper ? loadFeedbackControls() : Promise.resolve(null),
    (isMgrOnly && !isDemo && typeof API !== 'undefined' && API.getQuarterlyReviews)
      ? API.getQuarterlyReviews({}).catch(() => [])
      : Promise.resolve([])
  ]);

  const employeeQuarterlyReviews = isMgrOnly
    ? (Array.isArray(teamQrData) ? teamQrData.filter(r => r.employee_id !== currentProfile.id && r.status !== 'draft') : [])
    : [];

  const title = isSuper()
    ? 'Company Feedback Oversight'
    : isAdmin()
      ? 'Company Feedback Oversight (HR)'
      : 'Team Feedback Oversight';

  const subTitle = isSuper()
    ? '🔒 Executive Oversight: View all annual feedback including HR & Culture and Manager Feedback (feedback for Super Admin is routed exclusively to HR).'
    : isAdmin()
      ? '🔒 HR Oversight: View company annual feedback including Manager Feedback & Super Admin reviews (HR & Culture feedback is routed exclusively to Super Admin).'
      : '👥 Manager View: View your team’s Quarterly Reviews plus allowed Annual Feedback (Self Assessment, Cross Functional 360°, and Peer Review only — Manager Feedback & HR & Culture are restricted).';

  const activeYear = controls?.active_year || new Date().getFullYear();
  const formsEnabled = Boolean(controls?.forms_enabled);
  const overrides = Array.isArray(controls?.overrides) ? controls.overrides : [];
  const curY = new Date().getFullYear();
  const yearList = Array.from(new Set([curY + 1, curY, curY - 1, activeYear])).sort((a, b) => b - a);
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);

  const allowedTypeOptions = isSuper()
    ? [
        ['all', 'All Feedback Types'],
        ['manager', 'Manager Feedback'],
        ['peer', 'Peer Review'],
        ['hr', 'HR & Culture'],
        ['self', 'Self Assessment'],
        ['360', 'Cross Functional (360)'],
        ['exit', 'Exit Interview']
      ]
    : isAdmin()
      ? [
          ['all', 'All Feedback Types'],
          ['manager', 'Manager Feedback'],
          ['peer', 'Peer Review'],
          ['self', 'Self Assessment'],
          ['360', 'Cross Functional (360)'],
          ['exit', 'Exit Interview']
        ]
      : [
          ['all', 'All Allowed Types'],
          ['self', 'Self Assessment'],
          ['360', 'Cross Functional (360)'],
          ['peer', 'Peer Review']
        ];

  if (!allowedTypeOptions.some(([val]) => val === currentFeedbackFilter.type)) {
    currentFeedbackFilter.type = 'all';
  }

  document.getElementById('pageContent').innerHTML = `
  <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
    <div>
      <div class="page-title">${title}</div>
      <div class="page-sub">${subTitle}</div>
    </div>
    ${isHrOrSuper ? `<button class="btn btn-primary" style="width:auto" onclick="openExportCSVModal()">📊 Export Reports (CSV)</button>` : ''}
  </div>
  <div class="content fade-up">
    ${isHrOrSuper ? `
    <!-- HR & SUPER ADMIN ANNUAL FEEDBACK ACCESS & LOCK CONTROL PANEL -->
    <div class="card mb16" style="border:1px solid var(--border);border-radius:16px">
      <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <div class="card-title">🔐 Annual Feedback Form Controls (1x / Year Lock Manager)</div>
          <div class="card-sub">Enable or disable feedback forms for everyone, or unlock a specific person to fix/resubmit</div>
        </div>
        <span class="badge" style="font-size:11px;padding:5px 12px;background:${formsEnabled ? 'rgba(5,150,105,.14)' : 'rgba(220,38,38,.12)'};color:${formsEnabled ? 'var(--a3)' : 'var(--a4)'};font-weight:700">
          ${formsEnabled ? `🔓 ENABLED FOR ALL (${activeYear})` : `🔒 DISABLED FOR ALL (${activeYear})`}
        </span>
      </div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">
          <!-- GLOBAL ENABLE / DISABLE FOR ALL -->
          <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px">
            <div style="font-size:12px;font-weight:700;color:var(--text);margin-bottom:4px">🌐 Global Control (Enable / Disable for All)</div>
            <div style="font-size:11px;color:var(--t3);margin-bottom:12px">Controls whether all employees &amp; managers can submit their annual feedback forms for the selected year.</div>
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
              <select id="fbCtrlYear" class="form-input" style="width:auto;padding:7px 12px;font-size:12px;font-weight:700">
                ${yearList.map(y => `<option value="${y}" ${y===activeYear?'selected':''}>Year ${y}</option>`).join('')}
              </select>
              ${formsEnabled
                ? `<button class="btn btn-danger btn-sm" style="padding:8px 16px;font-weight:700" onclick="toggleGlobalFeedbackForms(false)">🔒 Disable / Lock for All</button>`
                : `<button class="btn btn-primary btn-sm" style="width:auto;padding:8px 16px;background:var(--a3)" onclick="toggleGlobalFeedbackForms(true)">🔓 Enable Forms for All</button>`}
            </div>
          </div>

          <!-- PARTICULAR USER UNLOCK / ENABLE -->
          <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px">
            <div style="font-size:12px;font-weight:700;color:var(--text);margin-bottom:4px">👤 Unlock / Enable Particular Person</div>
            <div style="font-size:11px;color:var(--t3);margin-bottom:10px">Allow a specific person to refill a form if they filled it wrong, or enable them individually even when global forms are closed.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <select id="fbUnlockUserSel" class="form-input" style="flex:1;min-width:160px;padding:7px 10px;font-size:12px">
                <option value="">— Select Person —</option>
                ${allUsers.map(u => `<option value="${u.id}">${escapeHtml(u.full_name)} (${roleLabel(u.role)})</option>`).join('')}
              </select>
              <select id="fbUnlockTypeSel" class="form-input" style="width:auto;padding:7px 10px;font-size:12px">
                <option value="all">All Feedback Forms</option>
                <option value="manager">Manager Feedback</option>
                <option value="peer">Peer Review</option>
                <option value="hr">HR &amp; Culture</option>
                <option value="self">Self Assessment</option>
                <option value="360">Cross Functional (360)</option>
                <option value="exit">Exit Interview</option>
              </select>
              <button class="btn btn-primary btn-sm" style="width:auto;padding:8px 14px" onclick="unlockSelectedFeedbackUser()">🔓 Unlock / Enable</button>
            </div>
          </div>
        </div>

        ${overrides.length ? `
          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
            <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;margin-bottom:8px">Active Individual Unlocks (${activeYear})</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${overrides.map(ov => {
                const u = userMap[ov.user_id] || { full_name: ov.user_id };
                const tLabel = ov.feedback_type === 'all' ? 'All Forms' : typeLabel(ov.feedback_type);
                return `
                  <div style="display:inline-flex;align-items:center;gap:8px;background:rgba(245,158,11,.10);border:1px solid rgba(245,158,11,.35);border-radius:20px;padding:4px 10px 4px 12px;font-size:11px">
                    <span style="font-weight:700;color:var(--text)">🔓 ${escapeHtml(u.full_name)}</span>
                    <span style="color:var(--a2);font-weight:600">(${escapeHtml(tLabel)})</span>
                    <button class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:10px;color:var(--a4)"
                      data-name="${escapeHtml(u.full_name)}"
                      onclick="revokeFeedbackUserUnlock('${ov.user_id}','${ov.feedback_type}',this.dataset.name)">🔒 Lock</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
    ` : ''}

    ${isMgrOnly ? `
    <!-- MANAGER VIEW: TEAM QUARTERLY REVIEW SUBMISSIONS -->
    <div class="card mb24">
      <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <div class="card-title">🗓️ Employee Quarterly Reviews (${employeeQuarterlyReviews.length})</div>
          <div class="card-sub">Submitted Self Review Sheets, KPI Self-Assessments &amp; Skill Matrices from employees</div>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="qrCurrentTab='teamReviews';navigate('quarterly')">Open Quarterly Portal →</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Quarter / Year</th>
              <th>Status</th>
              <th>Self Rating Avg</th>
              <th>Submitted On</th>
              <th style="text-align:right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${employeeQuarterlyReviews.length ? employeeQuarterlyReviews.map(r => {
              const emp = userMap[r.employee_id] || { full_name: r.employee_id, department: '—' };
              const statusBadge = r.status === 'reviewed'
                ? '<span class="badge badge-peer">✓ Manager Reviewed</span>'
                : r.status === 'unlocked'
                  ? '<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3)">Unlocked</span>'
                  : '<span class="badge badge-hr">Pending Evaluation</span>';
              return `
                <tr>
                  <td>
                    <div style="font-weight:700;color:var(--text)">${escapeHtml(emp.full_name)}</div>
                    <div style="font-size:11px;color:var(--t3)">${escapeHtml(emp.department || '—')}</div>
                  </td>
                  <td style="font-weight:600">${escapeHtml(r.quarter)} ${r.year}</td>
                  <td>${statusBadge}</td>
                  <td style="font-weight:700;color:var(--a2)">⭐ ${r.overall_score || '0.0'} / 5.0</td>
                  <td style="font-size:12px;color:var(--t3)">${fmtDate(r.updated_at || r.created_at)}</td>
                  <td style="text-align:right">
                    <div style="display:flex;gap:6px;justify-content:flex-end">
                      <button class="btn btn-ghost btn-sm" onclick="openReviewModal('${r.id}')">👁️ View Full Form</button>
                      <button class="btn btn-primary btn-sm" style="width:auto" onclick="openManagerReviewModal('${r.id}')">✏️ Evaluate</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="6"><div class="empty"><div class="empty-icon">🗓️</div><div class="empty-sub">No employee quarterly reviews submitted yet</div></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>

    <div style="font-size:14px;font-weight:700;color:var(--text);margin-bottom:10px">📝 Team Annual Feedback (Self Assessment, Cross Functional 360° &amp; Peer Review Only)</div>
    ` : ''}

    <!-- FILTERS TOOLBAR -->
    <div class="card mb16" style="padding:14px;background:var(--s1)">
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
        <div style="flex:1;min-width:200px">
          <input class="form-input" id="fbSearchInput" placeholder="🔍 Search subject, submitter, or comments…" value="${escapeHtml(currentFeedbackFilter.search)}" oninput="updateFeedbackFilter('search', this.value)" style="font-size:13px">
        </div>
        <div style="width:180px">
          <select class="form-input" id="fbTypeSelect" onchange="updateFeedbackFilter('type', this.value)" style="font-size:13px">
            ${allowedTypeOptions.map(([val, lbl]) => `<option value="${val}" ${currentFeedbackFilter.type===val?'selected':''}>${lbl}</option>`).join('')}
          </select>
        </div>
        <div style="width:130px">
          <select class="form-input" id="fbRatingSelect" onchange="updateFeedbackFilter('minRating', this.value)" style="font-size:13px">
            <option value="all" ${currentFeedbackFilter.minRating==='all'?'selected':''}>All Ratings</option>
            <option value="5" ${currentFeedbackFilter.minRating==='5'?'selected':''}>5 Stars Only</option>
            <option value="4" ${currentFeedbackFilter.minRating==='4'?'selected':''}>4+ Stars</option>
            <option value="3" ${currentFeedbackFilter.minRating==='3'?'selected':''}>3+ Stars</option>
          </select>
        </div>
        <div style="width:140px">
          <select class="form-input" id="fbSortSelect" onchange="updateFeedbackFilter('sort', this.value)" style="font-size:13px">
            <option value="newest" ${currentFeedbackFilter.sort==='newest'?'selected':''}>Newest First</option>
            <option value="oldest" ${currentFeedbackFilter.sort==='oldest'?'selected':''}>Oldest First</option>
            <option value="rating_high" ${currentFeedbackFilter.sort==='rating_high'?'selected':''}>Highest Rating</option>
            <option value="rating_low" ${currentFeedbackFilter.sort==='rating_low'?'selected':''}>Lowest Rating</option>
          </select>
        </div>
        ${(currentFeedbackFilter.search || currentFeedbackFilter.type !== 'all' || currentFeedbackFilter.minRating !== 'all') ? `
          <button class="btn btn-ghost btn-sm" onclick="resetFeedbackFilters()">Reset Filters</button>
        ` : ''}
      </div>
    </div>

    <!-- FEEDBACK TABLE CONTAINER -->
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Type</th><th>Receiver / Subject</th><th>Submitted By</th><th>Rating</th><th>Date</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody id="feedbackTableBody">
            ${renderFeedbackRows(rawData)}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

async function toggleGlobalFeedbackForms(enable) {
  const yearVal = parseInt(document.getElementById('fbCtrlYear')?.value || new Date().getFullYear(), 10);
  const msg = enable
    ? `Enable Submit Feedback forms for ALL users for ${yearVal}?\n\nEach person will be able to submit each feedback type once for ${yearVal}, after which it locks automatically.`
    : `Disable / Lock Submit Feedback forms for ALL users for ${yearVal}?\n\nOnly specifically unlocked users will be able to submit.`;
  if (!confirm(msg)) return;

  try {
    const res = await API.setGlobalFeedbackControl(enable, yearVal);
    toast(res.message || (enable ? 'Feedback forms enabled for all!' : 'Feedback forms disabled for all!'), 'success');
    pageAllFeedback();
  } catch (err) {
    toast('Error updating global feedback control: ' + err.message, 'err');
  }
}

async function unlockSelectedFeedbackUser() {
  const userId = document.getElementById('fbUnlockUserSel')?.value;
  const fType = document.getElementById('fbUnlockTypeSel')?.value || 'all';
  const yearVal = parseInt(document.getElementById('fbCtrlYear')?.value || new Date().getFullYear(), 10);
  if (!userId) return toast('Please select a person to unlock', 'warn');

  const u = allUsers.find(x => x.id === userId);
  const name = u?.full_name || userId;
  const formLabel = fType === 'all' ? 'All Feedback Forms' : typeLabel(fType);

  try {
    await API.setUserFeedbackOverride({ user_id: userId, feedback_type: fType, is_unlocked: true, year: yearVal });
    toast(`🔓 Unlocked ${formLabel} for ${name} (${yearVal}). It will re-lock automatically after they submit.`, 'success');
    pageAllFeedback();
  } catch (err) {
    toast('Error unlocking user: ' + err.message, 'err');
  }
}

async function quickUnlockFeedbackUser(userId, fType, fullName) {
  const yearVal = feedbackControlsCache?.active_year || new Date().getFullYear();
  if (!confirm(`Unlock ${typeLabel(fType)} for ${fullName} (${yearVal}) so they can correct and resubmit?\n\nIt will automatically lock again after they resubmit.`)) return;

  try {
    await API.setUserFeedbackOverride({ user_id: userId, feedback_type: fType, is_unlocked: true, year: yearVal });
    toast(`🔓 Unlocked ${typeLabel(fType)} for ${fullName} (${yearVal})!`, 'success');
    pageAllFeedback();
  } catch (err) {
    toast('Error unlocking user: ' + err.message, 'err');
  }
}

async function revokeFeedbackUserUnlock(userId, fType, fullName) {
  const yearVal = feedbackControlsCache?.active_year || new Date().getFullYear();
  if (!confirm(`Lock / revoke individual access for ${fullName}?`)) return;

  try {
    await API.setUserFeedbackOverride({ user_id: userId, feedback_type: fType, is_unlocked: false, year: yearVal });
    toast(`🔒 Locked feedback access for ${fullName}.`, 'info');
    pageAllFeedback();
  } catch (err) {
    toast('Error revoking unlock: ' + err.message, 'err');
  }
}

function updateFeedbackFilter(key, val) {
  currentFeedbackFilter[key] = val;
  const tbody = document.getElementById('feedbackTableBody');
  if (tbody) {
    tbody.innerHTML = renderFeedbackRows(feedbackCache);
  }
}

function resetFeedbackFilters() {
  currentFeedbackFilter = { search: '', type: 'all', minRating: 'all', sort: 'newest' };
  pageAllFeedback();
}

function renderFeedbackRows(data) {
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u.full_name);

  let filtered = [...data];

  // Search filter
  if (currentFeedbackFilter.search) {
    const q = currentFeedbackFilter.search.toLowerCase();
    filtered = filtered.filter(r => {
      const rec = (userMap[r.receiver_id] || r.subject_name || '').toLowerCase();
      const giv = (userMap[r.giver_id] || '').toLowerCase();
      const txt = (r.content || '').toLowerCase();
      return rec.includes(q) || giv.includes(q) || txt.includes(q);
    });
  }

  // Type filter
  if (currentFeedbackFilter.type !== 'all') {
    filtered = filtered.filter(r => (r.feedback_type || r.type) === currentFeedbackFilter.type);
  }

  // Rating filter
  if (currentFeedbackFilter.minRating !== 'all') {
    const minR = parseFloat(currentFeedbackFilter.minRating);
    filtered = filtered.filter(r => (r.rating || r.score || 0) >= minR);
  }

  // Sorting
  filtered.sort((a, b) => {
    if (currentFeedbackFilter.sort === 'newest') return new Date(b.created_at) - new Date(a.created_at);
    if (currentFeedbackFilter.sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
    if (currentFeedbackFilter.sort === 'rating_high') return (b.rating || b.score || 0) - (a.rating || a.score || 0);
    if (currentFeedbackFilter.sort === 'rating_low') return (a.rating || a.score || 0) - (b.rating || b.score || 0);
    return 0;
  });

  if (!filtered.length) {
    return `<tr><td colspan="6"><div class="empty"><div class="empty-icon">📭</div><div class="empty-sub">No feedback records match your filters</div></div></td></tr>`;
  }

  return filtered.map(r => {
    const receiverObj = allUsers.find(u => u.id === r.receiver_id) || {};
    const receiverName = userMap[r.receiver_id] || r.subject_name || receiverObj.full_name || 'Team Member';
    const giverName = userMap[r.giver_id] || r.giver_id || 'User';
    const typeKey = r.feedback_type || r.type || 'peer';

    let routingBadge = '';
    if (receiverObj.role === 'admin' && isSuper()) {
      routingBadge = `<div style="font-size:10px;font-weight:700;color:var(--a2);margin-top:2px">🏛️ HR Feedback &bull; Routed to Super Admin</div>`;
    } else if (receiverObj.role === 'super_admin' && isAdmin()) {
      routingBadge = `<div style="font-size:10px;font-weight:700;color:var(--a1);margin-top:2px">👑 Super Admin Feedback &bull; Routed to HR</div>`;
    }

    return `<tr>
      <td><span class="badge badge-${typeKey}">${typeLabel(typeKey)}</span></td>
      <td style="color:var(--text);font-weight:600">
        <div>${escapeHtml(receiverName)}</div>
        ${routingBadge}
      </td>
      <td>${escapeHtml(giverName)}</td>
      <td style="font-weight:600;color:var(--a3)">${r.rating ? r.rating : (r.score ? Number(r.score).toFixed(1) : '—')} ★</td>
      <td style="font-size:12px;color:var(--t3)">${fmtDate(r.created_at)}</td>
      <td style="text-align:right">
        <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="openDetail('${r.id}')">View Detail</button>
          ${canSeeAll() && r.giver_id ? `<button class="btn btn-ghost btn-sm" style="color:var(--a2);border:1px solid rgba(217,119,6,0.3)" data-name="${escapeHtml(giverName)}" onclick="quickUnlockFeedbackUser('${r.giver_id}','${typeKey}',this.dataset.name)" title="Unlock this form so this person can refill/correct it">🔓 Unlock</button>` : ''}
          ${isSuper() ? `<button class="btn btn-ghost btn-sm" style="color:var(--err)" onclick="deleteRecord('${r.id}')" title="Delete entry so employee can resubmit">🗑️ Delete</button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');
}

let mySubFilterTab = 'all'; // 'all' | 'quarterly' | 'annual'

function switchMySubTab(tab) {
  mySubFilterTab = tab;
  pageMyFeedback();
}

function openQuarterFromMySubmissions(quarterLabel, yearVal) {
  if (typeof openQuarterInForm === 'function') {
    currentPage = 'quarterly';
    document.querySelectorAll('.sb-item').forEach(el => el.classList.remove('active'));
    document.getElementById('nav-quarterly')?.classList.add('active');
    openQuarterInForm(quarterLabel, yearVal);
  } else {
    navigate('quarterly');
  }
}

async function pageMyFeedback() {
  if (isSuper()) return accessDenied();
  await loadMeta();

  const [fbData, qrData] = await Promise.all([
    fetchFeedback(true),
    (!isDemo && typeof API !== 'undefined' && API.getQuarterlyReviews)
      ? API.getQuarterlyReviews({ employee_id: currentProfile.id }).catch(() => [])
      : Promise.resolve([])
  ]);

  const myAnnual = (fbData || []).filter(r => r.giver_id === currentProfile?.id || (isDemo && r.submitted_by === currentProfile?.id));
  const myQuarterly = Array.isArray(qrData) ? qrData : [];
  const totalCount = myAnnual.length + myQuarterly.length;

  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u.full_name);

  const showQuarterly = mySubFilterTab === 'all' || mySubFilterTab === 'quarterly';
  const showAnnual = mySubFilterTab === 'all' || mySubFilterTab === 'annual';

  document.getElementById('pageContent').innerHTML = `
  <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
    <div>
      <div class="page-title">My Submissions</div>
      <div class="page-sub">🔒 Strictly private to you — view all your Quarterly Review &amp; Annual Feedback submissions in one place.</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" onclick="navigate('quarterly')">🗓️ + Quarterly Review</button>
      <button class="btn btn-primary btn-sm" style="width:auto" onclick="navigate('submit')">📝 + Annual Feedback</button>
    </div>
  </div>
  <div class="content fade-up">
    <!-- FILTER TABS -->
    <div class="qr-tab-nav mb20">
      <button class="qr-tab-btn ${mySubFilterTab==='all'?'active':''}" onclick="switchMySubTab('all')">
        📋 All Submissions (${totalCount})
      </button>
      <button class="qr-tab-btn ${mySubFilterTab==='quarterly'?'active':''}" onclick="switchMySubTab('quarterly')">
        🗓️ Quarterly Reviews (${myQuarterly.length})
      </button>
      <button class="qr-tab-btn ${mySubFilterTab==='annual'?'active':''}" onclick="switchMySubTab('annual')">
        📝 Annual Feedback (${myAnnual.length})
      </button>
    </div>

    ${showQuarterly ? `
      <div class="card mb24">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="card-title">🗓️ Quarterly Review Submissions (${myQuarterly.length})</div>
            <div class="card-sub">Self Review Sheet, KPI Self-Assessment &amp; Skill Matrix submissions by quarter</div>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="navigate('quarterly')">Open Quarterly Portal →</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Quarter</th>
                <th>Year</th>
                <th>Status</th>
                <th>Lock State</th>
                <th>Overall Score</th>
                <th>Submitted On</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${myQuarterly.length ? myQuarterly.map(r => {
                const locked = r.is_locked !== undefined ? Boolean(r.is_locked) : (r.status !== 'draft' && r.status !== 'unlocked');
                const statusLabel = r.status === 'reviewed'
                  ? '✓ Reviewed by Manager'
                  : r.status === 'unlocked'
                    ? '🔓 Unlocked for Resubmission'
                    : r.status === 'draft'
                      ? '📝 Draft'
                      : 'Submitted';
                const lockBadge = r.status === 'draft'
                  ? '<span class="badge" style="background:rgba(100,116,139,.12);color:var(--t2)">📝 Draft</span>'
                  : locked
                    ? '<span class="badge" style="background:rgba(220,38,38,.12);color:var(--a4)">🔒 Locked</span>'
                    : '<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3)">🔓 Unlocked</span>';
                return `<tr>
                  <td style="font-weight:700;color:var(--text)">${escapeHtml(r.quarter)}</td>
                  <td>${r.year}</td>
                  <td><span class="badge ${r.status==='reviewed'?'badge-peer':'badge-manager'}">${statusLabel}</span></td>
                  <td>${lockBadge}</td>
                  <td style="font-weight:700;color:var(--a2)">⭐ ${r.overall_score || '0.0'} / 5.0</td>
                  <td style="font-size:12px;color:var(--t3)">${fmtDate(r.updated_at || r.created_at)}</td>
                  <td style="text-align:right">
                    <div style="display:flex;gap:6px;justify-content:flex-end">
                      ${!locked ? `<button class="btn btn-primary btn-sm" style="width:auto" onclick="openQuarterFromMySubmissions('${escapeHtml(r.quarter)}', ${r.year})">✏️ Edit &amp; Submit</button>` : ''}
                      <button class="btn btn-ghost btn-sm" onclick="openReviewModal('${r.id}')">👁️ View Full Form</button>
                    </div>
                  </td>
                </tr>`;
              }).join('') : `<tr><td colspan="7"><div class="empty"><div class="empty-icon">🗓️</div><div class="empty-sub">You have not submitted any Quarterly Reviews yet</div><button class="btn btn-primary btn-sm" style="margin-top:10px;width:auto" onclick="navigate('quarterly')">+ Fill Quarterly Review</button></div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}

    ${showAnnual ? `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="card-title">📝 Annual Feedback Submissions (${myAnnual.length})</div>
            <div class="card-sub">Yearly Manager, Peer, HR, Self, 360&deg; &amp; Exit feedback forms you have submitted</div>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="navigate('submit')">Open Annual Feedback →</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Form Type</th><th>Review Subject</th><th>Your Rating</th><th>Year / Date</th><th style="text-align:right">Actions</th></tr></thead>
            <tbody>
              ${myAnnual.length ? myAnnual.map(r => {
                const receiverName = userMap[r.receiver_id] || r.subject_name || 'Team Member';
                const typeKey = r.feedback_type || r.type || 'peer';
                return `<tr>
                  <td><span class="badge badge-${typeKey}">${typeLabel(typeKey)}</span></td>
                  <td style="color:var(--text);font-weight:600">${escapeHtml(receiverName)}</td>
                  <td style="font-weight:600;color:var(--a3)">${r.rating ? r.rating : (r.score ? Number(r.score).toFixed(1) : '—')} ★</td>
                  <td style="font-size:12px;color:var(--t3)">${fmtDate(r.created_at)}</td>
                  <td style="text-align:right">
                    <button class="btn btn-ghost btn-sm" onclick="openDetail('${r.id}')">👁️ View Details</button>
                  </td>
                </tr>`;
              }).join('') : `<tr><td colspan="5"><div class="empty"><div class="empty-icon">📝</div><div class="empty-sub">You have not submitted any Annual Feedback yet</div><button class="btn btn-primary btn-sm" style="margin-top:10px;width:auto" onclick="navigate('submit')">+ Fill Annual Feedback</button></div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}
  </div>`;
}

// ═══════════════════════════════════════════════
// DETAILED QUESTION & ANSWER FEEDBACK MODAL
// ═══════════════════════════════════════════════
async function openDetail(id) {
  let r = feedbackCache.find(x => x.id === id) || (isDemo ? MOCK_FEEDBACK.find(x => x.id === id) : null);
  if (!r) return toast('Record not found', 'err');

  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u.full_name);

  const typeKey = r.feedback_type || r.type || 'peer';
  const receiverName = userMap[r.receiver_id] || r.subject_name || 'Team Member';
  const giverName = userMap[r.giver_id] || 'User';

  // Extract structured peer_details metrics and questions
  let peerData = r.peer_details;
  let plainContentText = r.content || r.strengths || '';

  if (!peerData && r.content) {
    try {
      const jsonStart = r.content.indexOf('{');
      if (jsonStart !== -1) {
        plainContentText = r.content.substring(0, jsonStart).trim();
        peerData = JSON.parse(r.content.substring(jsonStart));
      }
    } catch (e) {}
  }

  // Fallback: If peerData is not stored in payload, construct it from form templates so every single question is displayed!
  if (!peerData) {
    const tpls = getTemplates();
    const formTpl = tpls[typeKey];
    if (formTpl && (formTpl.metrics?.length || formTpl.questions?.length)) {
      peerData = {
        metrics: (formTpl.metrics || []).map(m => ({ label: m.label, rating: r.rating || 5, feedback: '' })),
        questions: (formTpl.questions || []).map(q => ({ question: q.question, rating: r.rating || 5, feedback: '' }))
      };
    }
  }

  let structuredHtml = '';

  if (peerData && (peerData.metrics?.length || peerData.questions?.length)) {
    structuredHtml = `
      <!-- SECTION 1: QUALITY METRICS -->
      ${peerData.metrics && peerData.metrics.length ? `
        <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border)">
          <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:14px;color:var(--text);margin-bottom:10px">📊 Quality Attributes &amp; Competencies</div>
          <div class="table-wrap mb20">
            <table>
              <thead><tr><th>Quality Metric</th><th>Rating</th><th>Submitted Comment / Feedback</th></tr></thead>
              <tbody>
                ${peerData.metrics.map(m => `<tr>
                  <td style="font-weight:600;color:var(--text);white-space:nowrap;font-size:13px">${escapeHtml(m.label)}</td>
                  <td style="font-weight:700;color:var(--a3);white-space:nowrap;font-size:13px">${m.rating || 5} ★</td>
                  <td style="font-size:13px">${m.feedback ? escapeHtml(m.feedback) : '<span style="color:var(--t3);font-style:italic">Satisfactory / No specific comment</span>'}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <!-- SECTION 2: QUALITATIVE QUESTIONS & ANSWERS -->
      ${peerData.questions && peerData.questions.length ? `
        <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border)">
          <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:14px;color:var(--text);margin-bottom:12px">❓ Detailed Qualitative Questions &amp; Answers</div>
          <div style="display:flex;flex-direction:column;gap:12px">
            ${peerData.questions.map((q, idx) => `
              <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:14px">
                <div style="font-size:13px;font-weight:700;color:var(--text);margin-bottom:6px">Q${idx+1}: ${escapeHtml(q.question)}</div>
                <div style="font-size:12px;color:var(--a3);font-weight:700;margin-bottom:8px">Rating: ${q.rating || 5} ★</div>
                <div style="background:var(--s1);border:1px solid var(--border);border-radius:6px;padding:10px;font-size:13px;color:var(--t2);line-height:1.5">
                  ${q.feedback ? escapeHtml(q.feedback) : '<span style="color:var(--t3);font-style:italic">Evaluated &amp; Approved</span>'}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
  }

  document.getElementById('modalTitle').textContent = `${typeLabel(typeKey)} Evaluation Detail`;
  document.getElementById('modalSub').textContent   = `Submitted ${fmtDate(r.created_at)} &bull; 🔒 Role Protected Response`;

  document.getElementById('modalBody').innerHTML = `
    <div class="detail-row"><div class="dk">Feedback Type</div><div class="dv"><span class="badge badge-${typeKey}">${typeLabel(typeKey)}</span></div></div>
    <div class="detail-row"><div class="dk">Submitted By</div><div class="dv">${escapeHtml(giverName)}</div></div>
    <div class="detail-row"><div class="dk">Receiver / Subject</div><div class="dv"><strong>${escapeHtml(receiverName)}</strong></div></div>
    <div class="detail-row"><div class="dk">Overall Score</div><div class="dv" style="font-weight:800;color:var(--a3);font-size:18px">${r.rating || r.score || 5} / 5.0 ★</div></div>

    ${plainContentText && !plainContentText.startsWith('Evaluated across') ? `
      <div style="margin-top:14px;padding:12px;background:var(--s2);border:1px solid var(--border);border-radius:8px">
        <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;margin-bottom:4px">Summary Notes / Strengths</div>
        <div style="font-size:13px;color:var(--text);line-height:1.5">${escapeHtml(plainContentText)}</div>
      </div>
    ` : ''}

    ${structuredHtml}

    <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;padding-top:14px;border-top:1px solid var(--border)">
      <button class="btn btn-ghost btn-sm" onclick="window.print()">🖨️ Print Response Report</button>
      <div style="display:flex;gap:8px">
        ${isSuper() ? `<button class="btn btn-danger btn-sm" onclick="deleteRecord('${r.id}')">🗑️ Delete for Resubmission</button>` : ''}
        <button class="btn btn-ghost" onclick="closeModal()">Close</button>
      </div>
    </div>`;

  openModal();
}

async function deleteRecord(id) {
  if (!confirm('Delete this feedback entry?')) return;
  if (isDemo) {
    MOCK_FEEDBACK = MOCK_FEEDBACK.filter(x=>x.id!==id);
  } else {
    try {
      await API.deleteFeedback(id);
    } catch(err) {
      toast(`Delete failed: ${err.message}`, 'err');
      return;
    }
  }
  closeModal();
  toast('Deleted feedback entry', 'info');
  pageAllFeedback();
}

// ═══════════════════════════════════════════════
// ORG-WIDE & TEAM-LEVEL ORGANIZED CSV EXPORTS
// ═══════════════════════════════════════════════
function openExportCSVModal() {
  const depts = allDepartments.length ? allDepartments : MOCK_DEPARTMENTS;
  const teams = allTeams.length ? allTeams : MOCK_TEAMS;

  document.getElementById('modalTitle').textContent = '📊 Export Organized CSV Reports';
  document.getElementById('modalSub').textContent   = 'Download company-wide or team-level feedback reports';
  document.getElementById('modalBody').innerHTML = `
    <!-- OPTION 1: WHOLE ORGANISATION REPORT -->
    <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:16px">
      <div style="font-size:14px;font-weight:700;color:var(--text);margin-bottom:4px">🏢 Whole Organisation Report</div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:12px">Export all feedback submissions across all departments and teams into a single organized CSV file.</div>
      <button class="btn btn-primary" onclick="exportReportCSV('org');closeModal()" style="width:100%">📥 Download Whole Organisation Report (CSV)</button>
    </div>

    <!-- OPTION 2: PER-TEAM REPORT -->
    <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:16px">
      <div style="font-size:14px;font-weight:700;color:var(--text);margin-bottom:4px">🏷️ Per-Team Report</div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:10px">Select a specific team to export feedback responses for its members.</div>
      <div class="form-group mb12">
        <select class="form-input" id="exportTeamSelect" style="background:var(--s1)">
          <option value="">— Select Team —</option>
          ${teams.map(t => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.department || 'General')})</option>`).join('')}
        </select>
      </div>
      <button class="btn btn-ghost" onclick="triggerTeamExport()" style="width:100%;border:1px solid var(--border);background:var(--s1)">📥 Download Team Report (CSV)</button>
    </div>

    <!-- OPTION 3: PER-DEPARTMENT REPORT -->
    <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px">
      <div style="font-size:14px;font-weight:700;color:var(--text);margin-bottom:4px">🏢 Per-Department Report</div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:10px">Select a department to export all feedback within that division.</div>
      <div class="form-group mb12">
        <select class="form-input" id="exportDeptSelect" style="background:var(--s1)">
          <option value="">— Select Department —</option>
          ${depts.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')}
        </select>
      </div>
      <button class="btn btn-ghost" onclick="triggerDeptExport()" style="width:100%;border:1px solid var(--border);background:var(--s1)">📥 Download Department Report (CSV)</button>
    </div>
    
    <div style="display:flex;justify-content:flex-end;margin-top:16px">
      <button class="btn btn-ghost" onclick="closeModal()">Close</button>
    </div>`;

  openModal();
}

function triggerTeamExport() {
  const teamId = v('exportTeamSelect');
  if (!teamId) return toast('Please select a team', 'warn');
  exportReportCSV('team', teamId);
  closeModal();
}

function triggerDeptExport() {
  const deptName = v('exportDeptSelect');
  if (!deptName) return toast('Please select a department', 'warn');
  exportReportCSV('dept', deptName);
  closeModal();
}

function formatCsvCell(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val).replace(/"/g, '""');
  str = str.replace(/\r?\n|\r/g, ' ; ');
  return `"${str}"`;
}

function exportReportCSV(scope, idVal) {
  const data = feedbackCache && feedbackCache.length ? feedbackCache : [];
  if (!data.length) return toast('No feedback data available for export', 'warn');

  const userObjMap = {};
  allUsers.forEach(u => userObjMap[u.id] = u);

  const teamMap = {};
  allTeams.forEach(t => teamMap[t.id] = t);

  let filtered = [...data];
  let fileNamePrefix = 'vectyra_whole_organisation_report';

  if (scope === 'team' && idVal) {
    const selectedTeam = teamMap[idVal];
    const teamName = selectedTeam?.name || idVal;
    fileNamePrefix = `vectyra_team_${teamName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    const teamUserIds = allUsers.filter(u => u.team_id === idVal).map(u => u.id);
    filtered = filtered.filter(f =>
      f.team_id === idVal ||
      teamUserIds.includes(f.receiver_id) ||
      teamUserIds.includes(f.giver_id)
    );
  } else if (scope === 'dept' && idVal) {
    fileNamePrefix = `vectyra_dept_${idVal.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const deptUserIds = allUsers.filter(u => u.department === idVal).map(u => u.id);
    filtered = filtered.filter(f =>
      deptUserIds.includes(f.receiver_id) ||
      deptUserIds.includes(f.giver_id)
    );
  }

  if (!filtered.length) return toast('No feedback records found for the selected filter', 'warn');

  const headers = [
    'Feedback ID',
    'Feedback Type',
    'Receiver Name',
    'Receiver Email',
    'Receiver Department',
    'Receiver Team',
    'Submitted By',
    'Submitter Email',
    'Submitter Role',
    'Overall Rating',
    'Review Cycle',
    'Submission Date',
    'Quality Attributes Breakdown',
    'Qualitative Questions & Answers Breakdown',
    'Summary Notes & Comments'
  ];

  const rows = filtered.map(r => {
    const recUser = userObjMap[r.receiver_id] || {};
    const recName = recUser.full_name || r.subject_name || r.receiver_id || 'Team Member';
    const recEmail = recUser.email || '—';
    const recDept = recUser.department || '—';
    const recTeam = teamMap[recUser.team_id]?.name || '—';

    const givUser = userObjMap[r.giver_id] || {};
    const givName = givUser.full_name || r.giver_id || 'User';
    const givEmail = givUser.email || '—';
    const givRole = roleLabel(givUser.role || 'employee');

    const typeKey = r.feedback_type || r.type || 'peer';
    const ratingVal = r.rating || r.score || 5;

    // Parse structured Q&A
    let peerData = r.peer_details;
    let plainNotes = r.content || r.strengths || '';
    if (!peerData && r.content) {
      try {
        const jsonStart = r.content.indexOf('{');
        if (jsonStart !== -1) {
          plainNotes = r.content.substring(0, jsonStart).trim();
          peerData = JSON.parse(r.content.substring(jsonStart));
        }
      } catch (e) {}
    }

    if (!peerData) {
      const tpls = getTemplates();
      const formTpl = tpls[typeKey];
      if (formTpl) {
        peerData = {
          metrics: (formTpl.metrics || []).map(m => ({ label: m.label, rating: ratingVal, feedback: '' })),
          questions: (formTpl.questions || []).map(q => ({ question: q.question, rating: ratingVal, feedback: '' }))
        };
      }
    }

    let metricsStr = '';
    if (peerData?.metrics?.length) {
      metricsStr = peerData.metrics.map(m => `${m.label}: ${m.rating}★ (${m.feedback || 'Satisfactory'})`).join(' | ');
    }

    let questionsStr = '';
    if (peerData?.questions?.length) {
      questionsStr = peerData.questions.map((q, idx) => `Q${idx+1} [${q.question}]: ${q.rating}★ -> ${q.feedback || 'Evaluated'}`).join(' | ');
    }

    return [
      formatCsvCell(r.id),
      formatCsvCell(typeLabel(typeKey)),
      formatCsvCell(recName),
      formatCsvCell(recEmail),
      formatCsvCell(recDept),
      formatCsvCell(recTeam),
      formatCsvCell(givName),
      formatCsvCell(givEmail),
      formatCsvCell(givRole),
      formatCsvCell(`${ratingVal} / 5`),
      formatCsvCell(r.review_cycle || 'Q3 2026'),
      formatCsvCell(fmtDate(r.created_at)),
      formatCsvCell(metricsStr || '—'),
      formatCsvCell(questionsStr || '—'),
      formatCsvCell(plainNotes || '—')
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(formatCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileNamePrefix}_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  toast(`✅ CSV Report downloaded (${filtered.length} records)!`, 'success');
}

// Alias for backwards compatibility
function exportCSV() {
  openExportCSVModal();
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
