let SHARED = null;
let viewTab = "tracking";
let SHARED_OV = {};
let viewNavStack = [];
let viewCurrentModule = null;
let viewCurrentClass = null;
let viewReportPeriod = "p1";

const MODULE_LABELS_VIEW = { portfolio: "ملف إنجاز المعلم", external: "مهارات رقمية - الصفوف" };
const FOLDER_COLORS_VIEW = ["#1B3A7A", "#0F766E", "#B7893A", "#B45309", "#213E83", "#047857", "#2A52A3", "#203C7E"];
function colorForView(i) { return FOLDER_COLORS_VIEW[i % FOLDER_COLORS_VIEW.length]; }
function getDescendantSectionIdsView(rootId) {
  let ids = []; let frontier = [rootId];
  while (frontier.length > 0) {
    const children = (SHARED.content_sections || []).filter((s) => frontier.includes(s.parent_id)).map((s) => s.id);
    ids = ids.concat(children); frontier = children;
  }
  return ids;
}
const COMPONENT_DEFS_VIEW = [
  { key: "participation", label: "المشاركة", target: 10, field: "participation" },
  { key: "homework", label: "الواجبات", target: 10, field: "homework" },
  { key: "tasks", label: "المهام الأدائية", target: 10, field: "tasks" },
  { key: "practical", label: "التطبيق العملي", target: 10, field: "practical" },
  { key: "written_exam", label: "الاختبار التحريري", target: 30, field: "exam_score" },
  { key: "practical_exam", label: "الاختبار العملي", target: 30, field: "exam_score" },
];

function escapeHtml(str) { const d = document.createElement("div"); d.textContent = str || ""; return d.innerHTML; }
function escapeAttr(str) { return (str || "").replace(/'/g, "&#39;"); }
function classifyLevelView(avg, target) {
  const pct = target > 0 ? (avg / target) * 100 : 0;
  if (pct >= 80) return { cls: "positive", label: "مستوى جيد" };
  if (pct >= 60) return { cls: "mid", label: "يحتاج تحسين" };
  return { cls: "negative", label: "يحتاج متابعة عاجلة" };
}
function calcSubtotalsView(results) {
  const continuousTotal = Math.round((results[0].avg + results[1].avg + results[2].avg + results[3].avg) * 100) / 100;
  const examsTotal = Math.round((results[4].avg + results[5].avg) * 100) / 100;
  return { continuousTotal, examsTotal };
}

async function initView() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const contentEl = document.getElementById("viewContent");
  if (!token) { contentEl.innerHTML = `<div class="section-card"><div class="empty-state">رابط غير صالح.</div></div>`; return; }
  const { data, error } = await supabaseClient.rpc("get_shared_data", { p_token: token });
  if (error) { contentEl.innerHTML = `<div class="section-card"><div class="empty-state">هذا الرابط غير صالح أو منتهي الصلاحية أو تم إلغاؤه.</div></div>`; return; }
  SHARED = data;
  try {
    const { data: ovs } = await supabaseClient.rpc("get_shared_overrides", { p_token: token });
    SHARED_OV = {}; (ovs || []).forEach((o) => { (((SHARED_OV[o.student_id] = SHARED_OV[o.student_id] || {})[o.period] = SHARED_OV[o.student_id][o.period] || {})[o.comp_index] = Number(o.value)); });
  } catch (e) { SHARED_OV = {}; }
  renderTabs();
}

function renderTabs() {
  const contentEl = document.getElementById("viewContent");
  contentEl.innerHTML = `<div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px;" id="viewTabsRow"></div><div id="viewTabBody"></div>`;
  const tabs = [
    { key: "tracking", icon: "list", label: "سجل المتابعة" }, { key: "portfolio", icon: "folder", label: "ملف إنجاز المعلم" },
    { key: "learn", icon: "rocket", label: "الدروس التفاعلية والاختبارات" },
  ];
  const tabsRow = document.getElementById("viewTabsRow");
  tabsRow.innerHTML = tabs.map((t) => `<button type="button" class="btn-secondary view-tab-btn" data-tab="${t.key}" style="width:auto; padding:10px 16px;">${icon(t.icon, 15)} ${t.label}</button>`).join("");
  tabsRow.querySelectorAll(".view-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewTab = btn.dataset.tab; viewNavStack = []; viewCurrentClass = null;
      updateTabStyles(); renderTabBody();
    });
  });
  updateTabStyles();
  renderTabBody();
}

