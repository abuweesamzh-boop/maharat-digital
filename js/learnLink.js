/* ربط الدروس التفاعلية (مجلد learn/) بسجل المتابعة: الحصص والمهام الأدائية والاختبارات */
const LEARN_SELECT_STYLE = "width:100%; background:var(--bg-surface); border:1px solid var(--border-soft); border-radius:10px; padding:11px 12px; color:var(--text-primary); font-family:var(--font-body);";
function learnRound(v) { return Math.round(v * 2) / 2; }
function learnCopy(text, msg) {
  const done = () => alert(msg || "تم نسخ الرابط");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => prompt("انسخ الرابط:", text));
  else prompt("انسخ الرابط:", text);
}
function learnStudentLink(classId, go, extra, grade) { const g2 = grade === "2" || grade === 2 || (!grade && learnG2(extra)); return learnBase() + "login.html?c=" + encodeURIComponent(classId) + (go ? "&go=" + go : "") + (extra ? "&ws=" + encodeURIComponent(extra) : "") + (g2 ? "&g=2" : ""); }
function learnWsLink(classId, lessonKey) { return learnStudentLink(classId, "ws", lessonKey); }

/* حقل اختيار الدرس/الاختبار داخل نافذة إنشاء/تعديل الحصة */
function learnPickerHtml(kind, selected) {
  if (kind === "continuous") {
    return `<div class="field"><label>اختر الدرس من الدروس التفاعلية</label><select id="learn_pick" style="${LEARN_SELECT_STYLE}">${learnLessonOptions(selected)}</select></div>`;
  }
  return `<div class="field"><label>اختر الاختبار الإلكتروني (اختياري)</label><select id="learn_pick" style="${LEARN_SELECT_STYLE}">${learnExamOptions(kind, selected)}</select></div>`;
}
function learnWirePicker(kind, titleInputId) {
  const sel = document.getElementById("learn_pick"), inp = document.getElementById(titleInputId);
  if (!sel || !inp) return;
  sel.addEventListener("change", () => {
    const key = sel.value; if (!key) return;
    const item = kind === "continuous" ? learnLesson(key) : learnExam(key);
    if (item) inp.value = item.title || item.t;
  });
}
function learnPickedKey() { const s = document.getElementById("learn_pick"); return s && s.value ? s.value : null; }

/* شريط الربط داخل صفحة رصد الدرجات */
function renderLearnBar(sess, kind, students) {
  const holder = document.getElementById("learnBar");
  if (!holder) return;
  const key = sess && sess.lesson_key;
  if (!key) { holder.innerHTML = ""; return; }
  const isCont = kind === "continuous";
  const item = isCont ? learnLesson(key) : learnExam(key);
  if (!item) { holder.innerHTML = ""; return; }
  const hasLab = isCont && LEARN_LAB_MAP[key];
  holder.innerHTML = `
    <div class="section-card learn-bar" style="margin-bottom:16px; border-inline-start:4px solid var(--gold);">
      <div class="section-head"><h3>${icon("rocket")} مرتبط بالدروس التفاعلية: ${escapeHtml(item.title || item.t)}</h3></div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${isCont ? `<button type="button" class="btn-add" id="lbOpen">${icon("link", 14)} فتح الدرس التفاعلي</button>
          <button type="button" class="btn-add" id="lbWs">${icon("note", 14)} سحب ورقة العمل ← المهام الأدائية</button>
          ${hasLab ? `<button type="button" class="btn-add" id="lbLab">${icon("check", 14)} سحب المعمل ← التطبيق العملي</button>` : ""}`
        : `<button type="button" class="btn-add" id="lbToggle">…</button>
          <button type="button" class="btn-add" id="lbExam">${icon("check", 14)} نتائج هذا الاختبار (صفحة الاختبارات الإلكترونية)</button>
          <button type="button" class="btn-add" id="lbPrint">${icon("note", 14)} طباعة نماذج ورقية</button>`}
        <button type="button" class="btn-secondary" id="lbLink">${icon("link", 14)} نسخ رابط الطلاب</button>
      </div>
      <p id="learnAutoMsg" style="margin-top:10px; font-weight:700; color:var(--text-primary); font-size:12.5px;"></p><p style="color:var(--text-muted); font-size:11.5px; margin-top:6px; line-height:1.8;">بعد السحب راجع الدرجات ثم اضغط «حفظ الكل». ${isCont ? "ورقة العمل تُحتسب في عمود المهام الأدائية (من 10)." : "تُحوَّل درجة الاختبار الإلكتروني إلى الدرجة من 30."}</p>
    </div>`;
  hydrateIcons(holder);
  const classId = sess.class_id;
  document.getElementById("lbLink").onclick = () => learnCopy(learnStudentLink(classId, null, null, learnG2(key) ? "2" : ""), "تم نسخ رابط الطلاب — أرسله لهم");
  if (isCont) {
    document.getElementById("lbOpen").onclick = () => window.open(learnBase() + "lessons/" + key + ".html", "_blank");
    document.getElementById("lbWs").onclick = () => learnPullWorksheet(key, students);
    learnPullWorksheet(key, students, true);
    const lb = document.getElementById("lbLab"); if (lb) lb.onclick = () => learnPullLab(key, students);
  } else {
    learnWireExamToggle(key, classId);
    document.getElementById("lbExam").onclick = () => { if (typeof examResGo === "function") examResGo(classId, key); };
    document.getElementById("lbPrint").onclick = () => window.open(learnBase() + (learnG2(key) ? "print2.html" : "print.html") + "?e=" + key + "&f=2", "_blank");
  }
}

