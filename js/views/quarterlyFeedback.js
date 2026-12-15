// ═══════════════════════════════════════════════════════════════════════
// PREMIUM QUARTERLY FEEDBACK & PERFORMANCE PORTAL MODULE
// Self Review Sheet + KPI Self-Assessment + Dynamic Scope Skill Matrix
// ═══════════════════════════════════════════════════════════════════════

const QR_QUARTER_OPTIONS = [
  'Q1 (Jan - March)',
  'Q2 (April - June)',
  'Q3 (July - Sept)',
  'Q4 (Oct - Dec)'
];

function getCurrentQuarterInfo() {
  const now = new Date();
  const qIdx = Math.floor(now.getMonth() / 3); // 0=Q1, 1=Q2, 2=Q3, 3=Q4
  return {
    quarterIndex: qIdx,
    quarter: QR_QUARTER_OPTIONS[qIdx],
    year: now.getFullYear()
  };
}

function getQuarterIndexFromLabel(label) {
  const s = String(label || '').trim().toUpperCase();
  if (s.startsWith('Q1') || s.includes('JAN')) return 0;
  if (s.startsWith('Q2') || s.includes('APR')) return 1;
  if (s.startsWith('Q3') || s.includes('JUL')) return 2;
  return 3;
}

function getQuarterPeriodRelation(quarterLabel, yearVal) {
  const cur = getCurrentQuarterInfo();
  const selIdx = getQuarterIndexFromLabel(quarterLabel);
  const selYear = parseInt(yearVal, 10);
  if (selYear === cur.year && selIdx === cur.quarterIndex) return 'current';
  if (selYear < cur.year || (selYear === cur.year && selIdx < cur.quarterIndex)) return 'past';
  return 'future';
}

function buildDefaultSelfReview(quarterLabel, yearVal) {
  const qIdx = getQuarterIndexFromLabel(quarterLabel);
  const monthNamesByQuarter = [
    ['January', 'February', 'March'],
    ['April', 'May', 'June'],
    ['July', 'August', 'September'],
    ['October', 'November', 'December']
  ];
  const months = monthNamesByQuarter[qIdx].map(mName => ({
    month: `${mName}, ${yearVal}`,
    targets: ['', ''],
    contributions: ['', ''],
    topContribution: { targetResult: '', goodPractice: '', lessonLearnt: '' }
  }));

  return {
    months,
    goalsForNextQuarter: '',
    areasOfImprovement: '',
    suggestions: '',
    managerFeedback: ''
  };
}