function updateTabStyles() {
  document.querySelectorAll(".view-tab-btn").forEach((b) => {
    const active = b.dataset.tab === viewTab;
    b.style.background = active ? "var(--navy)" : "transparent";
    b.style.color = active ? "#fff" : "var(--text-muted)";
    b.style.borderColor = active ? "var(--navy)" : "var(--border-soft)";
  });
}

function renderTabBody() {
  if (viewTab === "tracking") renderTrackingTab();
  else if (viewTab === "learn") renderLearnViewTab();
  else if (viewTab === "extlinks") { viewCurrentModule = "external"; renderFolderTab(); }
  else { viewCurrentModule = viewTab; renderFolderTab(); }
}

function renderExtLinksViewTab() {
  const body = document.getElementById("viewTabBody");
  const links = SHARED.external_links || [];
  if (links.length === 0) { body.innerHTML = `<div class="section-card"><div class="empty-state">ما فيه روابط مضافة بعد</div></div>`; return; }
  body.innerHTML = `<div class="section-card"><div class="section-head"><h3>الصفوف الدراسية</h3></div><div class="folder-grid">
    ${links.map((l, i) => `<div class="folder-card" style="--folder-color:${colorForView(i)}" onclick="window.open('${l.url}', '_blank')">${l.image_url ? `<img src="${l.image_url}" style="width:44px; height:44px; border-radius:12px; object-fit:cover; margin-bottom:14px;" />` : `<div class="folder-icon-badge">${icon("link", 22)}</div>`}<div class="folder-title">${escapeHtml(l.title)}</div><div class="folder-meta">${icon("link", 12)} فتح الرابط</div></div>`).join("")}
  </div></div>`;
}

function renderTrackingTab() {
  const body = document.getElementById("viewTabBody");
  if (viewCurrentClass) { renderClassStudentsView(); return; }
  const classes = SHARED.classes || [];
  if (classes.length === 0) { body.innerHTML = `<div class="section-card"><div class="empty-state">ما فيه فصول مسجلة</div></div>`; return; }
  body.innerHTML = `<div class="section-card"><div class="section-head"><h3>الفصول</h3></div><div class="folder-grid">
    ${classes.map((c, i) => {
      const studentsCount = (SHARED.students || []).filter((s) => s.class_id === c.id).length;
      return `<div class="folder-card" style="--folder-color:${colorForView(i)}" onclick="openViewClass('${c.id}', '${escapeAttr(c.title)}')"><div class="folder-icon-badge">${icon("users", 22)}</div><div class="folder-title">${escapeHtml(c.title)}</div><div class="folder-meta">${studentsCount} طالب</div></div>`;
    }).join("")}
  </div></div>`;
}

function openViewClass(classId, title) { viewCurrentClass = { id: classId, title }; renderClassStudentsView(); }

