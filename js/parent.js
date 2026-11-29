const COMPONENT_DEFS_P = [
  { key: "participation", label: "المشاركة", target: 10, field: "participation" },
  { key: "homework", label: "الواجبات", target: 10, field: "homework" },
  { key: "tasks", label: "المهام الأدائية", target: 10, field: "tasks" },
  { key: "practical", label: "التطبيق العملي", target: 10, field: "practical" },
  { key: "written_exam", label: "الاختبار التحريري", target: 30, field: "exam_score" },
  { key: "practical_exam", label: "الاختبار العملي", target: 30, field: "exam_score" },
];

let PDATA = null;
let pPeriod = "p1";

function escapeHtmlP(str) { const d = document.createElement("div"); d.textContent = str || ""; return d.innerHTML; }
function classifyLevelP(avg, target) {
  const pct = target > 0 ? (avg / target) * 100 : 0;
  if (pct >= 80) return { cls: "positive", label: "مستوى جيد" };
  if (pct >= 60) return { cls: "mid", label: "يحتاج تحسين" };
  return { cls: "negative", label: "يحتاج متابعة عاجلة" };
}

async function initParent() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const contentEl = document.getElementById("parentContent");
  if (!token) { contentEl.innerHTML = `<div class="section-card"><div class="empty-state">رابط غير صالح.</div></div>`; return; }
  const { data, error } = await supabaseClient.rpc("get_student_public_report", { p_token: token });
  if (error || !data) { contentEl.innerHTML = `<div class="section-card"><div class="empty-state">هذا الرمز غير صالح.</div></div>`; return; }
  PDATA = data;
  renderParentReport();
}

function computeResults(period) {
  const scores = (PDATA.session_scores || []).filter((sc) => sc.class_sessions && sc.class_sessions.period === period);
  const results = COMPONENT_DEFS_P.map((def) => {
    const relevant = scores.filter((sc) => {
      const kind = sc.class_sessions.session_kind;
      if (def.key === "written_exam") return kind === "written_exam";
      if (def.key === "practical_exam") return kind === "practical_exam";
      return kind === "continuous";
    });
    const values = relevant.map((sc) => sc[def.field]).filter((v) => v !== null && v !== undefined);
    const avg = values.length > 0 ? values.reduce((a, b) => a + Number(b), 0) / values.length : 0;
    return { ...def, avg: Math.round(avg * 100) / 100, count: values.length };
  });
  const total = Math.round(results.reduce((s, r) => s + r.avg, 0) * 100) / 100;
  const continuousScores = scores.filter((sc) => sc.class_sessions.session_kind === "continuous");
  const presentCount = continuousScores.filter((sc) => sc.attendance !== false).length;
  const attendanceRate = continuousScores.length > 0 ? Math.round((presentCount / continuousScores.length) * 100) : null;
  return { results, total, attendanceRate, presentCount, totalSessions: continuousScores.length };
}

