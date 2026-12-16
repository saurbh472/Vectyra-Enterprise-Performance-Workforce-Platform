// ═══════════════════════════════════════════════════════════════════════
// VIEW: REAL-TIME 3D EXECUTIVE PERFORMANCE ANALYTICS
// 100% Live PostgreSQL Data — Zero Hardcoded/Fake Fallback Numbers
// ═══════════════════════════════════════════════════════════════════════

function getAnalyticsCurrentQuarter() {
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3) + 1;
  return `Q${q} ${now.getFullYear()}`;
}

function extractQuarterYear(quarterStr, yearVal) {
  const m = String(quarterStr || '').match(/Q([1-4])/i);
  const y = yearVal ? parseInt(yearVal, 10) : (String(quarterStr || '').match(/\b(20\d{2})\b/) ? parseInt(RegExp.$1, 10) : null);
  return { q: m ? `Q${m[1]}` : null, year: y };
}

function dateMatchesQuarterFilter(isoDate, filterQuarter) {
  if (filterQuarter === 'all' || !isoDate) return true;
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return true;
  const q = `Q${Math.floor(d.getMonth() / 3) + 1}`;
  const y = d.getFullYear();
  return `${q} ${y}` === filterQuarter;
}

function recordMatchesQuarterFilter(quarterStr, yearVal, filterQuarter) {
  if (filterQuarter === 'all') return true;
  const parsed = extractQuarterYear(quarterStr, yearVal);
  if (!parsed.q || !parsed.year) return false;
  return `${parsed.q} ${parsed.year}` === filterQuarter;
}

let analyticsFilter = {
  department: 'all',
  quarter: 'all', // Default to All Time so all live DB records show immediately; user can filter to any quarter
  teamId: 'all'
};

let an3dBarMetric = 'score'; // 'score' | 'velocity' | 'completion'
let an3dAutoRotate = true;
let an3dRafId = null;

async function pageAnalytics() {
  if (!canSeeAll()) return accessDenied();
  if (an3dRafId) {
    cancelAnimationFrame(an3dRafId);
    an3dRafId = null;
  }

  const main = document.getElementById('pageContent');
  main.innerHTML = `<div class="loading"><div class="spinner"></div> Loading Real-Time Executive Analytics…</div>`;

  await loadMeta();

  // Fetch strictly live data from PostgreSQL APIs (only use mocks when explicitly in Demo Mode)
  let feedbackData = [];
  let roadmaps = [];
  let quarterlyReviews = [];

  if (isDemo) {
    feedbackData = typeof MOCK_FEEDBACK !== 'undefined' ? [...MOCK_FEEDBACK] : [];
    roadmaps = typeof MOCK_ROADMAPS !== 'undefined' ? [...MOCK_ROADMAPS] : [];
  } else {
    const [fbRes, rmRes, qrRes] = await Promise.all([
      API.getFeedback().catch(() => []),
      API.getRoadmaps().catch(() => []),
      API.getQuarterlyReviews({}).catch(() => [])
    ]);
    feedbackData = Array.isArray(fbRes) ? fbRes : [];
    roadmaps = Array.isArray(rmRes) ? rmRes : [];
    quarterlyReviews = Array.isArray(qrRes) ? qrRes : [];
  }

  renderAnalyticsDashboard(feedbackData, roadmaps, quarterlyReviews);
}

function updateAnalyticsFilter(key, value) {
  analyticsFilter[key] = value;
  pageAnalytics();
}

