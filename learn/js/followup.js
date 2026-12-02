/* متابعة التسليم + تنبيهات المعلم عند حل أي طالب */
let fuCid = null, fuFilter = "all";
const fuEsc = (s) => (typeof escapeHtml === "function" ? escapeHtml(String(s == null ? "" : s)) : String(s == null ? "" : s));
const fuDone = (r) => r && !(r.detail && r.detail.status === "started");
function fuAgo(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "الآن"; if (m < 60) return "قبل " + m + " د"; const h = Math.round(m / 60);
  if (h < 24) return "قبل " + h + " س"; return "قبل " + Math.round(h / 24) + " يوم";
}
function fuDate(iso) { try { return new Date(iso).toLocaleDateString("ar-SA", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
function fuItemInfo(key) {
  if (key.indexOf("ws:") === 0) { const l = learnLesson(key.slice(3)); return l ? { type: "ws", kind: "worksheet", ref: key.slice(3), badge: "ورقة عمل", title: l.title, unit: l.unit } : null; }
  if (key.indexOf("ls:") === 0) { const l = learnLesson(key.slice(3)); return l ? { type: "ls", kind: "lesson", ref: key.slice(3), badge: "درس", title: l.title, unit: l.unit } : null; }
  if (key.indexOf("lab:") === 0) return null;
  const e = learnExam(key); return e ? { type: "ex", kind: "exam_written", ref: key, badge: "اختبار", title: e.t, unit: "" } : null;
}

async function renderFollowupSection() {
  document.getElementById("pageTitle").textContent = "متابعة التسليم";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("*").order("created_at", { ascending: true });
  const list = classes || [];
  if (!fuCid || !list.find((c) => String(c.id) === String(fuCid))) fuCid = list[0] ? list[0].id : null;
  if (!list.length) { area.innerHTML = `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>`; return; }
  area.innerHTML = `
    <div class="pf-hero"><div class="pf-ic">${icon("check", 26)}</div><div><h3>متابعة التسليم</h3><p>اختر الفصل لترى كل ما أرسلته له، ومن سلّم ومن لم يسلّم، وانسخ رسالة تذكير للمتأخرين بضغطة واحدة.</p></div></div>
    <div class="pf-title">① اختر الفصل</div>
    <div class="pf-classes">${list.map((c) => `<button class="pf-c ${String(c.id) === String(fuCid) ? "on" : ""}" data-c="${c.id}">${fuEsc(c.title)}<small>${learnGradeName(learnGradeOf(c))}</small></button>`).join("")}</div>
    <div class="pf-title">② ما أُرسل لهذا الفصل</div>
    <div class="fu-filters">${[["all", "الكل"], ["ws", "أوراق العمل"], ["ls", "الدروس"], ["ex", "الاختبارات"]].map(([k, n]) => `<button class="fu-f ${fuFilter === k ? "on" : ""}" data-f="${k}">${n}</button>`).join("")}</div>
    <div id="fuList"><div class="empty-state">جاري التحميل...</div></div>`;
  area.querySelectorAll(".pf-c").forEach((b) => (b.onclick = () => { fuCid = b.dataset.c; renderFollowupSection(); }));
  area.querySelectorAll(".fu-f").forEach((b) => (b.onclick = () => { fuFilter = b.dataset.f; renderFollowupSection(); }));
  fuLoad(String(fuCid));
}

async function fuLoad(cid) {
  const holder = document.getElementById("fuList"); if (!holder) return;
  const { data: studs } = await supabaseClient.from("students").select("id, full_name").eq("class_id", cid).order("full_name", { ascending: true });
  const students = studs || [];
  if (!students.length) { holder.innerHTML = `<div class="empty-state">لا يوجد طلاب في هذا الفصل</div>`; return; }
  const ids = students.map((s) => String(s.id));
  const [acc, res] = await Promise.all([
    supabaseClient.from("mh_exam_access").select("*").eq("class_id", cid).eq("open", true),
    fetchAllPages(() => supabaseClient.from("mh_results").select("student_id, kind, ref_id, score, max, detail, updated_at").in("student_id", ids).order("id", { ascending: true })),
  ]);
  const items = (acc.data || []).map((a) => ({ a, info: fuItemInfo(a.exam_id) })).filter((x) => x.info && (fuFilter === "all" || x.info.type === fuFilter))
    .sort((x, y) => new Date(y.a.sent_at || 0) - new Date(x.a.sent_at || 0));
  if (!items.length) { holder.innerHTML = `<div class="empty-state">لم تُرسل أي عناصر لهذا الفصل بعد. أرسلها من «إرسال الدروس والأوراق» أو «الاختبارات الإلكترونية».</div>`; return; }
  window.__fuCtx = { cid, students, res, items };
  holder.innerHTML = items.map((it, n) => fuCard(it, n, students, res)).join("");
  hydrateIcons(holder);
  holder.querySelectorAll("[data-remind]").forEach((b) => (b.onclick = () => fuRemind(+b.dataset.remind)));
  holder.querySelectorAll("[data-sync]").forEach((b) => (b.onclick = () => fuSyncTasks(+b.dataset.sync, true)));
}

function fuBreak(it, students, res) {
  const map = {}; res.filter((r) => r.kind === it.info.kind && r.ref_id === it.info.ref).forEach((r) => (map[String(r.student_id)] = r));
  const done = [], started = [], none = [];
  students.forEach((s) => { const r = map[String(s.id)]; if (!r) none.push({ s }); else if (fuDone(r)) done.push({ s, r }); else started.push({ s, r }); });
  return { done, started, none };
}

function fuCard(it, n, students, res) {
  const b = fuBreak(it, students, res), tot = students.length, pct = Math.round((b.done.length / tot) * 100);
  const due = it.a.due_at ? new Date(it.a.due_at) : null, late = due && due < new Date() && b.done.length < tot;
  const sc = (r) => { const p = Math.round((100 * r.score) / (r.max || 1)); return `<b class="fu-sc ${p >= 80 ? "g" : p >= 50 ? "m" : "l"}">${Math.round(r.score * 10) / 10}/${r.max} · ${p}%</b>`; };
  const names = (arr, f) => arr.length ? arr.map((x) => `<li><span>${fuEsc(x.s.full_name)}</span>${f ? f(x) : ""}</li>`).join("") : `<li class="fu-empty">لا أحد</li>`;
  return `<div class="fu-card ${late ? "late" : ""}">
    <div class="fu-top"><span class="fu-badge t-${it.info.type}">${it.info.badge}</span><h4>${fuEsc(it.info.title)}</h4></div>
    <div class="fu-meta">${it.info.unit ? fuEsc(it.info.unit) + " · " : ""}أُرسلت ${it.a.sent_at ? fuDate(it.a.sent_at) : "—"}${due ? ` · التسليم حتى ${fuDate(it.a.due_at)}` : ""}${late ? ` <em>متأخر</em>` : ""}</div>
    <div class="fu-bar"><i style="width:${pct}%"></i></div>
    <div class="fu-stats"><span class="ok">سلّم ${b.done.length}</span><span class="wip">بدأ ${b.started.length}</span><span class="no">لم يبدأ ${b.none.length}</span><span class="of">من ${tot}</span></div>
    <details class="fu-d"><summary>سلّموا (${b.done.length})</summary><ul>${names(b.done, (x) => (it.info.type === "ls" ? `<small>${fuAgo(x.r.updated_at)}</small>` : sc(x.r) + `<small>${fuAgo(x.r.updated_at)}</small>`))}</ul></details>
    <details class="fu-d" ${b.none.length + b.started.length && b.done.length ? "open" : ""}><summary>لم يسلّموا (${b.none.length + b.started.length})</summary><ul>${names(b.started, () => `<small class="wip">بدأ ولم يكمل</small>`)}${names(b.none)}</ul></details>
    <div class="fu-act">
      ${b.none.length + b.started.length ? `<button class="btn-add" data-remind="${n}">${icon("note", 14)} نسخ رسالة تذكير للمتأخرين</button>` : ""}
      ${it.info.type === "ws" ? `<button class="btn-add" data-sync="${n}">${icon("check", 14)} اعتماد الدرجات في المهام الأدائية</button>` : ""}
    </div></div>`;
}

function fuRemind(n) {
  const { cid, students, res, items } = window.__fuCtx, it = items[n], b = fuBreak(it, students, res);
  const miss = b.started.concat(b.none).map((x) => "• " + x.s.full_name).join("\n");
  const link = it.info.type === "ws" ? learnWsLink(cid, it.info.ref) : it.info.type === "ls" ? learnStudentLink(cid, "lessons") : learnStudentLink(cid, "");
  learnCopy(`السلام عليكم ورحمة الله وبركاته\nتذكير: لم يسلّم بعد في «${it.info.title}»:\n${miss}\n\nالرابط: ${link}\nنرجو إنجازه في أقرب وقت. بارك الله فيكم.`, "تم نسخ رسالة التذكير — الصقها في واتساب");
}

/* اعتماد درجات ورقة العمل في عمود «المهام الأدائية» للحصة المرتبطة بالدرس */
async function fuSyncTasks(n, say) {
  const { cid, students, res, items } = window.__fuCtx, it = items[n];
  const { data: sess } = await supabaseClient.from("class_sessions").select("id").eq("class_id", cid).eq("lesson_key", it.info.ref).eq("session_kind", "continuous");
  if (!sess || !sess.length) { if (say) alert("لا توجد حصة في «سجل المتابعة» مرتبطة بهذا الدرس لهذا الفصل.\nأنشئ حصة مستمرة واختر هذا الدرس، ثم أعد الضغط."); return 0; }
  const b = fuBreak(it, students, res);
  const { data: old } = await supabaseClient.from("session_scores").select("student_id, tasks").eq("session_id", sess[0].id);
  const have = {}; (old || []).forEach((o) => (have[String(o.student_id)] = o.tasks));
  const rows = b.done.map((x) => ({ session_id: sess[0].id, student_id: x.s.id, tasks: Math.round((x.r.score / (x.r.max || 1)) * 20) / 2 }))
    .filter((r) => have[String(r.student_id)] == null || have[String(r.student_id)] < r.tasks);
  if (rows.length) { const { error } = await supabaseClient.from("session_scores").upsert(rows, { onConflict: "session_id,student_id" }); if (error) { if (say) alert("تعذر الاعتماد: " + error.message); return 0; } }
  if (say) alert(`تم اعتماد ${rows.length} طالب في المهام الأدائية (من 10).`);
  return rows.length;
}

/* ============ التنبيهات ============ */
const FU_SEEN = "mh_t_seen";
let fuEvents = [], fuLast = 0, fuTimer = null;
function fuSeen() { try { return +localStorage.getItem(FU_SEEN) || 0; } catch (e) { return 0; } }
function fuBeep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = 880; g.gain.setValueAtTime(.15, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .4); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .4); } catch (e) {} }
function fuToast(t) {
  let h = document.getElementById("fuToast"); if (!h) { h = document.createElement("div"); h.id = "fuToast"; document.body.appendChild(h); }
  const d = document.createElement("div"); d.className = "fu-toast"; d.innerHTML = t; h.appendChild(d); setTimeout(() => d.remove(), 7000);
  d.onclick = () => { d.remove(); const l = document.querySelector('.nav-link[data-section="followup"]'); if (l) l.click(); };
}
function fuText(e) {
  const nm = fuEsc(e.name || "طالب"), cl = e.cls ? ` <small>(${fuEsc(e.cls)})</small>` : "";
  if (e.kind === "lab") return `<b>${nm}</b>${cl} اجتاز تحدي المعمل <b>${fuEsc(e.ref)}</b>`;
  const what = e.kind === "worksheet" ? "ورقة عمل" : e.kind === "lesson" ? "درس" : "اختباراً";
  const sc = e.kind === "lesson" ? "" : ` — <b>${Math.round(e.score * 10) / 10}/${e.max}</b>`;
  return `<b>${nm}</b>${cl} سلّم ${what} «${fuEsc(e.title)}»${sc}`;
}
async function fuFetch() {
  const [r, l] = await Promise.all([
    supabaseClient.from("mh_results").select("student_id, student_name, class_name, kind, ref_id, title, score, max, detail, updated_at").order("updated_at", { ascending: false }).limit(60),
    supabaseClient.from("lab_progress").select("student_id, class_id, challenge_id, passed_at").eq("passed", true).order("passed_at", { ascending: false }).limit(25),
  ]);
  const ev = [];
  (r.data || []).filter(fuDone).forEach((x) => {
    const info = fuItemInfo((x.kind === "worksheet" ? "ws:" : x.kind === "lesson" ? "ls:" : "") + x.ref_id);
    ev.push({ kind: x.kind, name: x.student_name, cls: x.class_name, title: x.title || (info && info.title) || x.ref_id, ref: x.ref_id, score: x.score, max: x.max, ts: new Date(x.updated_at).getTime() });
  });
  const lab = (l.data || []).filter((x) => x.passed_at);
  if (lab.length) {
    const ids = [...new Set(lab.map((x) => String(x.student_id)))];
    const { data: ss } = await supabaseClient.from("students").select("id, full_name, class_id").in("id", ids);
    const { data: cs } = await supabaseClient.from("classes").select("id, title");
    const sm = {}; (ss || []).forEach((s) => (sm[String(s.id)] = s)); const cm = {}; (cs || []).forEach((c) => (cm[String(c.id)] = c.title));
    lab.forEach((x) => { const s = sm[String(x.student_id)]; ev.push({ kind: "lab", name: s ? s.full_name : "", cls: s ? cm[String(s.class_id)] : "", ref: x.challenge_id, ts: new Date(x.passed_at).getTime() }); });
  }
  return ev.sort((a, b) => b.ts - a.ts).slice(0, 40);
}
function fuPaint() {
  const bell = document.getElementById("fuBell"); if (!bell) return;
  const seen = fuSeen(), n = fuEvents.filter((e) => e.ts > seen).length;
  const bd = bell.querySelector(".bd"); bd.textContent = n > 99 ? "99+" : n; bd.style.display = n ? "flex" : "none"; bell.classList.toggle("has", n > 0);
  const p = document.getElementById("fuPanel");
  if (p && p.classList.contains("on")) p.innerHTML = fuPanelHtml();
}
function fuPanelHtml() {
  const seen = fuSeen();
  const canNotif = "Notification" in window && Notification.permission === "default";
  return `<div class="fp-h"><b>آخر ما سلّمه الطلاب</b><button id="fpRead">تعليم الكل كمقروء</button></div>
   <div class="fp-l">${fuEvents.length ? fuEvents.map((e) => `<div class="fp-i ${e.ts > seen ? "new" : ""}"><div>${fuText(e)}</div><small>${fuAgo(new Date(e.ts).toISOString())}</small></div>`).join("") : `<div class="empty-state" style="padding:20px">لا توجد تسليمات بعد</div>`}</div>
   <div class="fp-f"><button id="fpGo">فتح «متابعة التسليم»</button>${canNotif ? `<button id="fpNotif">تفعيل تنبيهات المتصفح</button>` : ""}</div>`;
}
async function fuPoll(first) {
  try {
    const ev = await fuFetch(); const prev = fuLast;
    fuEvents = ev; if (first) fuLast = ev.length ? ev[0].ts : Date.now();
    else {
      const fresh = ev.filter((e) => e.ts > prev);
      if (fresh.length) {
        fuLast = ev[0].ts; fuBeep();
        fresh.slice(0, 3).forEach((e) => fuToast("🔔 " + fuText(e)));
        if (fresh.length > 3) fuToast("🔔 و" + (fresh.length - 3) + " تسليمات أخرى");
        try { if ("Notification" in window && Notification.permission === "granted") new Notification("تسليم جديد", { body: fresh[0].name + " — " + (fresh[0].title || fresh[0].ref) }); } catch (e) {}
      }
    }
    fuPaint();
  } catch (e) {}
}
function fuInit() {
  if (document.getElementById("fuBell") || !window.supabaseClient) return;
  const top = document.querySelector(".topbar"), chip = document.querySelector(".user-chip"); if (!top) return;
  const w = document.createElement("div"); w.className = "fu-bellwrap";
  w.innerHTML = `<button id="fuBell" class="fu-bell" aria-label="التنبيهات">${icon("bell", 20)}<span class="bd" style="display:none">0</span></button><div id="fuPanel" class="fu-panel"></div>`;
  top.insertBefore(w, chip); hydrateIcons(w);
  const p = document.getElementById("fuPanel");
  document.getElementById("fuBell").onclick = (ev) => {
    ev.stopPropagation(); p.classList.toggle("on"); if (p.classList.contains("on")) p.innerHTML = fuPanelHtml();
  };
  p.onclick = (ev) => {
    ev.stopPropagation(); const id = ev.target.id;
    if (id === "fpRead") { try { localStorage.setItem(FU_SEEN, String(Date.now())); } catch (e) {} fuPaint(); }
    if (id === "fpGo") { p.classList.remove("on"); try { localStorage.setItem(FU_SEEN, String(Date.now())); } catch (e) {} fuPaint(); const l = document.querySelector('.nav-link[data-section="followup"]'); if (l) l.click(); }
    if (id === "fpNotif") Notification.requestPermission().then(() => (p.innerHTML = fuPanelHtml()));
  };
  document.addEventListener("click", () => p.classList.remove("on"));
  fuPoll(true); fuTimer = setInterval(() => fuPoll(false), 30000);
}
window.addEventListener("load", () => setTimeout(() => { try { if (document.getElementById("teacherNav")) fuInit(); } catch (e) {} }, 2000));