function buildDefaultKpis() {
  return [
    { id: 'kpi1', name: 'Timeline Adherence', description: '• Completing assigned tasks on time\n• Prioritizing work effectively\n• Managing workload efficiently\n• Avoiding unnecessary delays', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' },
    { id: 'kpi2', name: 'Initiative Taking', description: '• Taking ownership\n• Solving problems independently\n• Suggesting improvements\n• Volunteering for responsibilities', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' },
    { id: 'kpi3', name: 'Quality of Work', description: '• Delivering accurate work\n• Following standards\n• Reducing errors\n• Attention to detail', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' },
    { id: 'kpi4', name: 'Communication & Collaboration', description: '• Clear communication\n• Knowledge sharing\n• Team collaboration\n• Positive participation', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' },
    { id: 'kpi5', name: 'Domain Knowledge', description: '• Code understanding\n• Technical knowledge\n• Business knowledge\n• Continuous learning', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' },
    { id: 'kpi6', name: 'Leadership Qualities', description: '• Ownership\n• Decision making\n• Mentoring\n• Positive influence', selfRating: 0, example: '', challenges: '', managerRating: 0, managerComments: '' }
  ];
}

const _initialQuarter = getCurrentQuarterInfo();
let qrCurrentTab = 'form'; // 'form' | 'archive' | 'teamReviews' | 'templateBuilder'
let qrActiveStep = 1; // 1: Self Review | 2: KPI Assessment | 3: Skill Matrix
let qrSelectedQuarter = _initialQuarter.quarter;
let qrSelectedYear = _initialQuarter.year;
let qrInitializedForUserId = null;
let qrSelectedTeamId = 't2'; // Defaults to Backend Platform / SDN Controller Team
let qrSkillCategoryFilter = 'ALL';
let qrSkillScopeFilter = 'ALL';
let qrSkillSearchQuery = '';
let qrTeamFilterQuarter = 'ALL';
let qrTeamFilterYear = 'ALL';

// Preset recommended scopes by team department/domain
const TEAM_PRESET_SCOPES = {
  't1': ['Frontend', 'UI Components', 'State Management', 'Performance & Web Vitals', 'Testing'],
  't2': ['Backend', 'Frontend', 'DevOps', 'Networking', 'Database', 'Cloud & K8s', 'Core Platform', 'Security'],
  't3': ['UI Design', 'UX Research', 'Design Systems', 'Product Strategy', 'Prototyping', 'Product Analytics'],
  't4': ['Recruitment', 'HR Operations', 'Payroll & Compliance', 'Employee Relations', 'Culture & Engagement'],
  't5': ['SEO', 'Content Writing', 'Paid Media', 'Growth Marketing', 'Social Media', 'B2B Lead Gen', 'Branding']
};

// Loaded state for current form session
let qrSelfReviewState = buildDefaultSelfReview(_initialQuarter.quarter, _initialQuarter.year);
let qrKpiState = buildDefaultKpis();
let qrSkillMatrixState = [];
let qrLoadedReviewId = null;
let qrLoadedReviewStatus = null;
let qrIsLocked = false;

function getScopeClass(scopeText) {
  if (!scopeText) return 'scope-default';
  const s = scopeText.toLowerCase();
  if (s.includes('backend')) return 'scope-backend';
  if (s.includes('frontend')) return 'scope-frontend';
  if (s.includes('devops') || s.includes('cloud')) return 'scope-devops';
  if (s.includes('seo') || s.includes('growth')) return 'scope-seo';
  if (s.includes('content') || s.includes('brand')) return 'scope-content';
  if (s.includes('design') || s.includes('ui') || s.includes('ux')) return 'scope-design';
  if (s.includes('talent') || s.includes('payroll') || s.includes('recruitment') || s.includes('hr')) return 'scope-hr';
  if (s.includes('qa') || s.includes('test')) return 'scope-qa';
  if (s.includes('ai') || s.includes('llm')) return 'scope-ai';
  return 'scope-default';
}

async function pageQuarterlyFeedback() {
  const container = document.getElementById('pageContent');
  if (!container) return;

  // Default to the currently active calendar quarter whenever a user enters fresh
  const curQ = getCurrentQuarterInfo();
  if (qrInitializedForUserId !== currentProfile?.id) {
    qrSelectedQuarter = curQ.quarter;
    qrSelectedYear = curQ.year;
    qrInitializedForUserId = currentProfile?.id || 'guest';
  }

  if (currentProfile?.team_id) {
    qrSelectedTeamId = currentProfile.team_id;
  }

  const isSuperAdmin = currentProfile?.role === 'super_admin';
  const isHrOrSuper = canSeeAll();
  const isMgr = isManager() || isHrOrSuper;

  const yearOptions = Array.from(new Set([curQ.year, curQ.year - 1, curQ.year - 2, qrSelectedYear])).sort((a, b) => b - a);
  const periodRelation = getQuarterPeriodRelation(qrSelectedQuarter, qrSelectedYear);
  const periodHint = periodRelation === 'current'
    ? '<span style="font-size:11px;font-weight:700;color:var(--a3)">● Ongoing Quarter</span>'
    : periodRelation === 'past'
      ? '<span style="font-size:11px;font-weight:700;color:var(--a2)">⏪ Past / Catch-Up Quarter</span>'
      : '<span style="font-size:11px;font-weight:700;color:var(--t3)">⏭️ Upcoming Quarter</span>';

  container.innerHTML = `
    <!-- HEADER HERO SECTION -->
    <div style="background:linear-gradient(135deg,rgba(79,70,229,.07),rgba(6,182,212,.04));border:1px solid var(--border);border-radius:18px;padding:24px 28px;margin-bottom:24px;box-shadow:var(--card-shadow);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px">
      <div>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">
          <div style="width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,var(--a1),var(--a5));display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;box-shadow:0 4px 14px rgba(79,70,229,.35)">🗓️</div>
          <div>
            <h1 class="page-title" style="font-size:24px;margin:0">Quarterly Feedback &amp; Performance Portal</h1>
            <p class="page-sub" style="margin:2px 0 0 0">Unified Self-Review Sheet, KPI Assessment &amp; Team-Specific Skill Matrix &bull; ${periodHint}</p>
          </div>
        </div>
      </div>

      <!-- QUARTER & YEAR SELECTOR DROPDOWNS -->
      <div style="display:flex;gap:12px;align-items:center;background:var(--s1);padding:10px 16px;border-radius:14px;border:1px solid var(--border);box-shadow:var(--card-shadow)">
        <div>
          <label style="font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--t3);display:block;margin-bottom:3px">Assessment Quarter</label>
          <select id="qrQuarterSel" class="form-input" style="padding:6px 12px;font-size:12px;font-weight:600;height:auto;border-radius:8px" onchange="onQrQuarterChange(this.value)">
            ${QR_QUARTER_OPTIONS.map(qOpt => {
              const isCurOpt = (qOpt === curQ.quarter && qrSelectedYear === curQ.year);
              return `<option value="${qOpt}" ${qrSelectedQuarter===qOpt?'selected':''}>${qOpt}${isCurOpt ? ' (Current)' : ''}</option>`;
            }).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--t3);display:block;margin-bottom:3px">Year</label>
          <select id="qrYearSel" class="form-input" style="padding:6px 12px;font-size:12px;font-weight:600;height:auto;border-radius:8px" onchange="onQrYearChange(this.value)">
            ${yearOptions.map(y => `<option value="${y}" ${qrSelectedYear===y?'selected':''}>${y}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <!-- MODULE NAVIGATION TABS -->
    <div class="qr-tab-nav">
      <button class="qr-tab-btn ${qrCurrentTab==='form'?'active':''}" onclick="switchQrTab('form')">
        ✏️ Active Feedback Form
      </button>
      <button class="qr-tab-btn ${qrCurrentTab==='archive'?'active':''}" onclick="switchQrTab('archive')">
        🗂️ Historical Submissions Archive
      </button>
      ${isMgr ? `
        <button class="qr-tab-btn ${qrCurrentTab==='teamReviews'?'active':''}" onclick="switchQrTab('teamReviews')">
          ${isHrOrSuper ? '👥 All Submissions &amp; Lock Control' : '👥 Team Member Reviews'}
        </button>
      ` : ''}
      ${isSuperAdmin ? `
        <button class="qr-tab-btn ${qrCurrentTab==='templateBuilder'?'active':''}" onclick="switchQrTab('templateBuilder')">
          ⚙️ Master Template Customizer <span class="badge-pill" style="background:rgba(217,119,6,.15);color:var(--super)">👑 SuperAdmin</span>
        </button>
      ` : ''}
    </div>

    <!-- CONTENT BODY AREA -->
    <div id="qrContentArea"></div>
  `;

  await loadQuarterlyFeedbackData();
  renderQrActiveTab();
}

function onQrQuarterChange(q) {
  qrSelectedQuarter = q;
  pageQuarterlyFeedback();
}

function onQrYearChange(y) {
  qrSelectedYear = parseInt(y, 10);
  pageQuarterlyFeedback();
}

function openQuarterInForm(quarterLabel, yearVal) {
  const qIdx = getQuarterIndexFromLabel(quarterLabel);
  qrSelectedQuarter = QR_QUARTER_OPTIONS[qIdx];
  qrSelectedYear = parseInt(yearVal, 10);
  qrCurrentTab = 'form';
  qrActiveStep = 1;
  pageQuarterlyFeedback();
}

async function loadQuarterlyFeedbackData() {
  try {
    const templates = await API.getSkillTemplates(qrSelectedTeamId);

    const reviews = await API.getQuarterlyReviews({
      employee_id: currentProfile.id,
      quarter: qrSelectedQuarter,
      year: qrSelectedYear
    });

    if (reviews && reviews.length > 0) {
      const rev = reviews[0];
      qrLoadedReviewId = rev.id;
      qrLoadedReviewStatus = rev.status || 'submitted';
      qrIsLocked = (rev.is_locked !== undefined && rev.is_locked !== null)
        ? Boolean(rev.is_locked)
        : (qrLoadedReviewStatus !== 'draft' && qrLoadedReviewStatus !== 'unlocked');
      qrSelfReviewState = typeof rev.self_review_data === 'string' ? JSON.parse(rev.self_review_data) : rev.self_review_data;
      qrKpiState = typeof rev.kpi_data === 'string' ? JSON.parse(rev.kpi_data) : rev.kpi_data;
      qrSkillMatrixState = typeof rev.skill_matrix_data === 'string' ? JSON.parse(rev.skill_matrix_data) : rev.skill_matrix_data;
    } else {
      qrLoadedReviewId = null;
      qrLoadedReviewStatus = null;
      qrIsLocked = false;
      qrSelfReviewState = buildDefaultSelfReview(qrSelectedQuarter, qrSelectedYear);
      qrKpiState = buildDefaultKpis();
      qrSkillMatrixState = templates.map(t => ({
        id: t.id,
        category: t.category,
        skill: t.skill_name,
        scope: t.scope || (t.is_backend && t.is_frontend ? 'Backend, Frontend' : t.is_backend ? 'Backend' : t.is_frontend ? 'Frontend' : 'General'),
        selfRating: 0,
        comments: '',
        trainingRequired: 'NO',
        managerRating: 0,
        managerComments: ''
      }));
    }
  } catch (err) {
    console.warn('Error loading quarterly feedback data:', err);
  }
}

function switchQrTab(tab) {
  qrCurrentTab = tab;
  pageQuarterlyFeedback();
}

function renderQrActiveTab() {
  const area = document.getElementById('qrContentArea');
  if (!area) return;

  if (qrCurrentTab === 'form') {
    renderQrFormView(area);
  } else if (qrCurrentTab === 'archive') {
    renderQrArchiveView(area);
  } else if (qrCurrentTab === 'teamReviews') {
    renderQrTeamReviewsView(area);
  } else if (qrCurrentTab === 'templateBuilder') {
    renderQrTemplateBuilderView(area);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// FORM VIEW (3-STEP EXECUTIVE WIZARD)
// ═══════════════════════════════════════════════════════════════════════
function renderQrFormView(container) {
  const userTeam = allTeams.find(t => t.id === qrSelectedTeamId)?.name || 'Backend & Platform Engineering';
  const periodRelation = getQuarterPeriodRelation(qrSelectedQuarter, qrSelectedYear);

  let statusBadgeHtml = '<span style="color:var(--a2);font-weight:700">✏️ Not Submitted Yet</span>';
  if (qrIsLocked) {
    statusBadgeHtml = '<span style="color:var(--a4);font-weight:700">🔒 Submitted &amp; Locked</span>';
  } else if (qrLoadedReviewStatus === 'unlocked') {
    statusBadgeHtml = '<span style="color:var(--a3);font-weight:700">🔓 Unlocked for Resubmission</span>';
  } else if (qrLoadedReviewStatus === 'draft') {
    statusBadgeHtml = '<span style="color:var(--a2);font-weight:700">📝 Draft Saved</span>';
  }

  let lockBannerHtml = '';
  if (qrIsLocked) {
    lockBannerHtml = `
      <div style="background:rgba(220,38,38,.08);border:1px solid rgba(220,38,38,.3);border-radius:14px;padding:14px 18px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="font-size:22px">🔒</div>
          <div>
            <div style="font-weight:700;font-size:14px;color:var(--a4)">Assessment Submitted &amp; Locked for ${qrSelectedQuarter} ${qrSelectedYear}</div>
            <div style="font-size:12px;color:var(--t2);margin-top:2px">
              Each quarter can only be submitted once. Your submitted Self Review, KPI, and Skill Matrix are shown below in read-only mode.
              ${canSeeAll()
                ? 'As Super Admin / HR, you can unlock it from the <strong>All Submissions &amp; Lock Control</strong> tab if edits are required.'
                : 'To edit and resubmit, please ask your <strong>Super Admin or HR</strong> to unlock this quarter.'}
            </div>
          </div>
        </div>
        ${canSeeAll() ? `<button class="btn btn-ghost btn-sm" onclick="switchQrTab('teamReviews')">🔓 Manage Locks →</button>` : ''}
      </div>
    `;
  } else if (qrLoadedReviewStatus === 'unlocked') {
    lockBannerHtml = `
      <div style="background:rgba(5,150,105,.08);border:1px solid rgba(5,150,105,.3);border-radius:14px;padding:14px 18px;margin-bottom:20px;display:flex;align-items:center;gap:12px">
        <div style="font-size:22px">🔓</div>
        <div>
          <div style="font-weight:700;font-size:14px;color:var(--a3)">Unlocked by Super Admin / HR for Resubmission</div>
          <div style="font-size:12px;color:var(--t2);margin-top:2px">
            You can now update your ${qrSelectedQuarter} ${qrSelectedYear} assessment across all 3 steps. Once you click <strong>Submit Quarterly Review</strong>, it will automatically lock again.
          </div>
        </div>
      </div>
    `;
  } else if (periodRelation === 'past' && !qrLoadedReviewId) {
    lockBannerHtml = `
      <div style="background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.3);border-radius:14px;padding:12px 18px;margin-bottom:20px;display:flex;align-items:center;gap:12px">
        <div style="font-size:20px">⏪</div>
        <div style="font-size:12px;color:var(--t2)">
          <strong>Past Quarter Catch-Up:</strong> You have not submitted <strong>${qrSelectedQuarter} ${qrSelectedYear}</strong> yet. You can fill and submit it now — once submitted, it will lock automatically.
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <!-- WIZARD STEP HEADER -->
    <div class="qr-wizard-card">
      <div>
        <div style="font-weight:700;font-size:15px;color:var(--text);display:flex;align-items:center;gap:8px">
          <span>👤 ${escapeHtml(currentProfile.full_name)}</span>
          <span class="badge badge-manager-role" style="font-size:11px">${escapeHtml(userTeam)}</span>
        </div>
        <div style="font-size:12px;color:var(--t3);margin-top:4px">
          Review Cycle: <strong>${qrSelectedQuarter} ${qrSelectedYear}</strong> • Status: ${statusBadgeHtml}
        </div>
      </div>

      <!-- STEP NAVIGATION BUTTONS -->
      <div class="qr-step-nav">
        <button onclick="switchQrStep(1)" class="qr-step-btn ${qrActiveStep===1?'active':''}">
          <span class="qr-step-num">1</span> 1. Self Review Sheet
        </button>
        <button onclick="switchQrStep(2)" class="qr-step-btn ${qrActiveStep===2?'active':''}">
          <span class="qr-step-num">2</span> 2. KPI Self-Assessment
        </button>
        <button onclick="switchQrStep(3)" class="qr-step-btn ${qrActiveStep===3?'active':''}">
          <span class="qr-step-num">3</span> 3. Skill Matrix (${qrSkillMatrixState.length})
        </button>
      </div>
    </div>

    ${lockBannerHtml}

    <!-- CURRENT STEP BODY -->
    <div id="qrStepBody"></div>

    <!-- FLOATING BOTTOM ACTION BAR -->
    <div class="qr-sticky-bar">
      <div style="display:flex;align-items:center;gap:12px">
        <div style="width:10px;height:10px;border-radius:50%;background:${qrIsLocked?'var(--a4)':qrLoadedReviewId?'var(--a3)':'var(--a2)'}"></div>
        <div style="font-size:13px;font-weight:600;color:var(--text)">
          ${qrIsLocked
            ? `🔒 Locked — ${qrSelectedQuarter} ${qrSelectedYear} Already Submitted (Read-Only)`
            : qrLoadedReviewStatus === 'unlocked'
              ? '🔓 Unlocked — Edit your entries and submit to re-lock'
              : qrLoadedReviewStatus === 'draft'
                ? '📝 Draft Saved — Submit when ready to finalize & lock'
                : 'Fill all 3 steps and submit (locks after 1 submission)'}
        </div>
      </div>
      <div style="display:flex;gap:12px">
        ${qrIsLocked ? `
          <button class="btn btn-ghost" onclick="switchQrTab('archive')">🗂️ View Archive</button>
        ` : `
          <button class="btn btn-ghost" onclick="saveQrForm(true)">💾 Save Draft</button>
          <button class="btn btn-primary" onclick="saveQrForm(false)" style="background:linear-gradient(135deg,var(--a1),#4338ca);box-shadow:0 4px 14px rgba(79,70,229,.35)">
            ${qrLoadedReviewStatus === 'unlocked' ? '🚀 Resubmit &amp; Lock Review' : '🚀 Submit &amp; Lock Review'}
          </button>
        `}
      </div>
    </div>
  `;

  renderCurrentQrStep();
}

function switchQrStep(step) {
  qrActiveStep = step;
  renderQrFormView(document.getElementById('qrContentArea'));
}

function renderCurrentQrStep() {
  const stepBody = document.getElementById('qrStepBody');
  if (!stepBody) return;

  if (qrActiveStep === 1) {
    renderSelfReviewStep(stepBody);
  } else if (qrActiveStep === 2) {
    renderKpiStep(stepBody);
  } else if (qrActiveStep === 3) {
    renderSkillMatrixStep(stepBody);
  }
}

// -----------------------------------------------------------------------
// STEP 1: SELF REVIEW SHEET (MONTHLY TARGETS & CONTRIBUTIONS)
// -----------------------------------------------------------------------
function renderSelfReviewStep(container) {
  const mList = qrSelfReviewState.months;
  const disOnly = qrIsLocked ? 'disabled' : '';

  container.innerHTML = `
    <!-- MONTHLY SPREADSHEET CARD GRID -->
    <div class="qr-month-grid">
      ${mList.map((m, mIdx) => `
        <div class="qr-month-col">
          <div class="qr-month-header">
            <div class="qr-month-title">📅 ${m.month}</div>
            <span class="badge badge-manager-role" style="font-size:10px">Month ${mIdx+1}</span>
          </div>

          <!-- TARGETS SECTION -->
          <div>
            <div class="qr-section-tag" style="color:var(--a1)">🎯 Planned Targets</div>
            <div id="targetList_${mIdx}">
              ${m.targets.map((tVal, tIdx) => `
                <div class="qr-chip-row">
                  <input type="text" class="qr-chip-input" placeholder="Target objective..."
                    value="${escapeHtml(tVal)}" ${disOnly}
                    onchange="qrSelfReviewState.months[${mIdx}].targets[${tIdx}]=this.value">
                  ${qrIsLocked ? '' : `<button type="button" class="qr-del-btn" onclick="removeSelfReviewTarget(${mIdx}, ${tIdx})" title="Remove">✕</button>`}
                </div>
              `).join('')}
            </div>
            ${qrIsLocked ? '' : `<button type="button" class="qr-add-btn" onclick="addSelfReviewTargetLine(${mIdx})">+ Add Target</button>`}
          </div>

          <!-- CONTRIBUTIONS SECTION -->
          <div>
            <div class="qr-section-tag" style="color:var(--a3)">⚡ Work Contribution</div>
            <div id="contribList_${mIdx}">
              ${m.contributions.map((cVal, cIdx) => `
                <div class="qr-chip-row">
                  <input type="text" class="qr-chip-input" placeholder="Delivered work..."
                    value="${escapeHtml(cVal)}" ${disOnly}
                    onchange="qrSelfReviewState.months[${mIdx}].contributions[${cIdx}]=this.value">
                  ${qrIsLocked ? '' : `<button type="button" class="qr-del-btn" onclick="removeSelfReviewContrib(${mIdx}, ${cIdx})" title="Remove">✕</button>`}
                </div>
              `).join('')}
            </div>
            ${qrIsLocked ? '' : `<button type="button" class="qr-add-btn" onclick="addSelfReviewContribLine(${mIdx})">+ Add Contribution</button>`}
          </div>

          <!-- TOP CONTRIBUTION BREAKDOWN -->
          <div style="background:var(--s2);padding:12px;border-radius:10px;border:1px solid var(--border)">
            <div class="qr-section-tag" style="color:var(--super)">🏆 Top Contribution</div>
            
            <label class="form-label" style="font-size:10px;margin-bottom:3px">Target vs Result</label>
            <textarea class="form-input mb8" style="font-size:11px;height:45px;padding:6px" ${disOnly}
              placeholder="Target: ... \nResult: ..."
              onchange="qrSelfReviewState.months[${mIdx}].topContribution.targetResult=this.value">${escapeHtml(m.topContribution?.targetResult || '')}</textarea>

            <label class="form-label" style="font-size:10px;margin-bottom:3px">Good Practice</label>
            <input type="text" class="form-input mb8" style="font-size:11px;padding:6px" ${disOnly}
              placeholder="Good practice followed..."
              value="${escapeHtml(m.topContribution?.goodPractice || '')}"
              onchange="qrSelfReviewState.months[${mIdx}].topContribution.goodPractice=this.value">

            <label class="form-label" style="font-size:10px;margin-bottom:3px">Lesson Learnt</label>
            <input type="text" class="form-input" style="font-size:11px;padding:6px" ${disOnly}
              placeholder="Key lesson learnt..."
              value="${escapeHtml(m.topContribution?.lessonLearnt || '')}"
              onchange="qrSelfReviewState.months[${mIdx}].topContribution.lessonLearnt=this.value">
          </div>
        </div>
      `).join('')}
    </div>

    <!-- STRATEGIC SUMMARY PANELS -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));gap:20px;margin-bottom:24px">
      <div class="card" style="border-top:4px solid var(--a1)">
        <div class="card-header">
          <div class="card-title">🎯 Goals for Next Quarter</div>
        </div>
        <div class="card-body">
          <textarea class="form-input" style="height:120px;font-size:12px;line-height:1.6" ${disOnly}
            placeholder="Outline planned technical objectives and goals for the upcoming quarter..."
            onchange="qrSelfReviewState.goalsForNextQuarter=this.value">${escapeHtml(qrSelfReviewState.goalsForNextQuarter || '')}</textarea>
        </div>
      </div>

      <div class="card" style="border-top:4px solid var(--a2)">
        <div class="card-header">
          <div class="card-title">📈 Areas of Improvement</div>
        </div>
        <div class="card-body">
          <textarea class="form-input" style="height:120px;font-size:12px;line-height:1.6" ${disOnly}
            placeholder="Identify technical skills, estimation, or domain areas to strengthen..."
            onchange="qrSelfReviewState.areasOfImprovement=this.value">${escapeHtml(qrSelfReviewState.areasOfImprovement || '')}</textarea>
        </div>
      </div>

      <div class="card" style="border-top:4px solid var(--a3)">
        <div class="card-header">
          <div class="card-title">💡 Suggestions (If any)</div>
        </div>
        <div class="card-body">
          <textarea class="form-input" style="height:120px;font-size:12px;line-height:1.6" ${disOnly}
            placeholder="Process enhancements, cross-team collaboration ideas, or feedback..."
            onchange="qrSelfReviewState.suggestions=this.value">${escapeHtml(qrSelfReviewState.suggestions || '')}</textarea>
        </div>
      </div>
    </div>

    <!-- MANAGER FEEDBACK BOX -->
    <div class="card" style="background:linear-gradient(135deg,rgba(79,70,229,.05),transparent);border:1px solid rgba(79,70,229,.3);margin-bottom:24px">
      <div class="card-header" style="border-bottom:1px solid rgba(79,70,229,.2)">
        <div class="card-title" style="color:var(--a1)">🗣️ Manager's Feedback &amp; Direction</div>
      </div>
      <div class="card-body" style="font-size:13px;line-height:1.6;color:var(--text)">
        ${qrSelfReviewState.managerFeedback ? escapeHtml(qrSelfReviewState.managerFeedback) : '<span style="color:var(--t3);font-style:italic">Manager feedback will appear here after evaluation.</span>'}
      </div>
    </div>
  `;
}

function addSelfReviewTargetLine(mIdx) {
  if (qrIsLocked) return;
  qrSelfReviewState.months[mIdx].targets.push('');
  renderSelfReviewStep(document.getElementById('qrStepBody'));
}

function removeSelfReviewTarget(mIdx, tIdx) {
  if (qrIsLocked) return;
  qrSelfReviewState.months[mIdx].targets.splice(tIdx, 1);
  renderSelfReviewStep(document.getElementById('qrStepBody'));
}

function addSelfReviewContribLine(mIdx) {
  if (qrIsLocked) return;
  qrSelfReviewState.months[mIdx].contributions.push('');
  renderSelfReviewStep(document.getElementById('qrStepBody'));
}

function removeSelfReviewContrib(mIdx, cIdx) {
  if (qrIsLocked) return;
  qrSelfReviewState.months[mIdx].contributions.splice(cIdx, 1);
  renderSelfReviewStep(document.getElementById('qrStepBody'));
}

// -----------------------------------------------------------------------
// STEP 2: KPI SELF-ASSESSMENT SCORECARDS
// -----------------------------------------------------------------------
function renderKpiStep(container) {
  const avgSelfKpi = (qrKpiState.reduce((a, k) => a + (k.selfRating || 0), 0) / qrKpiState.length).toFixed(1);

  container.innerHTML = `
    <!-- KPI SUMMARY BAR -->
    <div style="background:var(--s1);border:1px solid var(--border);border-radius:14px;padding:16px 20px;margin-bottom:20px;box-shadow:var(--card-shadow);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div>
        <div style="font-weight:700;font-size:15px;color:var(--text)">Quarterly KPI Performance Assessment</div>
        <div style="font-size:12px;color:var(--t3);margin-top:2px">Evaluate yourself on key delivery and collaboration indicators (1 to 5 Stars).</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;background:var(--s2);padding:6px 14px;border-radius:10px">
        <span style="font-size:12px;font-weight:600;color:var(--t2)">Average KPI Score:</span>
        <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:18px;color:var(--a2)">⭐ ${avgSelfKpi} / 5.0</span>
      </div>
    </div>

    <!-- 6 KPI CARDS GRID -->
    <div class="qr-kpi-grid">
      ${qrKpiState.map((kpi, kIdx) => `
        <div class="qr-kpi-card">
          <div class="qr-kpi-head">
            <div>
              <div style="font-weight:700;font-size:15px;color:var(--text);display:flex;align-items:center;gap:8px">
                <span class="badge badge-admin" style="font-size:11px">KPI ${kIdx+1}</span>
                ${kpi.name}
              </div>
            </div>

            <!-- STAR RATING SELECTOR (1 to 5) -->
            <div style="text-align:right">
              <label style="font-size:10px;font-weight:700;color:var(--t3);display:block;margin-bottom:4px;text-transform:uppercase">Self Rating</label>
              <div class="qr-rating-stars-bar">
                ${[1, 2, 3, 4, 5].map(star => `
                  <button type="button" class="qr-star-btn ${kpi.selfRating>=star?'active':''}" ${qrIsLocked ? 'disabled style="cursor:not-allowed;opacity:.8"' : ''}
                    onclick="setKpiRating(${kIdx}, ${star})" title="${star} Stars">
                    ${star}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- DESCRIPTION GUIDANCE BOX -->
          <div style="background:var(--s2);border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:11px;color:var(--t2);line-height:1.6;white-space:pre-line">
            <strong style="color:var(--text)">Criteria &amp; Definition:</strong><br>${kpi.description}
          </div>

          <!-- MANDATORY EXAMPLE & CHALLENGES -->
          <div style="display:grid;grid-template-columns:1fr;gap:12px">
            <div>
              <label class="form-label" style="font-size:11px">Work Example (Mandatory) *</label>
              <textarea class="form-input" style="height:65px;font-size:11px;line-height:1.5" ${qrIsLocked ? 'disabled' : ''}
                placeholder="Provide concrete work examples demonstrating timeline adherence, initiative, or quality..."
                onchange="qrKpiState[${kIdx}].example=this.value">${escapeHtml(kpi.example || '')}</textarea>
            </div>
            <div>
              <label class="form-label" style="font-size:11px">Challenges &amp; Lessons</label>
              <textarea class="form-input" style="height:55px;font-size:11px;line-height:1.5" ${qrIsLocked ? 'disabled' : ''}
                placeholder="Describe any hurdles encountered and solutions applied..."
                onchange="qrKpiState[${kIdx}].challenges=this.value">${escapeHtml(kpi.challenges || '')}</textarea>
            </div>
          </div>

          ${kpi.managerRating > 0 ? `
            <div style="margin-top:14px;padding:10px 12px;background:rgba(5,150,105,.08);border:1px solid rgba(5,150,105,.2);border-radius:8px;display:flex;justify-content:space-between;align-items:center;font-size:12px">
              <div><strong style="color:var(--a3)">Manager Rating:</strong> ⭐ ${kpi.managerRating} / 5</div>
              <div style="color:var(--t2)"><em>${escapeHtml(kpi.managerComments || 'Good progress')}</em></div>
            </div>
          ` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function setKpiRating(kIdx, rating) {
  if (qrIsLocked) return;
  qrKpiState[kIdx].selfRating = rating;
  renderKpiStep(document.getElementById('qrStepBody'));
}

// -----------------------------------------------------------------------
// STEP 3: SKILL MATRIX (DYNAMIC SCOPE BADGES & SCOPE FILTERING)
// -----------------------------------------------------------------------
function renderSkillMatrixStep(container) {
  const userTeam = allTeams.find(t => t.id === qrSelectedTeamId)?.name || 'Backend & Platform Engineering';
  
  // Extract all unique categories and unique scope tags from loaded skills
  const categories = Array.from(new Set(qrSkillMatrixState.map(s => s.category).filter(Boolean)));
  const allScopes = Array.from(new Set(
    qrSkillMatrixState.flatMap(s => (s.scope || 'General').split(',').map(x => x.trim())).filter(Boolean)
  ));

  // Filter skills by category, scope, and search query
  const filteredSkills = qrSkillMatrixState.filter(s => {
    const matchCat = qrSkillCategoryFilter === 'ALL' || s.category === qrSkillCategoryFilter;
    const sScopeStr = s.scope || 'General';
    const matchScope = qrSkillScopeFilter === 'ALL' || sScopeStr.toLowerCase().includes(qrSkillScopeFilter.toLowerCase());
    const matchSearch = !qrSkillSearchQuery || s.skill.toLowerCase().includes(qrSkillSearchQuery.toLowerCase()) || s.category.toLowerCase().includes(qrSkillSearchQuery.toLowerCase()) || sScopeStr.toLowerCase().includes(qrSkillSearchQuery.toLowerCase());
    return matchCat && matchScope && matchSearch;
  });

  // Calculate statistics
  const totalSkills = qrSkillMatrixState.length;
  const avgRating = totalSkills > 0 ? (qrSkillMatrixState.reduce((a, s) => a + (parseFloat(s.selfRating) || 0), 0) / totalSkills).toFixed(1) : '0.0';
  const trainingReqCount = qrSkillMatrixState.filter(s => s.trainingRequired === 'YES').length;

  container.innerHTML = `
    <!-- TOP STATS METRIC TILES -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:16px;margin-bottom:20px">
      <div class="stat-card" style="padding:14px 18px">
        <div class="stat-accent" style="background:var(--a1)"></div>
        <div class="stat-label">Total Matrix Skills</div>
        <div class="stat-val" style="font-size:26px">${totalSkills}</div>
        <div class="stat-foot">${userTeam}</div>
      </div>
      <div class="stat-card" style="padding:14px 18px">
        <div class="stat-accent" style="background:var(--a2)"></div>
        <div class="stat-label">Average Proficiency</div>
        <div class="stat-val" style="font-size:26px;color:var(--a2)">⭐ ${avgRating}</div>
        <div class="stat-foot">Out of 5.0 scale</div>
      </div>
      <div class="stat-card" style="padding:14px 18px">
        <div class="stat-accent" style="background:var(--a4)"></div>
        <div class="stat-label">Training Needed</div>
        <div class="stat-val" style="font-size:26px;color:var(--a4)">${trainingReqCount}</div>
        <div class="stat-foot">Skills flagged for workshops</div>
      </div>
    </div>

    <!-- FILTER & SEARCH BAR -->
    <div class="card mb20">
      <div class="card-body" style="padding:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px">
          <!-- LIVE SEARCH -->
          <div style="position:relative;flex:1;max-width:340px">
            <input type="text" class="form-input" style="padding:8px 12px 8px 32px;font-size:12px"
              placeholder="🔍 Search skills or scopes (e.g. SEO, Backend, Cloud)..."
              value="${escapeHtml(qrSkillSearchQuery)}"
              oninput="qrSkillSearchQuery=this.value;renderSkillMatrixStep(document.getElementById('qrStepBody'))">
          </div>

          <div style="font-size:12px;color:var(--t3)">
            Showing <strong>${filteredSkills.length}</strong> of ${totalSkills} team skills
          </div>
        </div>

        <!-- CATEGORY FILTER PILLS -->
        <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;margin-bottom:6px">Filter by Category:</div>
        <div class="qr-cat-pill-nav" style="margin-bottom:12px">
          <button type="button" class="qr-cat-pill ${qrSkillCategoryFilter==='ALL'?'active':''}"
            onclick="qrSkillCategoryFilter='ALL';renderSkillMatrixStep(document.getElementById('qrStepBody'))">
            All Categories (${totalSkills})
          </button>
          ${categories.map(cat => {
            const count = qrSkillMatrixState.filter(s => s.category === cat).length;
            return `
              <button type="button" class="qr-cat-pill ${qrSkillCategoryFilter===cat?'active':''}"
                onclick="qrSkillCategoryFilter='${cat}';renderSkillMatrixStep(document.getElementById('qrStepBody'))">
                ${cat} (${count})
              </button>
            `;
          }).join('')}
        </div>

        <!-- DYNAMIC SCOPE / DOMAIN TRACK FILTER PILLS -->
        ${allScopes.length > 0 ? `
          <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;margin-bottom:6px">Filter by Team Scope / Domain:</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">
            <button type="button" class="qr-scope-chip ${qrSkillScopeFilter==='ALL'?'active':''}"
              onclick="qrSkillScopeFilter='ALL';renderSkillMatrixStep(document.getElementById('qrStepBody'))">
              All Scopes
            </button>
            ${allScopes.map(sc => `
              <button type="button" class="qr-scope-chip ${qrSkillScopeFilter===sc?'active':''}"
                onclick="qrSkillScopeFilter='${sc}';renderSkillMatrixStep(document.getElementById('qrStepBody'))">
                🏷️ ${sc}
              </button>
            `).join('')}
          </div>
        ` : ''}

        <!-- SKILL MATRIX DATA TABLE -->
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr style="background:var(--s2)">
                <th style="width:200px">Skill Name</th>
                <th style="width:130px">Category</th>
                <th style="width:180px">Scope / Domain</th>
                <th style="width:140px;text-align:center">Self Rating (0 - 5)</th>
                <th>Comments</th>
                <th style="width:130px;text-align:center">Training Required</th>
              </tr>
            </thead>
            <tbody>
              ${filteredSkills.map((s) => {
                const globalIdx = qrSkillMatrixState.findIndex(x => x.skill === s.skill && x.category === s.category);
                const scopeParts = (s.scope || 'General').split(',').map(x => x.trim()).filter(Boolean);

                return `
                  <tr>
                    <td style="font-weight:700;color:var(--text)">${s.skill}</td>
                    <td><span class="badge badge-admin" style="font-size:10px">${s.category}</span></td>
                    <td>
                      <div style="display:flex;gap:4px;flex-wrap:wrap">
                        ${scopeParts.map(sp => `<span class="badge-scope ${getScopeClass(sp)}">${sp}</span>`).join('')}
                      </div>
                    </td>
                    <td style="text-align:center">
                      <select class="form-input" style="padding:4px 8px;font-size:12px;font-weight:700;height:auto;width:75px;margin:0 auto" ${qrIsLocked ? 'disabled' : ''}
                        onchange="qrSkillMatrixState[${globalIdx}].selfRating=parseFloat(this.value);renderSkillMatrixStep(document.getElementById('qrStepBody'))">
                        ${[0, 1, 2, 3, 3.5, 4, 4.5, 5].map(r => `
                          <option value="${r}" ${parseFloat(s.selfRating)===r?'selected':''}>⭐ ${r}</option>
                        `).join('')}
                      </select>
                    </td>
                    <td>
                      <input type="text" class="form-input" style="font-size:11px;padding:5px 10px" ${qrIsLocked ? 'disabled' : ''}
                        placeholder="Optional comment / proficiency details..."
                        value="${escapeHtml(s.comments || '')}"
                        onchange="qrSkillMatrixState[${globalIdx}].comments=this.value">
                    </td>
                    <td style="text-align:center">
                      <button type="button" class="btn btn-sm ${s.trainingRequired==='YES'?'btn-danger':'btn-ghost'}" ${qrIsLocked ? 'disabled' : ''}
                        style="font-size:11px;padding:4px 12px;border-radius:20px;font-weight:700"
                        onclick="toggleTrainingRequired(${globalIdx})">
                        ${s.trainingRequired==='YES'?'YES ⚠️':'NO ✓'}
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function toggleTrainingRequired(idx) {
  if (qrIsLocked) return;
  qrSkillMatrixState[idx].trainingRequired = qrSkillMatrixState[idx].trainingRequired === 'YES' ? 'NO' : 'YES';
  renderSkillMatrixStep(document.getElementById('qrStepBody'));
}

async function saveQrForm(isDraft) {
  if (qrIsLocked) {
    return toast('🔒 This quarterly assessment is already submitted and locked. Ask Super Admin or HR to unlock it.', 'warn');
  }

  if (!isDraft) {
    const ok = confirm(
      `Submit your ${qrSelectedQuarter} ${qrSelectedYear} Quarterly Assessment?\n\nOnce submitted, this quarter will be locked for editing. Only Super Admin or HR can unlock it for resubmission.`
    );
    if (!ok) return;
  }

  try {
    toast(isDraft ? 'Saving draft...' : 'Submitting & locking quarterly assessment...', 'info');

    const kpiAvg = qrKpiState.reduce((acc, k) => acc + (k.selfRating || 0), 0) / qrKpiState.length;
    const skillAvg = qrSkillMatrixState.reduce((acc, s) => acc + (s.selfRating || 0), 0) / (qrSkillMatrixState.length || 1);
    const overallScore = ((kpiAvg + skillAvg) / 2).toFixed(2);

    const payload = {
      quarter: qrSelectedQuarter,
      year: qrSelectedYear,
      team_id: qrSelectedTeamId,
      self_review_data: qrSelfReviewState,
      kpi_data: qrKpiState,
      skill_matrix_data: qrSkillMatrixState,
      overall_score: parseFloat(overallScore),
      status: isDraft ? 'draft' : 'submitted'
    };

    const res = await API.saveQuarterlyReview(payload);
    qrLoadedReviewId = res.id;
    qrLoadedReviewStatus = res.status || (isDraft ? 'draft' : 'submitted');
    qrIsLocked = res.is_locked !== undefined ? Boolean(res.is_locked) : !isDraft;

    toast(
      isDraft
        ? 'Draft saved successfully! You can continue editing before submitting.'
        : 'Quarterly Assessment submitted & locked! 🔒 Only Super Admin or HR can unlock it for changes.',
      'success'
    );
    renderQrFormView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast('Error saving review: ' + err.message, 'err');
  }
}

// ═══════════════════════════════════════════════════════════════════════
// HISTORICAL SUBMISSIONS ARCHIVE
// ═══════════════════════════════════════════════════════════════════════
async function renderQrArchiveView(container) {
  container.innerHTML = `<div class="loading"><div class="spinner"></div> Loading historical submissions...</div>`;

  try {
    const list = await API.getQuarterlyReviews({ employee_id: currentProfile.id });

    if (!list || list.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;padding:50px 20px">
          <div style="font-size:42px;margin-bottom:12px">🗂️</div>
          <div style="font-weight:700;font-size:18px;color:var(--text)">No Saved Quarterly Submissions Found</div>
          <p style="font-size:13px;color:var(--t3);margin:6px 0 16px 0">Submit your active review to view and review historical quarters here.</p>
          <button class="btn btn-primary" style="width:auto;padding:10px 24px" onclick="switchQrTab('form')">Go to Active Form →</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">🗂️ Historical Submissions Archive (${list.length})</div>
          <div class="card-sub">All past quarterly feedback forms persisted in one place</div>
        </div>
        <div class="card-body" style="padding:0">
          <table class="data-table">
            <thead>
              <tr style="background:var(--s2)">
                <th>Quarter</th>
                <th>Year</th>
                <th>Status</th>
                <th>Lock State</th>
                <th>Overall Rating</th>
                <th>Submitted On</th>
                <th style="text-align:right">Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(r => {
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
                return `
                <tr>
                  <td style="font-weight:700;color:var(--text)">${escapeHtml(r.quarter)}</td>
                  <td>${r.year}</td>
                  <td>
                    <span class="badge ${r.status==='reviewed'?'badge-peer':'badge-manager'}">
                      ${statusLabel}
                    </span>
                  </td>
                  <td>${lockBadge}</td>
                  <td style="font-weight:800;color:var(--a2)">⭐ ${r.overall_score || '0.0'} / 5.0</td>
                  <td style="font-size:12px;color:var(--t3)">${new Date(r.created_at).toLocaleDateString()}</td>
                  <td style="text-align:right">
                    <div style="display:flex;gap:6px;justify-content:flex-end">
                      ${!locked ? `<button class="btn btn-primary btn-sm" onclick="openQuarterInForm('${escapeHtml(r.quarter)}', ${r.year})">✏️ Edit &amp; Submit</button>` : ''}
                      <button class="btn btn-ghost btn-sm" onclick="openReviewModal('${r.id}')">👁️ View Full Form</button>
                    </div>
                  </td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="card" style="color:var(--a4)">Error loading history: ${err.message}</div>`;
  }
}

// ═══════════════════════════════════════════════════════════════════════
// TEAM MEMBER REVIEWS (MANAGER WORKFLOW)
// ═══════════════════════════════════════════════════════════════════════
async function renderQrTeamReviewsView(container) {
  container.innerHTML = `<div class="loading"><div class="spinner"></div> Loading team reviews...</div>`;

  try {
    const rawList = await API.getQuarterlyReviews({});
    const users = await API.getUsers();
    const userMap = {};
    users.forEach(u => userMap[u.id] = u);

    const canManageLock = canSeeAll(); // Strictly Super Admin & HR only
    const availableYears = Array.from(new Set(rawList.map(r => String(r.year)))).sort((a, b) => Number(b) - Number(a));

    const list = rawList.filter(r => {
      const matchQ = qrTeamFilterQuarter === 'ALL' || getQuarterIndexFromLabel(r.quarter) === getQuarterIndexFromLabel(qrTeamFilterQuarter);
      const matchY = qrTeamFilterYear === 'ALL' || String(r.year) === String(qrTeamFilterYear);
      return matchQ && matchY;
    });

    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px">
          <div>
            <div class="card-title">👥 ${canManageLock ? 'All Quarterly Submissions &amp; Lock Control' : 'Team Member Quarterly Feedback Submissions'} (${list.length})</div>
            <div class="card-sub">
              ${canManageLock
                ? 'Super Admin &amp; HR oversight — review submissions, evaluate scores, or unlock a locked quarter so a user can refill it'
                : 'Review employee quarterly submissions and input manager evaluation scores'}
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <select class="form-input" style="padding:5px 10px;font-size:12px;height:auto;width:auto"
              onchange="qrTeamFilterQuarter=this.value;renderQrTeamReviewsView(document.getElementById('qrContentArea'))">
              <option value="ALL" ${qrTeamFilterQuarter==='ALL'?'selected':''}>All Quarters</option>
              ${QR_QUARTER_OPTIONS.map(qOpt => `<option value="${qOpt}" ${qrTeamFilterQuarter===qOpt?'selected':''}>${qOpt}</option>`).join('')}
            </select>
            <select class="form-input" style="padding:5px 10px;font-size:12px;height:auto;width:auto"
              onchange="qrTeamFilterYear=this.value;renderQrTeamReviewsView(document.getElementById('qrContentArea'))">
              <option value="ALL" ${qrTeamFilterYear==='ALL'?'selected':''}>All Years</option>
              ${availableYears.map(y => `<option value="${y}" ${qrTeamFilterYear===y?'selected':''}>${y}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="card-body" style="padding:0">
          ${list.length === 0 ? `
            <div style="text-align:center;padding:50px 20px">
              <div style="font-size:42px;margin-bottom:12px">👥</div>
              <div style="font-weight:700;font-size:18px;color:var(--text)">No Submissions Found</div>
              <p style="font-size:13px;color:var(--t3);margin-top:6px">Submitted quarterly assessments matching your filters will appear here.</p>
            </div>
          ` : `
          <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr style="background:var(--s2)">
                <th>Employee</th>
                <th>Role / Dept</th>
                <th>Cycle</th>
                <th>Review Status</th>
                <th>Lock State</th>
                <th>Self Rating Avg</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(r => {
                const emp = userMap[r.employee_id] || { full_name: 'User (' + r.employee_id + ')', role: 'employee', department: '—' };
                const locked = r.is_locked !== undefined ? Boolean(r.is_locked) : (r.status !== 'draft' && r.status !== 'unlocked');
                const statusBadge = r.status === 'reviewed'
                  ? '<span class="badge badge-peer">Manager Reviewed</span>'
                  : r.status === 'unlocked'
                    ? '<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3)">Unlocked for Refill</span>'
                    : r.status === 'draft'
                      ? '<span class="badge" style="background:rgba(100,116,139,.12);color:var(--t2)">Draft</span>'
                      : '<span class="badge badge-hr">Pending Evaluation</span>';
                const lockBadge = r.status === 'draft'
                  ? '<span class="badge" style="background:rgba(100,116,139,.12);color:var(--t2)">📝 Draft</span>'
                  : locked
                    ? '<span class="badge" style="background:rgba(220,38,38,.12);color:var(--a4)">🔒 Locked</span>'
                    : '<span class="badge" style="background:rgba(5,150,105,.12);color:var(--a3)">🔓 Unlocked</span>';

                return `
                  <tr>
                    <td>
                      <div style="font-weight:700;color:var(--text)">${escapeHtml(emp.full_name)}</div>
                      <div style="font-size:11px;color:var(--t3)">${escapeHtml(emp.email || '')}</div>
                    </td>
                    <td style="font-size:12px;color:var(--t2)">
                      <span class="badge badge-${emp.role || 'employee'}" style="font-size:10px">${roleLabel(emp.role || 'employee')}</span>
                      <div style="font-size:11px;color:var(--t3);margin-top:2px">${escapeHtml(emp.department || '—')}</div>
                    </td>
                    <td style="font-weight:600">${escapeHtml(r.quarter)} ${r.year}</td>
                    <td>${statusBadge}</td>
                    <td>${lockBadge}</td>
                    <td style="font-weight:800;color:var(--a2)">⭐ ${r.overall_score || '0.0'}</td>
                    <td style="text-align:right">
                      <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">
                        <button class="btn btn-ghost btn-sm" onclick="openReviewModal('${r.id}')">👁️ View</button>
                        <button class="btn btn-primary btn-sm" onclick="openManagerReviewModal('${r.id}')">
                          ✏️ Evaluate
                        </button>
                        ${canManageLock && r.status !== 'draft' ? (
                          locked
                            ? `<button class="btn btn-sm" style="background:rgba(245,158,11,.15);color:var(--a2);border:1px solid rgba(245,158,11,.35);font-weight:700"
                                data-emp="${escapeHtml(emp.full_name)}" data-quarter="${escapeHtml(r.quarter)}"
                                onclick="toggleQuarterlyReviewLock('${r.id}', false, this.dataset.emp, this.dataset.quarter, ${r.year})">
                                🔓 Unlock
                              </button>`
                            : `<button class="btn btn-ghost btn-sm" style="color:var(--a4);border:1px solid rgba(220,38,38,.3)"
                                data-emp="${escapeHtml(emp.full_name)}" data-quarter="${escapeHtml(r.quarter)}"
                                onclick="toggleQuarterlyReviewLock('${r.id}', true, this.dataset.emp, this.dataset.quarter, ${r.year})">
                                🔒 Lock
                              </button>`
                        ) : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
          </div>
          `}
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="card" style="color:var(--a4)">Error loading team reviews: ${err.message}</div>`;
  }
}

async function toggleQuarterlyReviewLock(reviewId, shouldLock, empName, quarter, year) {
  const actionMsg = shouldLock
    ? `Re-lock ${empName}'s ${quarter} ${year} assessment? They will no longer be able to edit it.`
    : `Unlock ${empName}'s ${quarter} ${year} assessment so they can edit and fill it again?\n\nOnce they resubmit, it will lock automatically.`;

  if (!confirm(actionMsg)) return;

  try {
    await API.setQuarterlyReviewLock(reviewId, shouldLock);
    toast(
      shouldLock
        ? `🔒 Re-locked ${empName}'s ${quarter} ${year} assessment.`
        : `🔓 Unlocked ${empName}'s ${quarter} ${year} assessment — they can now refill and resubmit.`,
      'success'
    );
    // Refresh current user's form state if they toggled their own review
    await loadQuarterlyFeedbackData();
    renderQrTeamReviewsView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast('Error updating lock status: ' + err.message, 'err');
  }
}

// ═══════════════════════════════════════════════════════════════════════
// TEMPLATE CUSTOMIZER (SUPER ADMIN DYNAMIC SCOPE BUILDER)
// ═══════════════════════════════════════════════════════════════════════
async function renderQrTemplateBuilderView(container) {
  if (currentProfile?.role !== 'super_admin') {
    container.innerHTML = `
      <div class="card" style="text-align:center;padding:40px">
        <div style="font-size:36px;margin-bottom:8px">🔒</div>
        <div style="font-weight:700;font-size:16px;color:var(--a4)">Super Admin Access Required</div>
        <p style="font-size:13px;color:var(--t3);margin-top:4px">Only a Super Admin has permissions to add, edit, or remove matrix skills.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `<div class="loading"><div class="spinner"></div> Loading template customizer...</div>`;

  try {
    const templates = await API.getSkillTemplates(qrSelectedTeamId);
    const teams = allTeams.length ? allTeams : MOCK_TEAMS;
    const currentTeam = teams.find(t => t.id === qrSelectedTeamId);
    const presetScopes = TEAM_PRESET_SCOPES[qrSelectedTeamId] || ['General', 'Core', 'Specialized', 'Operations'];

    container.innerHTML = `
      <div class="card mb20">
        <div class="card-header" style="flex-wrap:wrap;gap:12px">
          <div>
            <div class="card-title" style="display:flex;align-items:center;gap:8px">
              <span>⚙️ Master Skill Matrix &amp; Team Scope Customizer</span>
              <span class="badge badge-super_admin" style="font-size:10px">Super Admin Exclusive</span>
            </div>
            <div class="card-sub">Configure skills, categories, and flexible domain/scopes for each team</div>
          </div>

          <div style="display:flex;align-items:center;gap:8px">
            <label style="font-size:12px;font-weight:700">Team:</label>
            <select class="form-input" style="padding:6px 12px;font-size:12px;height:auto;width:auto" onchange="qrSelectedTeamId=this.value;renderQrTemplateBuilderView(document.getElementById('qrContentArea'))">
              ${teams.map(t => `<option value="${t.id}" ${qrSelectedTeamId===t.id?'selected':''}>${t.name} (${t.department||'General'})</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="card-body">
          <!-- ADD NEW SKILL FORM WITH DYNAMIC SCOPE SELECTOR -->
          <div style="background:var(--s2);padding:18px;border-radius:14px;margin-bottom:24px;border:1px solid var(--border)">
            <div style="font-weight:700;font-size:14px;margin-bottom:12px;color:var(--text);display:flex;align-items:center;gap:6px">
              <span>+ Add Skill for Team: <strong>${currentTeam?.name || 'Selected Team'}</strong></span>
            </div>
            
            <div style="display:grid;grid-template-columns:1fr 1.5fr 1.8fr auto;gap:12px;align-items:end">
              <div>
                <label class="form-label" style="font-size:11px">Category</label>
                <input type="text" id="newSkillCat" class="form-input" style="padding:7px 10px;font-size:12px" placeholder="e.g. Topics, Tools, Channels..." list="categoryList">
                <datalist id="categoryList">
                  <option value="Topics">
                  <option value="Framework">
                  <option value="Language">
                  <option value="Tools">
                  <option value="Database">
                  <option value="Networking">
                  <option value="Container">
                  <option value="AI Tools">
                  <option value="Channels">
                  <option value="Analytics">
                  <option value="Operations">
                  <option value="Design">
                </datalist>
              </div>

              <div>
                <label class="form-label" style="font-size:11px">Skill Name</label>
                <input type="text" id="newSkillName" class="form-input" style="padding:7px 10px;font-size:12px" placeholder="e.g. TimescaleDB, SEO, Figma...">
              </div>

              <div>
                <label class="form-label" style="font-size:11px">Team Scope / Track Tags</label>
                <input type="text" id="newSkillScope" class="form-input" style="padding:7px 10px;font-size:12px"
                  placeholder="e.g. Backend, Frontend, or SEO..." value="${presetScopes[0] || 'General'}">
              </div>

              <button class="btn btn-primary" style="padding:8px 18px;height:38px" onclick="addCustomSkillTemplate()">+ Add Skill</button>
            </div>

            <!-- QUICK SCOPE PRESET CHIPS -->
            <div style="margin-top:10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span style="font-size:10px;font-weight:700;color:var(--t3);text-transform:uppercase">Quick Preset Scopes:</span>
              ${presetScopes.map(ps => `
                <button type="button" class="btn btn-ghost btn-sm" style="font-size:10px;padding:2px 8px;border-radius:12px"
                  onclick="appendScopeToInput('newSkillScope', '${ps}')">
                  + ${ps}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- SKILLS TABLE -->
          <table class="data-table">
            <thead>
              <tr style="background:var(--s2)">
                <th>Category</th>
                <th>Skill Name</th>
                <th>Scope / Domain Tags</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${templates.map(st => {
                const scopeParts = (st.scope || (st.is_backend && st.is_frontend ? 'Backend, Frontend' : st.is_backend ? 'Backend' : st.is_frontend ? 'Frontend' : 'General')).split(',').map(x => x.trim()).filter(Boolean);
                return `
                  <tr>
                    <td><span class="badge badge-admin" style="font-size:11px">${st.category}</span></td>
                    <td style="font-weight:700;color:var(--text)">${st.skill_name}</td>
                    <td>
                      <div style="display:flex;gap:4px;flex-wrap:wrap">
                        ${scopeParts.map(sp => `<span class="badge-scope ${getScopeClass(sp)}">${sp}</span>`).join('')}
                      </div>
                    </td>
                    <td style="text-align:right">
                      <div style="display:flex;gap:6px;justify-content:flex-end">
                        <button class="btn btn-ghost btn-sm" onclick="openEditSkillModal('${st.id}', '${escapeHtml(st.skill_name)}', '${st.category}', '${escapeHtml(st.scope || scopeParts.join(', '))}')">
                          ✏️ Edit
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="deleteCustomSkillTemplate('${st.id}')">
                          🗑️ Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="card" style="color:var(--a4)">Error: ${err.message}</div>`;
  }
}

function appendScopeToInput(inputId, tag) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const current = el.value.trim();
  if (!current) {
    el.value = tag;
  } else if (!current.includes(tag)) {
    el.value = current + ', ' + tag;
  }
}

async function addCustomSkillTemplate() {
  const cat = v('newSkillCat');
  const name = v('newSkillName');
  const scope = v('newSkillScope') || 'General';

  if (!name || !cat) return toast('Please enter skill name and category', 'warn');

  try {
    await API.addSkillTemplate({
      team_id: qrSelectedTeamId,
      category: cat,
      skill_name: name,
      scope: scope
    });
    toast('New skill added to team template!', 'success');
    renderQrTemplateBuilderView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

function openEditSkillModal(id, skillName, category, scope) {
  const presetScopes = TEAM_PRESET_SCOPES[qrSelectedTeamId] || ['General', 'Core', 'Specialized', 'Operations'];

  document.getElementById('modalTitle').textContent = `✏️ Edit Skill: ${skillName}`;
  document.getElementById('modalSub').textContent = `Super Admin Team Scope & Template Management`;
  document.getElementById('modalBody').innerHTML = `
    <div class="form-group mb16">
      <label class="form-label">Category</label>
      <input type="text" id="editSkillCat" class="form-input" value="${category}" list="categoryList">
    </div>
    <div class="form-group mb16">
      <label class="form-label">Skill Name</label>
      <input type="text" id="editSkillName" class="form-input" value="${skillName}">
    </div>
    <div class="form-group mb16">
      <label class="form-label">Scope / Domain Track Tags (comma-separated)</label>
      <input type="text" id="editSkillScope" class="form-input" value="${scope}">
      
      <!-- PRESET TAGS QUICK CLICK -->
      <div style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span style="font-size:10px;font-weight:700;color:var(--t3);text-transform:uppercase">Presets:</span>
        ${presetScopes.map(ps => `
          <button type="button" class="btn btn-ghost btn-sm" style="font-size:10px;padding:2px 8px;border-radius:12px"
            onclick="appendScopeToInput('editSkillScope', '${ps}')">
            + ${ps}
          </button>
        `).join('')}
      </div>
    </div>
    <div style="margin-top:20px">
      <button class="btn btn-primary" onclick="saveEditedSkill('${id}')">Save Changes ✓</button>
    </div>
  `;
  openModal();
}

async function saveEditedSkill(id) {
  const cat = v('editSkillCat');
  const name = v('editSkillName');
  const scope = v('editSkillScope') || 'General';

  if (!name || !cat) return toast('Skill name and category cannot be empty', 'warn');

  try {
    await API.updateSkillTemplate(id, {
      category: cat,
      skill_name: name,
      scope: scope,
      team_id: qrSelectedTeamId
    });
    closeModal();
    toast('Skill successfully updated!', 'success');
    renderQrTemplateBuilderView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function deleteCustomSkillTemplate(id) {
  if (!confirm('Are you sure you want to remove this skill from the master template?')) return;
  try {
    await API.deleteSkillTemplate(id);
    toast('Skill removed from template', 'info');
    renderQrTemplateBuilderView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ═══════════════════════════════════════════════════════════════════════
// MODAL POPUPS FOR VIEWING & MANAGER EVALUATION
// ═══════════════════════════════════════════════════════════════════════
async function openReviewModal(reviewId) {
  try {
    const rev = await API.getQuarterlyReviewById(reviewId);
    const selfData = typeof rev.self_review_data === 'string' ? JSON.parse(rev.self_review_data) : rev.self_review_data;
    const kpiData = typeof rev.kpi_data === 'string' ? JSON.parse(rev.kpi_data) : rev.kpi_data;
    const skillData = typeof rev.skill_matrix_data === 'string' ? JSON.parse(rev.skill_matrix_data) : rev.skill_matrix_data;

    document.getElementById('modalTitle').textContent = `📄 Quarterly Review — ${rev.quarter} ${rev.year}`;
    document.getElementById('modalSub').textContent = `Overall Score: ⭐ ${rev.overall_score || '4.5'} / 5.0 • Status: ${rev.status}`;
    document.getElementById('modalBody').innerHTML = `
      <div style="max-height:70vh;overflow-y:auto;padding-right:6px">
        <h4 style="margin:0 0 8px 0;color:var(--a1)">1. Goals &amp; Improvements</h4>
        <div style="background:var(--s2);padding:12px;border-radius:10px;font-size:12px;line-height:1.6" class="mb16">
          <strong>Next Quarter Goals:</strong><br>${escapeHtml(selfData.goalsForNextQuarter || 'N/A')}<br><br>
          <strong>Areas of Improvement:</strong><br>${escapeHtml(selfData.areasOfImprovement || 'N/A')}<br><br>
          <strong>Suggestions:</strong><br>${escapeHtml(selfData.suggestions || 'N/A')}
        </div>

        <h4 style="margin:0 0 8px 0;color:var(--a1)">2. KPI Self Ratings</h4>
        <div class="mb16">
          ${kpiData.map(k => `
            <div style="margin-bottom:8px;padding:10px;background:var(--s1);border-radius:8px;border:1px solid var(--border);font-size:12px">
              <div style="display:flex;justify-content:space-between;font-weight:700">
                <span>${k.name}</span>
                <span style="color:var(--a2)">⭐ ${k.selfRating} / 5</span>
              </div>
              <div style="font-size:11px;color:var(--t2);margin-top:4px"><em>Example:</em> ${escapeHtml(k.example || 'None')}</div>
              ${k.managerRating > 0 ? `<div style="color:var(--a3);font-size:11px;margin-top:4px"><strong>Manager Score:</strong> ⭐ ${k.managerRating} / 5 — ${escapeHtml(k.managerComments)}</div>` : ''}
            </div>
          `).join('')}
        </div>

        <h4 style="margin:0 0 8px 0;color:var(--a1)">3. Skill Matrix Proficiency</h4>
        <div style="max-height:220px;overflow-y:auto">
          <table class="data-table" style="font-size:11px">
            <thead>
              <tr style="background:var(--s2)"><th>Skill</th><th>Scope</th><th>Rating</th><th>Training</th></tr>
            </thead>
            <tbody>
              ${skillData.map(s => `
                <tr>
                  <td style="font-weight:600">${s.skill}</td>
                  <td><span class="badge-scope ${getScopeClass(s.scope)}">${s.scope || 'General'}</span></td>
                  <td>⭐ ${s.selfRating}</td>
                  <td>${s.trainingRequired==='YES'?'<span style="color:var(--a4);font-weight:700">YES</span>':'NO'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    openModal();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function openManagerReviewModal(reviewId) {
  try {
    const rev = await API.getQuarterlyReviewById(reviewId);
    const selfData = typeof rev.self_review_data === 'string' ? JSON.parse(rev.self_review_data) : rev.self_review_data;
    const kpiData = typeof rev.kpi_data === 'string' ? JSON.parse(rev.kpi_data) : rev.kpi_data;
    const skillData = typeof rev.skill_matrix_data === 'string' ? JSON.parse(rev.skill_matrix_data) : rev.skill_matrix_data;

    document.getElementById('modalTitle').textContent = `✏️ Manager Evaluation & Ratings`;
    document.getElementById('modalSub').textContent = `Quarter: ${rev.quarter} ${rev.year}`;
    document.getElementById('modalBody').innerHTML = `
      <div style="max-height:70vh;overflow-y:auto;padding-right:6px">
        <div class="form-group mb16">
          <label class="form-label">Manager Feedback for Self Review Sheet</label>
          <textarea id="mgrFbText" class="form-input" style="height:80px">${escapeHtml(selfData.managerFeedback || '')}</textarea>
        </div>

        <h4 style="margin:16px 0 10px 0;color:var(--a1)">Score Employee KPIs (1 to 5 Stars)</h4>
        ${kpiData.map((k, idx) => `
          <div style="background:var(--s2);padding:12px;border-radius:10px;margin-bottom:10px" id="mgrKpiBox_${idx}">
            <div style="font-weight:700;font-size:12px;margin-bottom:6px;display:flex;justify-content:space-between">
              <span>${k.name}</span>
              <span style="color:var(--t3);font-size:11px">Employee Score: ⭐ ${k.selfRating}</span>
            </div>
            <div style="display:grid;grid-template-columns:110px 1fr;gap:10px">
              <select id="mgrKpiScore_${idx}" class="form-input" style="padding:4px 8px;font-size:12px;height:auto">
                ${[1, 2, 3, 4, 4.5, 5].map(r => `<option value="${r}" ${k.managerRating===r?'selected':''}>⭐ ${r} Stars</option>`).join('')}
              </select>
              <input type="text" id="mgrKpiComm_${idx}" class="form-input" style="padding:4px 8px;font-size:12px"
                placeholder="Manager assessment comment..." value="${escapeHtml(k.managerComments || '')}">
            </div>
          </div>
        `).join('')}

        <div style="margin-top:20px">
          <button class="btn btn-primary" style="width:100%" onclick="submitManagerEvaluation('${rev.id}')">
            Submit Manager Evaluation ✓
          </button>
        </div>
      </div>
    `;

    openModal();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function submitManagerEvaluation(reviewId) {
  try {
    const rev = await API.getQuarterlyReviewById(reviewId);
    const kpiData = typeof rev.kpi_data === 'string' ? JSON.parse(rev.kpi_data) : rev.kpi_data;
    const skillData = typeof rev.skill_matrix_data === 'string' ? JSON.parse(rev.skill_matrix_data) : rev.skill_matrix_data;

    kpiData.forEach((k, idx) => {
      const scoreEl = document.getElementById(`mgrKpiScore_${idx}`);
      const commEl = document.getElementById(`mgrKpiComm_${idx}`);
      if (scoreEl) k.managerRating = parseFloat(scoreEl.value);
      if (commEl) k.managerComments = commEl.value;
    });

    const mgrFeedback = v('mgrFbText');

    await API.submitManagerReview(reviewId, {
      kpi_data: kpiData,
      skill_matrix_data: skillData,
      manager_feedback: mgrFeedback,
      overall_score: 4.8
    });

    closeModal();
    toast('Manager evaluation submitted successfully!', 'success');
    renderQrTeamReviewsView(document.getElementById('qrContentArea'));
  } catch (err) {
    toast(err.message, 'error');
  }
}