function calcResultsFor(studentId, period) {
  const allSessions = SHARED.class_sessions || [];
  const sessionMap = {};
  allSessions.forEach((s) => (sessionMap[s.id] = s));
  const scores = (SHARED.session_scores || []).filter((sc) => sc.student_id === studentId && sessionMap[sc.session_id] && sessionMap[sc.session_id].period === period);
  const results = COMPONENT_DEFS_VIEW.map((def) => {
    const relevant = scores.filter((sc) => {
      const sess = sessionMap[sc.session_id];
      if (def.key === "written_exam") return sess.session_kind === "written_exam";
      if (def.key === "practical_exam") return sess.session_kind === "practical_exam";
      return sess.session_kind === "continuous";
    });
    const values = relevant.map((sc) => sc[def.field]).filter((v) => v !== null && v !== undefined);
    const avg = values.length > 0 ? values.reduce((a, b) => a + Number(b), 0) / values.length : 0;
    const o = (SHARED_OV[studentId] || {})[period], ed = o && o[COMPONENT_DEFS_VIEW.indexOf(def)] !== undefined;
    return { ...def, avg: ed ? o[COMPONENT_DEFS_VIEW.indexOf(def)] : Math.round(avg * 100) / 100, count: values.length };
  });
  const total = Math.round(results.reduce((s, r) => s + r.avg, 0) * 100) / 100;
  const continuousScores = scores.filter((sc) => sessionMap[sc.session_id].session_kind === "continuous");
  const presentCount = continuousScores.filter((sc) => sc.attendance !== false).length;
  const attendanceRate = continuousScores.length > 0 ? Math.round((presentCount / continuousScores.length) * 100) : null;
  return { results, total, attendanceRate, presentCount, totalSessions: continuousScores.length };
}

let viewClassReportKind = "rasd";

function renderClassStudentsView() {
  const body = document.getElementById("viewTabBody");
  const students = (SHARED.students || []).filter((s) => s.class_id === viewCurrentClass.id).sort((x, y) => (x.full_name || "").localeCompare(y.full_name || "", "ar"));
  const isSpecial = false;
  const head = isSpecial
    ? `<tr><th>الطالب</th><th>مشاركة</th><th>واجبات</th><th>مهام أدائية</th><th>تطبيق عملي</th><th>تحريري</th><th>عملي</th><th>الإجمالي</th><th>عدد الغياب</th><th>إيجابية</th><th>سلبية</th></tr>`
    : `<tr><th>الطالب</th><th>مشاركة</th><th>واجبات</th><th>مهام أدائية</th><th>تطبيق عملي</th><th>المجموع (40)</th><th>تحريري</th><th>عملي</th><th>المجموع (60)</th><th>الإجمالي</th><th>الحضور</th></tr>`;
  body.innerHTML = `
    <div class="breadcrumb-nav"><span class="crumb" onclick="viewCurrentClass=null; renderTrackingTab();">سجل المتابعة</span><span>/</span><span class="crumb current">${escapeHtml(viewCurrentClass.title)}</span></div>
    <div class="period-toggle" id="viewKindToggle"><button data-k="rasd" class="active">تقرير الرصد</button></div>
    <div class="period-toggle" id="viewPeriodToggle"><button data-p="p1" class="${viewReportPeriod === "p1" ? "active" : ""}">الفترة الأولى</button><button data-p="p2" class="${viewReportPeriod === "p2" ? "active" : ""}">الفترة الثانية</button></div>
    ${isSpecial ? `<p style="color:var(--text-muted); font-size:12px; margin-bottom:14px;">مستوى جيد (80%+) · يحتاج تحسين (60-79%) · يحتاج متابعة عاجلة (أقل من 60%)</p>` : ""}
    <div class="section-card"><div class="grade-table-wrap"><table class="grade-table class-report-table">
      <thead>${head}</thead>
      <tbody id="viewStudentsBody"></tbody>
    </table></div></div>`;
  document.querySelectorAll("#viewKindToggle button").forEach((btn) => {
    btn.addEventListener("click", () => { viewClassReportKind = btn.dataset.k; renderClassStudentsView(); });
  });
  document.querySelectorAll("#viewPeriodToggle button").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewReportPeriod = btn.dataset.p;
      document.querySelectorAll("#viewPeriodToggle button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      fillStudentsTable(students);
    });
  });
  fillStudentsTable(students);
}