function renderAnalyticsDashboard(rawFeedback, rawRoadmaps, rawQuarterlyReviews) {
  const main = document.getElementById('pageContent');
  const curQLabel = getAnalyticsCurrentQuarter();
  const curYear = new Date().getFullYear();

  // 1. Apply Quarter Filter (real filtering)
  let feedback = rawFeedback.filter(f => dateMatchesQuarterFilter(f.created_at, analyticsFilter.quarter));
  let rmList = rawRoadmaps.filter(r => recordMatchesQuarterFilter(r.quarter, r.year, analyticsFilter.quarter));
  let qrList = rawQuarterlyReviews.filter(qr => recordMatchesQuarterFilter(qr.quarter, qr.year, analyticsFilter.quarter));

  // 2. Apply Department Filter (real filtering)
  let filteredUsers = [...allUsers];
  let filteredTeams = [...allTeams];

  if (analyticsFilter.department !== 'all') {
    filteredUsers = allUsers.filter(u => u.department === analyticsFilter.department);
    filteredTeams = allTeams.filter(t => t.department === analyticsFilter.department);
    const deptTeamIds = filteredTeams.map(t => t.id);
    const deptUserIds = new Set(filteredUsers.map(u => u.id));

    feedback = feedback.filter(f => deptUserIds.has(f.receiver_id) || deptUserIds.has(f.giver_id));
    rmList = rmList.filter(r => deptTeamIds.includes(r.team_id));
    qrList = qrList.filter(qr => deptUserIds.has(qr.employee_id));
  }

  // 3. Real Aggregate Metrics (Zero Fake Fallbacks)
  const fbRatings = feedback
    .map(r => Number(r.rating || r.score || 0))
    .filter(v => v > 0);
  const qrScores = qrList
    .filter(r => r.status !== 'draft')
    .map(r => Number(r.overall_score || 0))
    .filter(v => v > 0);
  const allRealScores = [...fbRatings, ...qrScores];
  const avgRatingVal = allRealScores.length
    ? (allRealScores.reduce((a, b) => a + b, 0) / allRealScores.length)
    : null;
  const avgRatingStr = avgRatingVal !== null ? avgRatingVal.toFixed(2) : '—';

  const totalEligibleUsers = filteredUsers.length;
  const submittedQr = qrList.filter(r => r.status !== 'draft');
  const uniqueSubmittedUsers = new Set(submittedQr.map(r => r.employee_id)).size;
  const appraisalCompletionPct = totalEligibleUsers > 0
    ? Math.min(100, Math.round((uniqueSubmittedUsers / totalEligibleUsers) * 100))
    : 0;

  // Real eNPS derived strictly from live ratings (5★ or ≥4.5 = Promoter, 4★ or 3.5–4.49 = Passive, ≤3★ or <3.5 = Detractor)
  let promoters = 0, passives = 0, detractors = 0;
  feedback.forEach(f => {
    if (f.nps_score != null && f.nps_score >= 0) {
      if (f.nps_score >= 9) promoters++;
      else if (f.nps_score >= 7) passives++;
      else detractors++;
    } else if (Number(f.rating || f.score) > 0) {
      const r = Number(f.rating || f.score);
      if (r >= 5) promoters++;
      else if (r >= 4) passives++;
      else detractors++;
    }
  });
  submittedQr.forEach(q => {
    const s = Number(q.overall_score || 0);
    if (s > 0) {
      if (s >= 4.5) promoters++;
      else if (s >= 3.5) passives++;
      else detractors++;
    }
  });
  const totalNpsResponses = promoters + passives + detractors;
  const npsVal = totalNpsResponses > 0
    ? Math.round(((promoters - detractors) / totalNpsResponses) * 100)
    : null;

  // Real Roadmap Task Metrics
  let totalTasks = 0;
  let doneTasks = 0;
  let urgentTasks = 0;
  let inProgressTasks = 0;

  rmList.forEach(r => {
    const tasks = Array.isArray(r.tasks) ? r.tasks : [];
    totalTasks += tasks.length;
    doneTasks += tasks.filter(t => t.status === 'done').length;
    urgentTasks += tasks.filter(t => t.priority === 'urgent').length;
    inProgressTasks += tasks.filter(t => t.status === 'in_progress').length;
  });
  const taskVelocityPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Real 360° Feedback Type Breakdown (Zero fake defaults)
  const typeCounts = {
    self: feedback.filter(r => (r.feedback_type || r.type) === 'self').length,
    peer: feedback.filter(r => (r.feedback_type || r.type) === 'peer').length,
    downward: feedback.filter(r => (r.feedback_type || r.type) === 'downward' || (r.feedback_type || r.type) === 'manager').length,
    cross: feedback.filter(r => ['upward', '360', 'hr'].includes(r.feedback_type || r.type)).length
  };
  const totalFeedbackCount = feedback.length;

  // Real Competency Breakdown aggregated from submitted quarterly reviews' kpi_data
  const kpiDefinitions = [
    { key: 'Timeline Adherence', name: 'Timeline & Sprint', full: 'Timeline Adherence', color: '#6366f1' },
    { key: 'Quality of Work', name: 'Quality of Work', full: 'Quality of Work', color: '#10b981' },
    { key: 'Initiative Taking', name: 'Initiative Taking', full: 'Initiative Taking', color: '#f59e0b' },
    { key: 'Communication & Collaboration', name: 'Communication', full: 'Communication & Collaboration', color: '#06b6d4' },
    { key: 'Domain Knowledge', name: 'Domain Knowledge', full: 'Domain Knowledge', color: '#8b5cf6' },
    { key: 'Leadership Qualities', name: 'Leadership', full: 'Leadership Qualities', color: '#ec4899' }
  ];

  const kpiBuckets = {};
  kpiDefinitions.forEach(k => { kpiBuckets[k.key] = []; });

  submittedQr.forEach(rev => {
    let kpis = rev.kpi_data;
    if (typeof kpis === 'string') {
      try { kpis = JSON.parse(kpis); } catch (e) { kpis = []; }
    }
    if (Array.isArray(kpis)) {
      kpis.forEach(item => {
        const val = Number(item.managerRating > 0 ? item.managerRating : item.selfRating);
        if (val > 0 && kpiBuckets[item.name]) {
          kpiBuckets[item.name].push(val);
        }
      });
    }
  });

  const competencies = kpiDefinitions.map(def => {
    const arr = kpiBuckets[def.key] || [];
    const avg = arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : 0;
    return { ...def, score: avg, count: arr.length, max: 5.0 };
  });
  const ratedComps = competencies.filter(c => c.score > 0);
  const avgCompScore = ratedComps.length
    ? (ratedComps.reduce((a, c) => a + c.score, 0) / ratedComps.length).toFixed(2)
    : '—';

  // Real Skill Matrix Insights from submitted quarterly reviews
  const skillAggMap = {};
  let totalTrainingFlags = 0;
  submittedQr.forEach(rev => {
    let skills = rev.skill_matrix_data;
    if (typeof skills === 'string') {
      try { skills = JSON.parse(skills); } catch (e) { skills = []; }
    }
    if (Array.isArray(skills)) {
      skills.forEach(s => {
        if (s.trainingRequired === 'YES') totalTrainingFlags++;
        const r = Number(s.selfRating || 0);
        if (s.skill && r > 0) {
          if (!skillAggMap[s.skill]) skillAggMap[s.skill] = { name: s.skill, category: s.category || 'General', total: 0, count: 0, training: 0 };
          skillAggMap[s.skill].total += r;
          skillAggMap[s.skill].count += 1;
          if (s.trainingRequired === 'YES') skillAggMap[s.skill].training += 1;
        }
      });
    }
  });
  const topSkills = Object.values(skillAggMap)
    .map(s => ({ ...s, avg: Number((s.total / s.count).toFixed(1)) }))
    .sort((a, b) => b.avg - a.avg || b.count - a.count)
    .slice(0, 4);

  // Real Department Benchmarks (100% live from DB departments, users, feedback, quarterly reviews, roadmaps)
  const palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#f43f5e'];
  const deptNameSet = new Set(allDepartments.map(d => d.name));
  allUsers.forEach(u => { if (u.department) deptNameSet.add(u.department); });
  const deptNames = Array.from(deptNameSet).sort();

  const deptData = deptNames
    .filter(name => analyticsFilter.department === 'all' || analyticsFilter.department === name)
    .map((name, i) => {
      const deptUsers = allUsers.filter(u => u.department === name);
      const deptUserIds = new Set(deptUsers.map(u => u.id));
      const deptTeamIds = allTeams.filter(t => t.department === name).map(t => t.id);

      const deptFb = feedback.filter(f => deptUserIds.has(f.receiver_id));
      const deptQr = submittedQr.filter(q => deptUserIds.has(q.employee_id));
      const deptRms = rmList.filter(r => deptTeamIds.includes(r.team_id));

      let dTotal = 0, dDone = 0;
      deptRms.forEach(r => {
        const ts = Array.isArray(r.tasks) ? r.tasks : [];
        dTotal += ts.length;
        dDone += ts.filter(t => t.status === 'done').length;
      });

      const dScores = [
        ...deptFb.map(f => Number(f.rating || f.score || 0)).filter(v => v > 0),
        ...deptQr.map(q => Number(q.overall_score || 0)).filter(v => v > 0)
      ];

      const score = dScores.length
        ? Number((dScores.reduce((a, b) => a + b, 0) / dScores.length).toFixed(2))
        : 0;
      const velocity = dTotal > 0 ? Math.round((dDone / dTotal) * 100) : 0;
      const uniqueDeptSubmitted = new Set(deptQr.map(q => q.employee_id)).size;
      const completion = deptUsers.length > 0
        ? Math.min(100, Math.round((uniqueDeptSubmitted / deptUsers.length) * 100))
        : 0;

      return {
        name,
        shortName: name.length > 13 ? name.slice(0, 11) + '…' : name,
        headCount: deptUsers.length,
        score,
        completion,
        velocity,
        doneTasks: dDone,
        totalTasks: dTotal,
        submittedCount: uniqueDeptSubmitted,
        color: palette[i % palette.length]
      };
    });

  const quarterChoices = ['all', `Q4 ${curYear}`, `Q3 ${curYear}`, `Q2 ${curYear}`, `Q1 ${curYear}`];

  main.innerHTML = `
    <!-- CLEAN STANDARD HEADER -->
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
      <div>
        <div class="page-title">Performance &amp; Workforce Analytics</div>
        <div class="page-sub">Real-time metrics from PostgreSQL across appraisals, 360&deg; feedback, and team roadmaps</div>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <select class="form-input" style="font-size:12px;padding:6px 12px;width:auto;font-weight:600" onchange="updateAnalyticsFilter('department', this.value)">
          <option value="all" ${analyticsFilter.department==='all'?'selected':''}>All Departments</option>
          ${deptNames.map(dn => `<option value="${escapeHtml(dn)}" ${analyticsFilter.department===dn?'selected':''}>${escapeHtml(dn)}</option>`).join('')}
        </select>
        <select class="form-input" style="font-size:12px;padding:6px 12px;width:auto;font-weight:600" onchange="updateAnalyticsFilter('quarter', this.value)">
          ${quarterChoices.map(q => `<option value="${q}" ${analyticsFilter.quarter===q?'selected':''}>${q === 'all' ? 'All Time (Live)' : (q === curQLabel ? `${q} (Current)` : q)}</option>`).join('')}
        </select>
        <button class="btn btn-ghost btn-sm" onclick="exportCSV()">⬇ Export CSV</button>
      </div>
    </div>

    <div class="content fade-up">
      <!-- CLEAN REFINED 3D TILT KPI CARDS (PLUS JAKARTA SANS) -->
      <div class="an3d-kpi-grid">
        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:var(--a1)"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">Avg Rating</div>
            <span class="an3d-kpi-dot" style="background:var(--a1)"></span>
          </div>
          <div class="an3d-kpi-val" style="color:var(--text)">${avgRatingStr}<span style="font-size:13px;color:var(--t3);font-weight:600"> / 5.0</span></div>
          <div class="an3d-kpi-foot">${allRealScores.length ? `From ${allRealScores.length} live rating${allRealScores.length === 1 ? '' : 's'}` : 'No ratings recorded yet'}</div>
        </div>

        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:var(--a3)"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">Appraisal Completion</div>
            <span class="an3d-kpi-dot" style="background:var(--a3)"></span>
          </div>
          <div class="an3d-kpi-val" style="color:var(--a3)">${appraisalCompletionPct}%</div>
          <div class="an3d-kpi-foot">${uniqueSubmittedUsers} of ${totalEligibleUsers} user${totalEligibleUsers === 1 ? '' : 's'} submitted</div>
        </div>

        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:var(--a5)"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">Employee NPS</div>
            <span class="an3d-kpi-dot" style="background:var(--a5)"></span>
          </div>
          <div class="an3d-kpi-val" style="color:${npsVal === null ? 'var(--t3)' : npsVal >= 0 ? 'var(--a3)' : 'var(--a4)'}">${npsVal === null ? '—' : (npsVal >= 0 ? '+' + npsVal : npsVal)}</div>
          <div class="an3d-kpi-foot">${totalNpsResponses ? `${promoters} Promoters &bull; ${detractors} Detractors` : 'No scored responses yet'}</div>
        </div>

        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:var(--a2)"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">Roadmap Velocity</div>
            <span class="an3d-kpi-dot" style="background:var(--a2)"></span>
          </div>
          <div class="an3d-kpi-val" style="color:var(--a2)">${taskVelocityPct}%</div>
          <div class="an3d-kpi-foot">${doneTasks} of ${totalTasks} task${totalTasks === 1 ? '' : 's'} delivered</div>
        </div>

        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:#8b5cf6"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">Active Workforce</div>
            <span class="an3d-kpi-dot" style="background:#8b5cf6"></span>
          </div>
          <div class="an3d-kpi-val" style="color:var(--text)">${totalEligibleUsers}</div>
          <div class="an3d-kpi-foot">Across ${filteredTeams.length} team${filteredTeams.length === 1 ? '' : 's'}</div>
        </div>

        <div class="an3d-kpi-card" data-tilt>
          <div class="an3d-kpi-accent" style="background:#ec4899"></div>
          <div class="an3d-kpi-glare"></div>
          <div class="an3d-kpi-top">
            <div class="an3d-kpi-label">360&deg; Feedback</div>
            <span class="an3d-kpi-dot" style="background:#ec4899"></span>
          </div>
          <div class="an3d-kpi-val" style="color:#ec4899">${totalFeedbackCount}</div>
          <div class="an3d-kpi-foot">${totalFeedbackCount ? 'Live submitted records' : 'No feedback submitted yet'}</div>
        </div>
      </div>

      <!-- 3D STAGE: INTERACTIVE 3D DEPARTMENT PERFORMANCE LANDSCAPE -->
      <div class="an3d-stage-card mb24">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <div class="card-title" style="display:flex;align-items:center;gap:8px">
              <span>🏙️ 3D Department Performance Landscape</span>
              <span style="font-size:11px;font-weight:500;color:var(--t3)">(Drag to Rotate &bull; Hover Pillars)</span>
            </div>
            <div class="card-sub">Live 3D extruded pillars from PostgreSQL comparing department ratings, roadmap velocity, and review completion</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <div class="an3d-pill-bar">
              <button class="an3d-pill ${an3dBarMetric==='score'?'active':''}" onclick="setAn3dBarMetric('score', this)">⭐ Avg Rating</button>
              <button class="an3d-pill ${an3dBarMetric==='velocity'?'active':''}" onclick="setAn3dBarMetric('velocity', this)">🚀 Velocity %</button>
              <button class="an3d-pill ${an3dBarMetric==='completion'?'active':''}" onclick="setAn3dBarMetric('completion', this)">✅ Completion %</button>
            </div>
            <button class="btn btn-ghost btn-sm" id="an3dOrbitBtn" onclick="toggleAn3dAutoRotate()">${an3dAutoRotate ? '⏸ Pause Orbit' : '▶ Auto-Orbit'}</button>
            <button class="btn btn-ghost btn-sm" onclick="resetAn3dCamera()">↺ Reset</button>
          </div>
        </div>
        <div class="card-body" style="padding:16px 20px 20px">
          <div class="an3d-canvas-wrap" style="height:340px">
            <canvas id="an3dBarCanvas" class="an3d-canvas-drag"></canvas>
            <div id="an3dBarTip" class="an3d-tooltip"></div>
          </div>
        </div>
      </div>

      <!-- ROW 2: 3D VOLUMETRIC COMPETENCY RADAR & 3D EXTRUDED 360 FEEDBACK DONUT -->
      <div class="g2 mb24">
        <!-- 3D COMPETENCY RADAR -->
        <div class="an3d-stage-card">
          <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div class="card-title">🕸️ 3D Competency &amp; KPI Radar</div>
              <div class="card-sub">${submittedQr.length ? `Aggregated from ${submittedQr.length} submitted quarterly review${submittedQr.length===1?'':'s'}` : 'Submit quarterly reviews to populate live KPI scores'}</div>
            </div>
            <span class="badge" style="background:rgba(99,102,241,0.14);color:var(--a1);font-weight:700">Avg ${avgCompScore} / 5.0</span>
          </div>
          <div class="card-body">
            <div class="an3d-canvas-wrap" style="height:280px;margin-bottom:14px">
              <canvas id="an3dRadarCanvas"></canvas>
              <div id="an3dRadarTip" class="an3d-tooltip"></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              ${competencies.map(c => `
                <div style="display:flex;align-items:center;justify-content:space-between;background:var(--s2);padding:7px 10px;border-radius:8px;border:1px solid var(--border);font-size:11px">
                  <span style="display:flex;align-items:center;gap:6px;font-weight:600;color:var(--text)">
                    <span style="width:8px;height:8px;border-radius:50%;background:${c.color};box-shadow:0 0 8px ${c.color}"></span>
                    ${c.name}
                  </span>
                  <strong style="color:${c.score > 0 ? c.color : 'var(--t3)'}">${c.score > 0 ? c.score.toFixed(1) : '—'}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- 3D EXTRUDED 360 FEEDBACK DONUT -->
        <div class="an3d-stage-card">
          <div class="card-header">
            <div>
              <div class="card-title">🍩 3D 360&deg; Feedback Distribution</div>
              <div class="card-sub">${totalFeedbackCount ? 'Hover slices or legend items to pop out 3D segments' : 'No 360° feedback submitted for this filter yet'}</div>
            </div>
          </div>
          <div class="card-body">
            <div class="an3d-canvas-wrap" style="height:245px;margin-bottom:14px">
              <canvas id="an3dDonutCanvas"></canvas>
              <div id="an3dDonutTip" class="an3d-tooltip"></div>
            </div>
            <div id="an3dDonutLegend" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div class="an3d-legend-item" data-slice="0">
                <span style="display:flex;align-items:center;gap:7px;font-weight:600"><span style="width:10px;height:10px;border-radius:3px;background:#6366f1"></span>🪞 Self-Reviews</span>
                <strong style="color:#6366f1">${typeCounts.self}</strong>
              </div>
              <div class="an3d-legend-item" data-slice="1">
                <span style="display:flex;align-items:center;gap:7px;font-weight:600"><span style="width:10px;height:10px;border-radius:3px;background:#10b981"></span>🤝 Peer Reviews</span>
                <strong style="color:#10b981">${typeCounts.peer}</strong>
              </div>
              <div class="an3d-legend-item" data-slice="2">
                <span style="display:flex;align-items:center;gap:7px;font-weight:600"><span style="width:10px;height:10px;border-radius:3px;background:#f59e0b"></span>🏆 Manager</span>
                <strong style="color:#f59e0b">${typeCounts.downward}</strong>
              </div>
              <div class="an3d-legend-item" data-slice="3">
                <span style="display:flex;align-items:center;gap:7px;font-weight:600"><span style="width:10px;height:10px;border-radius:3px;background:#ec4899"></span>🔄 360&deg; / Upward</span>
                <strong style="color:#ec4899">${typeCounts.cross}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ROW 3: ENPS SENTIMENT & LIVE DEPARTMENT BENCHMARK TABLE -->
      <div class="g2 mb24">
        <div class="an3d-stage-card">
          <div class="card-header">
            <div>
              <div class="card-title">💖 Employee Net Promoter Score (eNPS) &bull; ${npsVal === null ? 'N/A' : (npsVal >= 0 ? '+' + npsVal : npsVal)}</div>
              <div class="card-sub">Calculated live from ${totalNpsResponses} scored feedback &amp; quarterly appraisal record${totalNpsResponses === 1 ? '' : 's'}</div>
            </div>
          </div>
          <div class="card-body">
            <div style="display:flex;align-items:center;justify-content:space-around;padding:18px 0;text-align:center;background:var(--s2);border-radius:14px;border:1px solid var(--border);margin-bottom:16px">
              <div>
                <div style="font-size:28px;font-weight:800;color:#059669;font-variant-numeric:tabular-nums">${promoters}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:2px">💚 Promoters</div>
                <div style="font-size:10px;color:var(--t3)">4.5 – 5.0 ★</div>
              </div>
              <div style="width:1px;height:44px;background:var(--border)"></div>
              <div>
                <div style="font-size:28px;font-weight:800;color:var(--a2);font-variant-numeric:tabular-nums">${passives}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:2px">💛 Passives</div>
                <div style="font-size:10px;color:var(--t3)">3.5 – 4.4 ★</div>
              </div>
              <div style="width:1px;height:44px;background:var(--border)"></div>
              <div>
                <div style="font-size:28px;font-weight:800;color:#e11d48;font-variant-numeric:tabular-nums">${detractors}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:2px">❤️ Detractors</div>
                <div style="font-size:10px;color:var(--t3)">Below 3.5 ★</div>
              </div>
            </div>

            <div style="margin-bottom:14px">
              <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--t2);margin-bottom:6px">
                <span>Sentiment Balance</span>
                <span>${totalNpsResponses ? Math.round((promoters / totalNpsResponses) * 100) + '% Positive' : 'No data yet'}</span>
              </div>
              <div style="display:flex;height:14px;border-radius:8px;overflow:hidden;background:var(--border)">
                ${totalNpsResponses ? `
                  <div style="width:${(promoters / totalNpsResponses) * 100}%;background:linear-gradient(90deg,#10b981,#059669)" title="Promoters: ${promoters}"></div>
                  <div style="width:${(passives / totalNpsResponses) * 100}%;background:linear-gradient(90deg,#fbbf24,#d97706)" title="Passives: ${passives}"></div>
                  <div style="width:${(detractors / totalNpsResponses) * 100}%;background:linear-gradient(90deg,#fb7185,#e11d48)" title="Detractors: ${detractors}"></div>
                ` : ''}
              </div>
            </div>

            <div style="font-size:12px;color:var(--t2);line-height:1.55;background:rgba(5,150,105,0.08);padding:12px 14px;border-radius:10px;border:1px solid rgba(5,150,105,0.22)">
              ${totalNpsResponses
                ? `🌟 <strong>Live eNPS of ${npsVal >= 0 ? '+' : ''}${npsVal}</strong> computed across ${totalNpsResponses} real scored submission${totalNpsResponses === 1 ? '' : 's'}.`
                : 'ℹ️ Submit 360° feedback or quarterly reviews to calculate your live organisation eNPS score.'}
            </div>
          </div>
        </div>

        <!-- LIVE DEPARTMENT BENCHMARK TABLE -->
        <div class="an3d-stage-card">
          <div class="card-header">
            <div>
              <div class="card-title">🏢 Department Benchmarks &amp; Health Index</div>
              <div class="card-sub">Live headcount, appraisal scores, and execution velocity by department</div>
            </div>
          </div>
          <div class="card-body">
            <div class="table-wrap">
              <table style="font-size:12px">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Members</th>
                    <th>Avg Rating</th>
                    <th>Reviews</th>
                    <th>Velocity</th>
                  </tr>
                </thead>
                <tbody>
                  ${deptData.length ? deptData.map(d => `
                    <tr>
                      <td style="font-weight:700;color:var(--text);display:flex;align-items:center;gap:8px">
                        <span style="width:9px;height:9px;border-radius:3px;background:${d.color}"></span>
                        ${escapeHtml(d.name)}
                      </td>
                      <td>${d.headCount}</td>
                      <td>${d.score > 0 ? `<span style="font-weight:800;color:var(--a1)">${d.score.toFixed(2)}</span> / 5.0` : '<span style="color:var(--t3)">—</span>'}</td>
                      <td><span class="badge" style="background:rgba(5,150,105,0.12);color:#059669;font-weight:700">${d.completion}%</span></td>
                      <td>
                        <div style="display:flex;align-items:center;gap:6px">
                          <div style="flex:1;height:7px;background:var(--border);border-radius:4px;overflow:hidden;min-width:52px">
                            <div style="height:100%;width:${d.velocity}%;background:${d.color};border-radius:4px"></div>
                          </div>
                          <span style="font-size:11px;font-weight:700">${d.velocity}%</span>
                        </div>
                      </td>
                    </tr>
                  `).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--t3);padding:24px">No departments configured yet</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- ROW 4: ROADMAP HEALTH & LIVE TOP SKILL PROFICIENCY -->
      <div class="g2 mb24">
        <div class="an3d-stage-card">
          <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div class="card-title">🗺️ Roadmap Milestones &amp; Task Deliverables Health</div>
              <div class="card-sub">Live status breakdown across ${rmList.length} active roadmap${rmList.length === 1 ? '' : 's'}</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="navigate('roadmap')">View Roadmap →</button>
          </div>
          <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:10px;margin-bottom:16px">
              <div class="an3d-badge-tile">
                <div style="font-size:22px;font-weight:800;color:#059669;font-variant-numeric:tabular-nums">${doneTasks}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:3px">✅ Done</div>
              </div>
              <div class="an3d-badge-tile">
                <div style="font-size:22px;font-weight:800;color:var(--a1);font-variant-numeric:tabular-nums">${inProgressTasks}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:3px">⚡ Active</div>
              </div>
              <div class="an3d-badge-tile">
                <div style="font-size:22px;font-weight:800;color:#e11d48;font-variant-numeric:tabular-nums">${urgentTasks}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:3px">🔴 Urgent</div>
              </div>
              <div class="an3d-badge-tile">
                <div style="font-size:22px;font-weight:800;color:var(--text);font-variant-numeric:tabular-nums">${totalTasks}</div>
                <div style="font-size:11px;font-weight:700;color:var(--text);margin-top:3px">📋 Total</div>
              </div>
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px">
                <span style="color:var(--text)">Milestone Completion Progress</span>
                <span style="color:var(--a1)">${taskVelocityPct}% Completed</span>
              </div>
              <div style="height:10px;background:var(--border);border-radius:6px;overflow:hidden">
                <div style="height:100%;width:${taskVelocityPct}%;background:linear-gradient(90deg,#6366f1,#06b6d4,#10b981);border-radius:6px"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="an3d-stage-card">
          <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div class="card-title">🧠 Live Skill Matrix Insights</div>
              <div class="card-sub">Top rated skills &amp; training flags from submitted quarterly assessments</div>
            </div>
            <span class="badge" style="background:rgba(225,29,72,0.12);color:var(--a4);font-weight:700">${totalTrainingFlags} Training Flag${totalTrainingFlags === 1 ? '' : 's'}</span>
          </div>
          <div class="card-body">
            ${topSkills.length ? `
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">
                ${topSkills.map(sk => `
                  <div class="an3d-badge-tile">
                    <div style="font-size:20px;font-weight:800;color:var(--a1);margin-bottom:4px">⭐ ${sk.avg}</div>
                    <div style="font-size:12px;font-weight:700;color:var(--text)">${escapeHtml(sk.name)}</div>
                    <div style="font-size:10px;color:var(--t3);margin-top:2px">${escapeHtml(sk.category)} &bull; ${sk.count} rated</div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div style="text-align:center;padding:28px 14px;color:var(--t3);font-size:12px">
                No rated skills yet for this filter. Once employees submit their Quarterly Skill Matrix, top skills and training needs appear here automatically.
              </div>
            `}
          </div>
        </div>
      </div>
    </div>`;

  // Boot 3D tilt cards & interactive 3D Canvas engines
  initAn3dTiltCards();
  initAn3dCharts(deptData, competencies, [
    { label: 'Self-Reviews', value: typeCounts.self, color: '#6366f1', sideColor: '#3730a3' },
    { label: 'Peer Reviews', value: typeCounts.peer, color: '#10b981', sideColor: '#047857' },
    { label: 'Manager Downward', value: typeCounts.downward, color: '#f59e0b', sideColor: '#b45309' },
    { label: '360° / Upward', value: typeCounts.cross, color: '#ec4899', sideColor: '#9d174d' }
  ]);
}