async function learnPullWorksheet(key, students, auto) {
  const ids = students.map((s) => String(s.id));
  const { data, error } = await supabaseClient.from("mh_results").select("student_id, score, max").eq("kind", "worksheet").eq("ref_id", key).in("student_id", ids);
  if (error) { alert("تعذر سحب الدرجات: " + error.message); return; }
  const map = {}; (data || []).forEach((r) => (map[String(r.student_id)] = r));
  const missing = ids.filter((id) => !map[id]).length;
  const zero = !auto && missing > 0 && confirm(`${missing} طالب لم يسلّموا ورقة العمل بعد.\nهل تسجّل لهم (0) كـ «لم ينفذ»؟\n(إلغاء = تترك درجاتهم كما هي)`);
  let n = 0;
  document.querySelectorAll('#gradeTableBody .score-chips[data-field="tasks"]').forEach((g) => {
    const r = map[g.dataset.student];
    if (r) { setCircValue(g, String(learnRound((r.score / (r.max || 1)) * 10))); n++; }
    else if (zero) setCircValue(g, "0");
  });
  if (auto) {
    const m = document.getElementById("learnAutoMsg");
    if (n > 0) {
      if (m) m.innerHTML = `✅ سُحبت تلقائياً درجات <b>${n}</b> طالب من ورقة العمل إلى «المهام الأدائية» (${missing} لم يسلّموا بعد). راجع الحضور ثم اضغط <b>حفظ الكل</b>.`;
    } else if (m) m.innerHTML = `⏳ لم يسلّم أي طالب ورقة هذا الدرس بعد (${missing} طالب). ستُسحب الدرجات تلقائياً عند فتح الحصة بعد التسليم.`;
    return;
  }
  alert(`تم تحديث ${n} طالب من ورقة العمل. راجع ثم اضغط «حفظ الكل».`);
}

async function learnPullLab(key, students) {
  const ch = LEARN_LAB_MAP[key] || [];
  const ids = students.map((s) => String(s.id));
  const { data, error } = await supabaseClient.from("lab_progress").select("student_id, challenge_id, passed").eq("passed", true).in("student_id", ids).in("challenge_id", ch);
  if (error) { alert("تعذر سحب الدرجات: " + error.message); return; }
  const cnt = {}; (data || []).forEach((r) => (cnt[String(r.student_id)] = (cnt[String(r.student_id)] || 0) + 1));
  let n = 0;
  document.querySelectorAll('#gradeTableBody .score-chips[data-field="practical"]').forEach((g) => {
    const c = cnt[g.dataset.student] || 0;
    setCircValue(g, String(learnRound((c / ch.length) * 10))); if (c) n++;
  });
  alert(`تم احتساب التطبيق العملي من تحديات المعمل (${ch.length} تحدياً) — ${n} طالب لديهم إنجاز. راجع ثم اضغط «حفظ الكل».`);
}

async function learnPullExam(key, kind, students) {
  const ids = students.map((s) => String(s.id));
  const dbKind = kind === "written_exam" ? "exam_written" : "exam_practical";
  const { data, error } = await supabaseClient.from("mh_results").select("student_id, score, max, detail").eq("kind", dbKind).eq("ref_id", key).in("student_id", ids);
  if (error) { alert("تعذر سحب الدرجات: " + error.message); return; }
  const map = {}; (data || []).forEach((r) => (map[String(r.student_id)] = r));
  const missing = ids.filter((id) => !map[id]).length;
  const zero = missing > 0 && confirm(`${missing} طالب لم يؤدوا الاختبار الإلكتروني.\nهل تسجّل لهم (0)؟\n(إلغاء = تترك درجاتهم كما هي)`);
  let n = 0;
  document.querySelectorAll("#gradeTableBody tr[data-student]").forEach((tr) => {
    const inp = tr.querySelector(".grid-input"); if (!inp) return;
    const r = map[tr.dataset.student];
    if (r) { inp.value = String(learnRound((r.score / (r.max || 1)) * 30)); n++; }
    else if (zero) inp.value = "0";
  });
  alert(`تم سحب درجات ${n} طالب (محوّلة من ${"30"}). راجع ثم اضغط «حفظ الكل».`);
}

async function learnWireExamToggle(key, classId) {
  const btn = document.getElementById("lbToggle"); if (!btn) return;
  const cid = String(classId);
  const paint = (open) => { btn.dataset.open = open ? "1" : "0"; btn.innerHTML = open ? `${icon("close", 14)} إغلاق الاختبار على الطلاب (مفتوح الآن)` : `${icon("check", 14)} فتح الاختبار لطلاب هذا الفصل`; hydrateIcons(btn); };
  const { data } = await supabaseClient.from("mh_exam_access").select("open").eq("exam_id", key).eq("class_id", cid);
  paint(!!(data && data[0] && data[0].open));
  btn.onclick = async () => {
    const open = btn.dataset.open !== "1";
    const { error } = await supabaseClient.from("mh_exam_access").upsert({ exam_id: key, class_id: cid, open }, { onConflict: "exam_id,class_id" });
    if (error) { alert("تعذر التغيير: " + error.message); return; }
    paint(open);
  };
}