function fillStudentsTable(students) {
  const tbody = document.getElementById("viewStudentsBody");
  const isSpecial = false;
  if (students.length === 0) { tbody.innerHTML = `<tr><td colspan="11" class="empty-state">ما فيه طلاب</td></tr>`; return; }
  tbody.innerHTML = students.map((st) => {
    const r = calcResultsFor(st.id, viewReportPeriod);
    if (isSpecial) {
      const notes = (SHARED.behavior_notes || []).filter((n) => n.student_id === st.id);
      const pos = notes.filter((n) => n.note_type === "positive").length;
      const neg = notes.filter((n) => n.note_type === "negative").length;
      const absence = r.totalSessions - r.presentCount;
      return `<tr style="cursor:pointer;" onclick="openViewStudentReport('${st.id}')">
        <td class="student-name-cell">${escapeHtml(st.full_name)}</td>
        ${r.results.map((c) => { const lvl = classifyLevelView(c.avg, c.target); return `<td>${c.avg}<br><span style="font-size:10px;" class="lvl-${lvl.cls || "mid"}">${lvl.label}</span></td>`; }).join("")}
        <td style="font-weight:800; color:var(--navy);">${r.total}</td>
        <td style="${absence > 0 ? "color:var(--danger); font-weight:700;" : ""}">${absence}</td>
        <td>${pos}</td><td>${neg}</td>
      </tr>`;
    }
    const { continuousTotal, examsTotal } = calcSubtotalsView(r.results);
    const attStr = r.attendanceRate !== null ? r.attendanceRate + "%" : "—";
    return `<tr>
      <td class="student-name-cell">${escapeHtml(st.full_name)}</td>
      <td>${r.results[0].avg}</td><td>${r.results[1].avg}</td><td>${r.results[2].avg}</td><td>${r.results[3].avg}</td>
      <td style="font-weight:700;">${continuousTotal}</td>
      <td>${r.results[4].avg}</td><td>${r.results[5].avg}</td>
      <td style="font-weight:700;">${examsTotal}</td>
      <td style="font-weight:700; color:var(--navy);">${r.total}</td><td>${attStr}</td>
    </tr>`;
  }).join("");
}