function renderParentReport() {
  const contentEl = document.getElementById("parentContent");
  const student = PDATA.student;
  contentEl.innerHTML = `
    <div class="section-card" style="margin-bottom:18px;">
      <div style="font-family:var(--font-display); font-weight:800; font-size:19px;">${escapeHtmlP(student.full_name)}</div>
      <div style="color:var(--text-muted); font-size:13px;">${student.class_title ? escapeHtmlP(student.class_title) : ""}</div>
    </div>
    <div class="period-toggle" id="pPeriodToggle"><button data-p="p1" class="active">الفترة الأولى</button><button data-p="p2">الفترة الثانية</button></div>
    <div id="pReportBody"></div>
    <div class="section-card" style="margin-top:20px;"><div class="section-head"><h3>ملاحظات السلوك</h3></div><div id="pBehaviorList"></div></div>
  `;
  document.querySelectorAll("#pPeriodToggle button").forEach((btn) => {
    btn.addEventListener("click", () => {
      pPeriod = btn.dataset.p;
      document.querySelectorAll("#pPeriodToggle button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      fillReportBody();
    });
  });
  fillReportBody();
  fillBehaviorNotes();
  renderMyTasks();
}

function fillReportBody() {
  const r = computeResults(pPeriod);
  const continuousTotal = Math.round((r.results[0].avg + r.results[1].avg + r.results[2].avg + r.results[3].avg) * 100) / 100;
  const examsTotal = Math.round((r.results[4].avg + r.results[5].avg) * 100) / 100;
  document.getElementById("pReportBody").innerHTML = `
    <div class="stat-grid" style="margin-bottom:18px;">
      <div class="stat-card"><div class="num">${r.total}</div><div class="lbl">الدرجة الإجمالية من 100</div></div>
      <div class="stat-card"><div class="num">${continuousTotal}</div><div class="lbl">مجموع أعمال السنة من 40</div></div>
      <div class="stat-card"><div class="num">${examsTotal}</div><div class="lbl">مجموع الاختبارات من 60</div></div>
      <div class="stat-card"><div class="num">${r.attendanceRate !== null ? r.attendanceRate + "%" : "—"}</div><div class="lbl">نسبة الحضور (${r.presentCount}/${r.totalSessions})</div></div>
    </div>
    <div class="component-ring-grid">${r.results.map((c) => { const lvl = classifyLevelP(c.avg, c.target); return `<div class="component-mini-card"><div class="val">${c.avg}</div><div class="of">من ${c.target}</div><div class="lbl">${c.label}</div><div style="font-size:11px; margin-top:6px; font-weight:700;" class="lvl-${lvl.cls}">${lvl.label}</div></div>`; }).join("")}</div>
  `;
}

function fillBehaviorNotes() {
  const notes = (PDATA.behavior_notes || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const holder = document.getElementById("pBehaviorList");
  if (notes.length === 0) { holder.innerHTML = `<div class="empty-state">ما فيه ملاحظات</div>`; return; }
  holder.innerHTML = notes.map((n) => `<div class="behavior-note ${n.note_type}"><div><div class="txt"><span class="dot-badge ${n.note_type}"></span> ${escapeHtmlP(n.note)}</div><div class="date">${new Date(n.created_at).toLocaleDateString("ar-SA")}</div></div></div>`).join("");
}

let learnPG = "1";
function learnUrl(go){
  const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, "") + "learn/login.html";
  return base + "?t=" + encodeURIComponent(new URLSearchParams(location.search).get("token")) + "&go=" + go + (learnPG === "2" ? "&g=2" : "");
}
async function renderMyTasks() {
  const holder = document.createElement("div");
  holder.className = "section-card";
  holder.style.marginTop = "20px";
  const tile = (go, ico, t, d) => `<a data-go="${go}" href="${learnUrl(go)}" style="display:block;text-decoration:none;color:inherit;background:linear-gradient(135deg,#1B2F6B,#2F6FD6);border-radius:16px;padding:16px;text-align:center;color:#fff"><div style="font-size:30px">${ico}</div><div style="font-weight:800">${t}</div><div style="font-size:12px;opacity:.85">${d}</div></a>`;
  holder.innerHTML = `<div class="section-head"><h3>📚 مهامي اليومية</h3></div>
    <div style="display:flex;gap:8px;margin-bottom:12px"><button type="button" class="btn-add" id="pgBtn1">الصف الأول المتوسط</button><button type="button" class="btn-secondary" id="pgBtn2" style="width:auto;padding:8px 14px">الصف الثاني المتوسط</button></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:14px">
      ${tile("exam", "📝", "الاختبار الإلكتروني", "يظهر إذا فتحه المعلم")}
      ${tile("ws", "📄", "أوراق العمل", "حلّها وسلّمها")}
      ${tile("lessons", "🎓", "الدروس التفاعلية", "اقرأ وتدرّب")}
      ${tile("lab", "💻", "المعمل الافتراضي", "جرّب البرمجة")}
    </div><div id="myTaskRes"></div>`;
  document.getElementById("parentContent").appendChild(holder);
  const setPG = (g) => { learnPG = g; holder.querySelectorAll("a[data-go]").forEach((a) => (a.href = learnUrl(a.dataset.go))); document.getElementById("pgBtn1").className = g === "1" ? "btn-add" : "btn-secondary"; document.getElementById("pgBtn2").className = g === "2" ? "btn-add" : "btn-secondary"; };
  document.getElementById("pgBtn1").onclick = () => setPG("1"); document.getElementById("pgBtn2").onclick = () => setPG("2");
  try {
    const tk = new URLSearchParams(location.search).get("token");
    const { data: me } = await supabaseClient.rpc("learn_by_token", { p_token: tk });
    const st = me && me[0];
    if (!st) return;
    try {
      const { data: an } = await supabaseClient.from("mh_announcements").select("*").eq("active", true).order("created_at", { ascending: false });
      const mine = (an || []).filter((a) => !a.class_id || String(a.class_id) === String(st.class_id));
      if (mine.length) {
        const K = { homework: "📚", project: "🧩", task: "✅", notice: "📢" };
        const today = new Date().toISOString().slice(0, 10);
        const box = document.createElement("div");
        box.className = "section-card"; box.style.cssText = "margin-top:20px;border-inline-start:4px solid #EE8A2B";
        box.innerHTML = `<div class="section-head"><h3>📢 الإعلانات والواجبات</h3></div>` + mine.map((a) => {
          const late = a.due_date && a.due_date < today;
          return `<div style="padding:10px 0;border-top:1px solid #e5e9f4"><div style="font-weight:800">${K[a.kind] || "📢"} ${escapeHtmlP(a.title)}</div>${a.body ? `<div style="font-size:13px;margin-top:4px;line-height:1.8">${escapeHtmlP(a.body)}</div>` : ""}${a.due_date ? `<div style="font-size:12px;margin-top:4px;color:${late ? "#c0392b" : "#27A15B"};font-weight:700">⏰ آخر موعد: ${a.due_date}${late ? " (انتهى)" : ""}</div>` : ""}${a.link && /^https?:\/\//.test(a.link) ? `<a href="${a.link.replace(/"/g, "")}" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;color:#2F6FD6;font-weight:700">فتح الرابط ◀</a>` : ""}</div>`;
        }).join("");
        holder.parentNode.insertBefore(box, holder);
      }
    } catch (e) {}
    const { data: rows } = await supabaseClient.from("mh_results").select("kind,title,score,max,ref_id").eq("student_id", String(st.id)).in("kind", ["worksheet", "exam_written"]);
    const list = (rows || []).filter((r) => r.max > 0);
    document.getElementById("myTaskRes").innerHTML = list.length ? `<div style="font-weight:800;margin-bottom:8px">نتائجي في الأوراق والاختبارات</div>` + list.map((r) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid #e5e9f4"><span>${r.kind === "exam_written" ? "📝" : "📄"} ${escapeHtmlP(r.title || r.ref_id)}</span><b>${Math.round(r.score * 10) / 10} / ${r.max}</b></div>`).join("") : `<div class="empty-state">لا توجد نتائج بعد — ابدأ بإحدى المهام أعلاه</div>`;
  } catch (e) {}
}

initParent();