// ═══════════════════════════════════════════════════════════════════════
// 3D MOUSE-TRACKING TILT CARDS
// ═══════════════════════════════════════════════════════════════════════
function initAn3dTiltCards() {
  document.querySelectorAll('.an3d-kpi-card[data-tilt]').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      const rotY = (x - 0.5) * 10;
      const rotX = (0.5 - y) * 10;
      card.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`;
      card.style.setProperty('--gx', `${Math.round(x * 100)}%`);
      card.style.setProperty('--gy', `${Math.round(y * 100)}%`);
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = 'rotateX(0deg) rotateY(0deg) translateY(0px)';
    });
  });
}

// ═══════════════════════════════════════════════════════════════════════
// INTERACTIVE 3D CANVAS ENGINE (PILLARS + DONUT + VOLUMETRIC RADAR)
// ═══════════════════════════════════════════════════════════════════════
const an3dState = {
  yaw: -0.52,
  pitch: 0.44,
  targetYaw: -0.52,
  targetPitch: 0.44,
  dragging: false,
  lastX: 0,
  lastY: 0,
  hoveredBar: -1,
  hoveredSlice: -1,
  hoveredRadar: -1,
  barHeights: [],
  sliceOffsets: [0, 0, 0, 0],
  time: 0,
  deptData: [],
  competencies: [],
  donutData: []
};

function setAn3dBarMetric(metric, btnEl) {
  an3dBarMetric = metric;
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.an3d-pill').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
}

function toggleAn3dAutoRotate() {
  an3dAutoRotate = !an3dAutoRotate;
  const btn = document.getElementById('an3dOrbitBtn');
  if (btn) btn.textContent = an3dAutoRotate ? '⏸ Pause Orbit' : '▶ Auto-Orbit';
}

function resetAn3dCamera() {
  an3dState.targetYaw = -0.52;
  an3dState.targetPitch = 0.44;
}

function shadeHex(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, Math.max(0, (num >> 16) + amt));
  const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const B = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `rgb(${R},${G},${B})`;
}

function setupHiDpiCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(260, Math.floor(rect.width));
  const h = Math.max(200, Math.floor(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function initAn3dCharts(deptData, competencies, donutData) {
  an3dState.deptData = deptData;
  an3dState.competencies = competencies;
  an3dState.donutData = donutData;
  an3dState.barHeights = deptData.map(() => 6);
  an3dState.sliceOffsets = donutData.map(() => 0);
  an3dState.hoveredBar = -1;
  an3dState.hoveredSlice = -1;
  an3dState.hoveredRadar = -1;

  const barCanvas = document.getElementById('an3dBarCanvas');
  const donutCanvas = document.getElementById('an3dDonutCanvas');
  const radarCanvas = document.getElementById('an3dRadarCanvas');

  let barHitBoxes = [];
  let radarHitNodes = [];
  let donutAngles = [];

  // Drag & Hover for 3D Bar Landscape
  if (barCanvas) {
    barCanvas.addEventListener('pointerdown', e => {
      an3dState.dragging = true;
      an3dState.lastX = e.clientX;
      an3dState.lastY = e.clientY;
      barCanvas.setPointerCapture(e.pointerId);
    });
    barCanvas.addEventListener('pointermove', e => {
      const rect = barCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (an3dState.dragging) {
        const dx = e.clientX - an3dState.lastX;
        const dy = e.clientY - an3dState.lastY;
        an3dState.targetYaw += dx * 0.0085;
        an3dState.targetPitch = Math.max(0.18, Math.min(0.88, an3dState.targetPitch + dy * 0.006));
        an3dState.lastX = e.clientX;
        an3dState.lastY = e.clientY;
        return;
      }

      let found = -1;
      for (let i = barHitBoxes.length - 1; i >= 0; i--) {
        const b = barHitBoxes[i];
        if (mx >= b.minX && mx <= b.maxX && my >= b.minY && my <= b.maxY) {
          found = b.idx;
          break;
        }
      }
      an3dState.hoveredBar = found;
      const tip = document.getElementById('an3dBarTip');
      if (tip) {
        if (found >= 0) {
          const d = an3dState.deptData[found];
          tip.innerHTML = `
            <div style="font-weight:800;font-size:13px;margin-bottom:3px;color:#fff">${escapeHtml(d.name)}</div>
            <div>⭐ Avg Rating: <strong style="color:#a5b4fc">${d.score > 0 ? d.score.toFixed(2) + ' / 5.0' : 'No ratings yet'}</strong></div>
            <div>🚀 Roadmap Velocity: <strong style="color:#34d399">${d.velocity}% (${d.doneTasks}/${d.totalTasks})</strong></div>
            <div>✅ Review Completion: <strong style="color:#fbbf24">${d.completion}% (${d.submittedCount}/${d.headCount})</strong></div>
            <div style="color:#94a3b8;font-size:11px;margin-top:2px">👥 ${d.headCount} member${d.headCount === 1 ? '' : 's'}</div>
          `;
          tip.style.left = `${mx}px`;
          tip.style.top = `${my}px`;
          tip.classList.add('show');
        } else {
          tip.classList.remove('show');
        }
      }
    });
    barCanvas.addEventListener('pointerup', () => { an3dState.dragging = false; });
    barCanvas.addEventListener('pointerleave', () => {
      an3dState.dragging = false;
      an3dState.hoveredBar = -1;
      const tip = document.getElementById('an3dBarTip');
      if (tip) tip.classList.remove('show');
    });
  }

  // Hover for 3D Donut
  if (donutCanvas) {
    donutCanvas.addEventListener('pointermove', e => {
      const rect = donutCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2 - 8;
      const rx = Math.min(rect.width * 0.34, 118);
      const ry = rx * 0.62;
      const nx = (mx - cx) / rx;
      const ny = (my - cy) / ry;
      const dist = Math.hypot(nx, ny);

      let found = -1;
      if (dist >= 0.42 && dist <= 1.15) {
        let ang = Math.atan2(ny, nx);
        if (ang < -Math.PI / 2) ang += Math.PI * 2;
        for (const s of donutAngles) {
          if (ang >= s.start && ang <= s.end && s.d.value > 0) {
            found = s.idx;
            break;
          }
        }
      }
      an3dState.hoveredSlice = found;
      syncDonutLegend(found);
      const tip = document.getElementById('an3dDonutTip');
      if (tip) {
        if (found >= 0) {
          const item = an3dState.donutData[found];
          const tot = an3dState.donutData.reduce((a, x) => a + x.value, 0) || 1;
          tip.innerHTML = `<strong>${item.label}</strong><br>${item.value} record${item.value === 1 ? '' : 's'} (${Math.round((item.value / tot) * 100)}%)`;
          tip.style.left = `${mx}px`;
          tip.style.top = `${my}px`;
          tip.classList.add('show');
        } else {
          tip.classList.remove('show');
        }
      }
    });
    donutCanvas.addEventListener('pointerleave', () => {
      an3dState.hoveredSlice = -1;
      syncDonutLegend(-1);
      const tip = document.getElementById('an3dDonutTip');
      if (tip) tip.classList.remove('show');
    });
  }

  document.querySelectorAll('#an3dDonutLegend .an3d-legend-item').forEach(el => {
    const idx = parseInt(el.dataset.slice, 10);
    el.addEventListener('mouseenter', () => { an3dState.hoveredSlice = idx; syncDonutLegend(idx); });
    el.addEventListener('mouseleave', () => { an3dState.hoveredSlice = -1; syncDonutLegend(-1); });
  });

  function syncDonutLegend(activeIdx) {
    document.querySelectorAll('#an3dDonutLegend .an3d-legend-item').forEach(el => {
      el.classList.toggle('active', parseInt(el.dataset.slice, 10) === activeIdx);
    });
  }

  // Hover for 3D Radar
  if (radarCanvas) {
    radarCanvas.addEventListener('pointermove', e => {
      const rect = radarCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let found = -1;
      let bestDist = 26;
      for (const n of radarHitNodes) {
        const d = Math.hypot(mx - n.x, my - n.y);
        if (d < bestDist) {
          bestDist = d;
          found = n.idx;
        }
      }
      an3dState.hoveredRadar = found;
      const tip = document.getElementById('an3dRadarTip');
      if (tip) {
        if (found >= 0) {
          const c = an3dState.competencies[found];
          tip.innerHTML = c.score > 0
            ? `<strong>${c.full}</strong><br>Live Avg: <strong style="color:#a5b4fc">${c.score.toFixed(2)} / 5.0</strong> (${c.count} review${c.count === 1 ? '' : 's'})`
            : `<strong>${c.full}</strong><br>No ratings submitted yet`;
          tip.style.left = `${mx}px`;
          tip.style.top = `${my}px`;
          tip.classList.add('show');
        } else {
          tip.classList.remove('show');
        }
      }
    });
    radarCanvas.addEventListener('pointerleave', () => {
      an3dState.hoveredRadar = -1;
      const tip = document.getElementById('an3dRadarTip');
      if (tip) tip.classList.remove('show');
    });
  }

  // ─── 3D RENDER LOOP ───
  function renderFrame() {
    const cBar = document.getElementById('an3dBarCanvas');
    if (!cBar) {
      an3dRafId = null;
      return;
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    an3dState.time += 0.02;

    if (an3dAutoRotate && !an3dState.dragging && an3dState.hoveredBar === -1) {
      an3dState.targetYaw += 0.0024;
    }
    an3dState.yaw += (an3dState.targetYaw - an3dState.yaw) * 0.12;
    an3dState.pitch += (an3dState.targetPitch - an3dState.pitch) * 0.12;

    barHitBoxes = draw3dBarCityscape(cBar, isDark);

    const cDonut = document.getElementById('an3dDonutCanvas');
    if (cDonut) donutAngles = draw3dExtrudedDonut(cDonut, isDark);

    const cRadar = document.getElementById('an3dRadarCanvas');
    if (cRadar) radarHitNodes = draw3dCompetencyRadar(cRadar, isDark);

    an3dRafId = requestAnimationFrame(renderFrame);
  }

  an3dRafId = requestAnimationFrame(renderFrame);
}

// ─── 1. 3D ISOMETRIC / PERSPECTIVE DEPARTMENT PILLARS ───
function draw3dBarCityscape(canvas, isDark) {
  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const items = an3dState.deptData;
  if (!items.length) {
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.fillText('No department data available yet.', w / 2, h / 2);
    return [];
  }

  const cx = w / 2;
  const cy = h * 0.68;
  const cosY = Math.cos(an3dState.yaw);
  const sinY = Math.sin(an3dState.yaw);
  const cosP = Math.cos(an3dState.pitch);
  const sinP = Math.sin(an3dState.pitch);
  const camDist = 680;
  const scale = Math.min(w, h * 1.9) * 0.9;

  function project(x, y, z) {
    const rx = x * cosY - z * sinY;
    const rz = x * sinY + z * cosY;
    const ry = y * cosP - rz * sinP;
    const rz2 = y * sinP + rz * cosP;
    const persp = camDist / (camDist + rz2 + 220);
    return {
      x: cx + rx * persp * (scale / 360),
      y: cy - ry * persp * (scale / 360),
      z: rz2
    };
  }

  // Draw 3D Floor Platform Grid
  const gridHalf = Math.max(150, items.length * 38);
  const gridSteps = 6;
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(71,85,105,0.13)';
  ctx.lineWidth = 1;
  for (let i = -gridSteps; i <= gridSteps; i++) {
    const t = (i / gridSteps) * gridHalf;
    const p1 = project(t, 0, -110);
    const p2 = project(t, 0, 110);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  for (let j = -3; j <= 3; j++) {
    const zt = (j / 3) * 110;
    const p1 = project(-gridHalf, 0, zt);
    const p2 = project(gridHalf, 0, zt);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }

  // Build 3D pillars with animated heights based strictly on live values
  const spacing = Math.min(86, (gridHalf * 1.72) / Math.max(1, items.length));
  const halfW = Math.min(23, spacing * 0.30);
  const pillars = items.map((d, idx) => {
    const targetNorm = an3dBarMetric === 'score'
      ? d.score / 5.0
      : an3dBarMetric === 'velocity'
        ? d.velocity / 100
        : d.completion / 100;
    const targetH = targetNorm > 0 ? Math.max(18, targetNorm * 185) : 7;
    an3dState.barHeights[idx] += (targetH - an3dState.barHeights[idx]) * 0.14;

    const xCenter = (idx - (items.length - 1) / 2) * spacing;
    const zCenter = 0;
    const centerProj = project(xCenter, an3dState.barHeights[idx] * 0.5, zCenter);
    return { idx, d, xCenter, zCenter, barH: an3dState.barHeights[idx], depth: centerProj.z };
  });

  pillars.sort((a, b) => b.depth - a.depth);
  const hitBoxes = [];

  for (const p of pillars) {
    const { idx, d, xCenter, zCenter, barH } = p;
    const isHov = an3dState.hoveredBar === idx;
    const hw = isHov ? halfW * 1.08 : halfW;

    const v = [
      project(xCenter - hw, 0, zCenter - hw),
      project(xCenter + hw, 0, zCenter - hw),
      project(xCenter + hw, 0, zCenter + hw),
      project(xCenter - hw, 0, zCenter + hw),
      project(xCenter - hw, barH, zCenter - hw),
      project(xCenter + hw, barH, zCenter - hw),
      project(xCenter + hw, barH, zCenter + hw),
      project(xCenter - hw, barH, zCenter + hw)
    ];

    // Soft ground shadow
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(v[0].x, v[0].y + 4);
    ctx.lineTo(v[1].x, v[1].y + 4);
    ctx.lineTo(v[2].x, v[2].y + 4);
    ctx.lineTo(v[3].x, v[3].y + 4);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.13)';
    ctx.fill();
    ctx.restore();

    const sideFaces = [
      { pts: [v[0], v[1], v[5], v[4]], shade: -22 },
      { pts: [v[1], v[2], v[6], v[5]], shade: -10 },
      { pts: [v[2], v[3], v[7], v[6]], shade: 2 },
      { pts: [v[3], v[0], v[4], v[7]], shade: -16 }
    ].map(f => ({
      ...f,
      depth: (f.pts[0].z + f.pts[1].z + f.pts[2].z + f.pts[3].z) / 4
    })).sort((a, b) => b.depth - a.depth);

    for (const face of sideFaces) {
      ctx.beginPath();
      ctx.moveTo(face.pts[0].x, face.pts[0].y);
      ctx.lineTo(face.pts[1].x, face.pts[1].y);
      ctx.lineTo(face.pts[2].x, face.pts[2].y);
      ctx.lineTo(face.pts[3].x, face.pts[3].y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(face.pts[3].x, face.pts[3].y, face.pts[0].x, face.pts[0].y);
      grad.addColorStop(0, shadeHex(d.color, face.shade + (isHov ? 18 : 6)));
      grad.addColorStop(1, shadeHex(d.color, face.shade - 18));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = isHov ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = isHov ? 1.5 : 0.8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(v[4].x, v[4].y);
    ctx.lineTo(v[5].x, v[5].y);
    ctx.lineTo(v[6].x, v[6].y);
    ctx.lineTo(v[7].x, v[7].y);
    ctx.closePath();
    ctx.fillStyle = shadeHex(d.color, isHov ? 32 : 22);
    ctx.fill();
    ctx.strokeStyle = isHov ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = isHov ? 1.8 : 1;
    ctx.stroke();

    // Floating value label above pillar
    const topCenter = project(xCenter, barH + 14, zCenter);
    const valStr = an3dBarMetric === 'score'
      ? (d.score > 0 ? d.score.toFixed(2) : '0')
      : an3dBarMetric === 'velocity'
        ? `${d.velocity}%`
        : `${d.completion}%`;

    ctx.font = `700 ${isHov ? 13 : 11}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.fillText(valStr, topCenter.x, topCenter.y);

    // Cleanly offset department label on floor
    const baseLabel = project(xCenter, -6, zCenter + hw + 30);
    ctx.font = `600 10px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = isHov ? d.color : (isDark ? '#cbd5e1' : '#475569');
    ctx.fillText(d.shortName, baseLabel.x, baseLabel.y);

    const xs = v.map(pt => pt.x);
    const ys = v.map(pt => pt.y);
    hitBoxes.push({
      idx,
      minX: Math.min(...xs) - 4,
      maxX: Math.max(...xs) + 4,
      minY: Math.min(...ys) - 16,
      maxY: Math.max(...ys) + 4
    });
  }

  return hitBoxes;
}

// ─── 2. 3D EXTRUDED DONUT CHART ───
function draw3dExtrudedDonut(canvas, isDark) {
  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const data = an3dState.donutData;
  const total = data.reduce((a, d) => a + d.value, 0);
  const cx = w / 2;
  const cy = h / 2 - 8;
  const rx = Math.min(w * 0.34, 118);
  const ry = rx * 0.62;
  const innerRatio = 0.54;
  const depth = 20;

  if (total === 0) {
    // Draw clean neutral empty 3D ring
    for (let layer = depth; layer >= 0; layer--) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + layer, rx, ry, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, cy + layer, rx * innerRatio, ry * innerRatio, 0, Math.PI * 2, 0, true);
      ctx.closePath();
      ctx.fillStyle = layer === 0
        ? (isDark ? '#1e293b' : '#e2e8f0')
        : (isDark ? '#0f172a' : '#cbd5e1');
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.fillText('0', cx, cy + 4);
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('NO FEEDBACK YET', cx, cy + 20);
    return [];
  }

  let startAng = -Math.PI / 2;
  const slices = data.map((d, idx) => {
    const sweep = (d.value / total) * Math.PI * 2;
    const s = { idx, d, start: startAng, end: startAng + sweep, mid: startAng + sweep / 2 };
    startAng += sweep;
    const targetOff = (an3dState.hoveredSlice === idx && d.value > 0) ? 12 : 0;
    an3dState.sliceOffsets[idx] += (targetOff - an3dState.sliceOffsets[idx]) * 0.18;
    return s;
  });

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + depth + 10, rx * 1.02, ry * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.10)';
  ctx.fill();
  ctx.restore();

  for (let layer = depth; layer >= 0; layer--) {
    const isTop = layer === 0;
    for (const s of slices) {
      if (s.d.value <= 0) continue;
      const off = an3dState.sliceOffsets[s.idx];
      const ox = Math.cos(s.mid) * off;
      const oy = Math.sin(s.mid) * off * 0.65;

      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy + layer, rx, ry, 0, s.start, s.end);
      ctx.ellipse(cx + ox, cy + oy + layer, rx * innerRatio, ry * innerRatio, 0, s.end, s.start, true);
      ctx.closePath();

      if (isTop) {
        const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
        g.addColorStop(0, shadeHex(s.d.color, 20));
        g.addColorStop(1, s.d.color);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = isDark ? 'rgba(15,15,26,0.85)' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = s.d.sideColor;
        ctx.fill();
      }
    }
  }

  const active = (an3dState.hoveredSlice >= 0 && data[an3dState.hoveredSlice]?.value > 0)
    ? data[an3dState.hoveredSlice]
    : null;
  ctx.textAlign = 'center';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = active ? active.color : (isDark ? '#f8fafc' : '#0f172a');
  ctx.fillText(active ? `${active.value}` : `${total}`, cx, cy + 4);

  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
  ctx.fillText(active ? `${Math.round((active.value / total) * 100)}% • ${active.label}` : 'LIVE 360° TOTAL', cx, cy + 20);

  return slices;
}

// ─── 3. 3D VOLUMETRIC COMPETENCY RADAR ───
function draw3dCompetencyRadar(canvas, isDark) {
  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  ctx.clearRect(0, 0, w, h);

  const comps = an3dState.competencies;
  const n = comps.length;
  if (!n) return [];

  const cx = w / 2;
  const cy = h / 2 + 4;
  const maxR = Math.min(w, h) * 0.36;
  const tiltY = 0.84;

  for (let level = 5; level >= 1; level--) {
    const r = (level / 5) * maxR;
    const zOff = (5 - level) * 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r * tiltY + zOff;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = level % 2 === 0
      ? (isDark ? 'rgba(99,102,241,0.05)' : 'rgba(79,70,229,0.035)')
      : 'transparent';
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    const ex = cx + Math.cos(ang) * maxR;
    const ey = cy + Math.sin(ang) * maxR * tiltY;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.18)';
    ctx.stroke();

    const lx = cx + Math.cos(ang) * (maxR + 24);
    const ly = cy + Math.sin(ang) * (maxR * tiltY + 18);
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = an3dState.hoveredRadar === i ? comps[i].color : (isDark ? '#cbd5e1' : '#334155');
    ctx.fillText(comps[i].name, lx, ly + 3);
  }

  const hasAnyScore = comps.some(c => c.score > 0);
  const breath = 1 + Math.sin(an3dState.time * 1.4) * 0.012;
  const pts = comps.map((c, i) => {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = (c.score / c.max) * maxR * breath;
    return {
      idx: i,
      x: cx + Math.cos(ang) * r,
      y: cy + Math.sin(ang) * r * tiltY,
      color: c.color,
      score: c.score
    };
  });

  if (hasAnyScore) {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + 10) : ctx.lineTo(p.x, p.y + 10)));
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(79,70,229,0.22)' : 'rgba(79,70,229,0.12)';
    ctx.fill();

    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    const polyGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR);
    polyGrad.addColorStop(0, 'rgba(6,182,212,0.45)');
    polyGrad.addColorStop(1, 'rgba(99,102,241,0.28)');
    ctx.fillStyle = polyGrad;
    ctx.fill();
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    for (const p of pts) {
      const isHov = an3dState.hoveredRadar === p.idx;
      const rad = isHov ? 8 : 5.5;
      if (isHov) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(99,102,241,0.22)';
        ctx.fill();
      }
      const sphereGrad = ctx.createRadialGradient(p.x - 2, p.y - 2, 1, p.x, p.y, rad);
      sphereGrad.addColorStop(0, '#ffffff');
      sphereGrad.addColorStop(0.4, p.color);
      sphereGrad.addColorStop(1, shadeHex(p.color, -30));

      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();
    }
  } else {
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.fillText('Awaiting quarterly KPI submissions', cx, cy + 4);
  }

  return pts;
}