function openViewStudentReport(studentId) {
  const student = (SHARED.students || []).find((s) => s.id === studentId);
  if (!student) return;
  const body = document.getElementById("viewTabBody");
  const r = calcResultsFor(studentId, viewReportPeriod);
  const { continuousTotal, examsTotal } = calcSubtotalsView(r.results);
  const notes = (SHARED.behavior_notes || []).filter((n) => n.student_id === studentId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  body.innerHTML = `
    <div class="breadcrumb-nav"><span class="crumb" onclick="viewCurrentClass=null; renderTrackingTab();">سجل المتابعة</span><span>/</span><span class="crumb" onclick="renderClassStudentsView();">${escapeHtml(viewCurrentClass.title)}</span><span>/</span><span class="crumb current">${escapeHtml(student.full_name)}</span></div>
    <div class="section-card" style="margin-bottom:18px;"><div style="font-family:var(--font-display); font-weight:800; font-size:19px;">${escapeHtml(student.full_name)}</div><div style="color:var(--text-muted); font-size:13px;">${escapeHtml(viewCurrentClass.title)}</div></div>
    <div class="stat-grid" style="margin-bottom:18px;"><div class="stat-card"><div class="num">${r.total}</div><div class="lbl">الدرجة الإجمالية من 100</div></div><div class="stat-card"><div class="num">${continuousTotal}</div><div class="lbl">مجموع أعمال السنة من 40</div></div><div class="stat-card"><div class="num">${examsTotal}</div><div class="lbl">مجموع الاختبارات من 60</div></div><div class="stat-card"><div class="num">${r.attendanceRate !== null ? r.attendanceRate + "%" : "—"}</div><div class="lbl">نسبة الحضور (${r.presentCount}/${r.totalSessions})</div></div></div>
    <div class="component-ring-grid" style="margin-bottom:20px;">${r.results.map((c) => { const lvl = classifyLevelView(c.avg, c.target); return `<div class="component-mini-card"><div class="val">${c.avg}</div><div class="of">من ${c.target}</div><div class="lbl">${c.label}</div><div style="font-size:11px; margin-top:6px; font-weight:700;" class="lvl-${lvl.cls}">${lvl.label}</div></div>`; }).join("")}</div>
    <div class="section-card"><div class="section-head"><h3>ملاحظات السلوك</h3></div>${notes.length === 0 ? `<div class="empty-state">ما فيه ملاحظات</div>` : notes.map((n) => `<div class="behavior-note ${n.note_type}"><div><div class="txt"><span class="dot-badge ${n.note_type}"></span> ${escapeHtml(n.note)}</div><div class="date">${new Date(n.created_at).toLocaleDateString("ar-SA")}</div></div></div>`).join("")}</div>`;
}

function renderFolderTab() { viewNavStack = []; renderFolderLevel(); }
function viewParentId() { return viewNavStack.length ? viewNavStack[viewNavStack.length - 1].id : null; }

function renderFolderLevel() {
  const body = document.getElementById("viewTabBody");
  const parentId = viewParentId();
  const breadcrumbHtml = `<div class="breadcrumb-nav"><span class="crumb ${viewNavStack.length === 0 ? "current" : ""}" onclick="viewNavStack=[]; renderFolderLevel();">${MODULE_LABELS_VIEW[viewCurrentModule]}</span>${viewNavStack.map((n, i) => `<span>/</span><span class="crumb ${i === viewNavStack.length - 1 ? "current" : ""}" onclick="viewNavStack=viewNavStack.slice(0,${i + 1}); renderFolderLevel();">${escapeHtml(n.title)}</span>`).join("")}</div>`;
  const subs = (SHARED.content_sections || []).filter((s) => s.module === viewCurrentModule && (parentId ? s.parent_id === parentId : !s.parent_id));
  const items = parentId ? (SHARED.content_items || []).filter((i) => i.section_id === parentId) : [];

  let statsHtml = "";
  if (!parentId) {
    const roots = subs;
    const counts = roots.map((r) => {
      const allIds = [r.id, ...getDescendantSectionIdsView(r.id)];
      return (SHARED.content_items || []).filter((i) => allIds.includes(i.section_id)).length;
    });
    const total = counts.reduce((a, b) => a + b, 0);
    statsHtml = roots.length === 0 ? "" : `<div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>${icon("chart")} لوحة إحصائيات المرفقات</h3></div>${buildDonutWidget(roots.map((r, i) => ({ value: counts[i], color: colorForView(i), label: r.title })), { centerLabel: "إجمالي المرفقات" })}</div>`;
  }

  body.innerHTML = `
    ${breadcrumbHtml}
    ${statsHtml}
    <div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>الأقسام الفرعية</h3></div>
      ${subs.length === 0 ? `<div class="empty-state">ما فيه أقسام فرعية</div>` : `<div class="folder-grid">${subs.map((s, i) => `<div class="folder-card" style="--folder-color:${colorForView(i)}" onclick="viewNavStack.push({id:'${s.id}', title:'${escapeAttr(s.title)}'}); renderFolderLevel();"><div class="folder-icon-badge">${icon("folder", 22)}</div><div class="folder-title">${escapeHtml(s.title)}</div></div>`).join("")}</div>`}
    </div>
    ${parentId ? `<div class="section-card"><div class="section-head"><h3>المرفقات</h3></div>${items.length === 0 ? `<div class="empty-state">ما فيه مرفقات</div>` : items.map((item) => `<div class="item-row"><div class="info"><div class="t">${escapeHtml(item.title)}</div><div class="d">${item.item_date ? escapeHtml(item.item_date) + " · " : ""}${item.description ? escapeHtml(item.description) : ""}</div></div><div class="actions">${item.file_url ? `<a class="icon-btn" href="${item.file_url}" target="_blank" title="عرض الملف">${icon("eye", 15)}</a>` : ""}${item.external_url ? `<a class="icon-btn" href="${item.external_url}" target="_blank" title="فتح الرابط">${icon("link", 15)}</a>` : ""}</div></div>`).join("")}</div>` : ""}`;
}

initView();


/* الدروس التفاعلية وأوراق العمل والاختبارات ونتائج الطلاب (عرض فقط) */
let VIEW_LEARN = null;
async function renderLearnViewTab() {
  const body = document.getElementById("viewTabBody");
  const token = new URLSearchParams(location.search).get("token");
  const base = location.href.replace(/view\.html.*$/, "") + "learn/";
  const q = "?preview=1&vt=" + encodeURIComponent(token);
  const tile = (g, p, label, ic) => `<a class="pf-t" style="text-decoration:none" target="_blank" href="${base}${p}${g}.html${q}"><span>${icon(ic, 24)}</span><b>${label}</b></a>`;
  const grade = (g, name) => `<div class="pf-pg"><h4>${name}</h4><div class="pf-grid">
    ${tile(g, "hub", "الصفحة الرئيسية", "home")}<a class="pf-t" style="text-decoration:none" target="_blank" href="${base}lessons/index${g}.html${q}"><span>${icon("book-open", 24)}</span><b>الدروس التفاعلية</b></a>
    ${tile(g, "worksheets", "أوراق العمل", "note")}${tile(g, "exam", "الاختبارات", "edit")}${tile(g, "lab", "المعمل الافتراضي", "code")}${tile(g, "print", "نماذج الطباعة", "print")}</div></div>`;
  body.innerHTML = `<div class="section-card"><div class="section-head"><h3>${icon("rocket")} المحتوى التفاعلي (اطلاع فقط — لا تُسجَّل أي درجات)</h3></div>
    <div class="pf-prev">${grade("", "الصف الأول المتوسط")}${grade("2", "الصف الثاني المتوسط")}</div></div>
    <div class="section-card" style="margin-top:16px"><div class="section-head"><h3>${icon("chart")} نتائج الطلاب</h3></div><div id="viewLearnRes"><div class="empty-state">جاري التحميل...</div></div></div>`;
  hydrateIcons(body);
  const holder = document.getElementById("viewLearnRes");
  if (!VIEW_LEARN) {
    const { data, error } = await supabaseClient.rpc("get_shared_learn", { p_token: token });
    if (error) { holder.innerHTML = `<div class="empty-state">نتائج الدروس التفاعلية غير مفعّلة بعد.</div>`; return; }
    VIEW_LEARN = data;
  }
  const res = VIEW_LEARN.results || [], lab = VIEW_LEARN.lab || [];
  const done = (r) => !(r.detail && r.detail.status === "started");
  const classes = SHARED.classes || [];
  holder.innerHTML = classes.map((c) => {
    const st = (SHARED.students || []).filter((s) => String(s.class_id) === String(c.id));
    if (!st.length) return "";
    const rows = st.map((s) => {
      const id = String(s.id), r = res.filter((x) => String(x.student_id) === id && done(x)), ws = r.filter((x) => x.kind === "worksheet"), ex = r.filter((x) => x.kind.indexOf("exam") === 0);
      const l = lab.filter((x) => String(x.student_id) === id);
      const avg = ws.length ? Math.round(ws.reduce((a, b) => a + (100 * b.score) / (b.max || 1), 0) / ws.length) + "%" : "—";
      return `<tr><td class="student-name-cell">${escapeHtml(s.full_name)}</td><td>${ws.length}</td><td>${avg}</td><td>${ex.length ? ex.map((e) => Math.round((100 * e.score) / (e.max || 1)) + "%").join(" ، ") : "—"}</td><td>${l.length}</td><td>${l.reduce((a, b) => a + (b.xp || 0), 0)}</td></tr>`;
    }).join("");
    return `<h4 style="margin:14px 0 8px">${escapeHtml(c.title)}</h4><div class="grade-table-wrap"><table class="grade-table"><thead><tr><th>الطالب</th><th>أوراق مسلّمة</th><th>متوسطها</th><th>الاختبارات</th><th>تحديات المعمل</th><th>XP</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }).join("") || `<div class="empty-state">لا توجد بيانات</div>`;
}
