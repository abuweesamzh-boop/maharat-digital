/* قسم «الدروس التفاعلية» في لوحة المعلم: روابط الفصول + التحكم بالاختبارات + نتائج الطلاب */
let interClassId = null, interGrade = "1";
const interGp = () => (interGrade === "2" ? "2" : "");
function interOpen(page, q, g) { const gp = g === undefined ? interGp() : (g === "2" ? "2" : ""); window.open(learnBase() + (page === "lessons" ? "lessons/index" : page) + gp + ".html" + (q || ""), "_blank"); }

async function renderInteractiveSection() {
  document.getElementById("pageTitle").textContent = "الدروس التفاعلية";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("*").order("created_at", { ascending: true });
  const list = classes || [];
  if (!interClassId || !list.find((c) => String(c.id) === String(interClassId))) interClassId = list[0] ? list[0].id : null;
  interGrade = learnGradeOf(list.find((c) => String(c.id) === String(interClassId)));
  area.innerHTML = `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>${icon("rocket")} منصة الطالب التفاعلية</h3></div>
      <p style="color:var(--text-muted); font-size:13px; line-height:1.9; margin-bottom:12px;">يدخل الطالب من <b>رابط فصله</b> فيختار اسمه، ثم يصل إلى الدروس التفاعلية والمعمل الافتراضي وأوراق العمل والاختبارات. تظهر نتائجه هنا وتُسحب إلى سجل المتابعة من داخل <b>الحصة</b> المرتبطة بالدرس (المهام الأدائية / التطبيق العملي / الاختبارات).</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:8px;"><b style="min-width:120px">1️⃣ الأول المتوسط</b>
        <button class="btn-add" onclick="interOpen('lessons','','1')">${icon("folder", 14)} الدروس</button>
        <button class="btn-add" onclick="interOpen('lab','?preview=1','1')">${icon("rocket", 14)} المعمل</button>
        <button class="btn-add" onclick="interOpen('worksheets','?preview=1','1')">${icon("note", 14)} أوراق العمل</button></div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;"><b style="min-width:120px">2️⃣ الثاني المتوسط</b>
        <button class="btn-add" onclick="interOpen('lessons','','2')">${icon("folder", 14)} الدروس</button>
        <button class="btn-add" onclick="interOpen('lab','?preview=1','2')">${icon("rocket", 14)} المعمل</button>
        <button class="btn-add" onclick="interOpen('worksheets','?preview=1','2')">${icon("note", 14)} أوراق العمل</button></div>
    </div>
    ${list.length === 0 ? `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>` : `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>اختر الفصل <span style="font-size:12px;background:var(--navy,#1B2F6B);color:#fff;border-radius:10px;padding:2px 10px;margin-inline-start:8px">${learnGradeName(interGrade)}</span></h3>
        <select id="interClass" style="${LEARN_SELECT_STYLE} max-width:280px;">${list.map((c) => `<option value="${c.id}" ${String(c.id) === String(interClassId) ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button class="btn-add" id="interCopy">${icon("link", 14)} نسخ رابط طلاب هذا الفصل</button>
        <span id="interLinkTxt" style="font-size:12px; color:var(--text-muted); direction:ltr; word-break:break-all;"></span>
      </div>
    </div>
    <div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>${icon("note")} إرسال ورقة عمل للطلاب</h3></div>
      <p style="color:var(--text-muted); font-size:12.5px; line-height:1.9; margin-bottom:10px;">اختر الدرس ثم انسخ الرابط أو الرسالة الجاهزة وأرسلها للطلاب (واتساب/منصة المدرسة). يحل الطالب الورقة ويسلّمها وتظهر درجته هنا، ثم <b>تُسحب تلقائياً إلى «المهام الأدائية»</b> عند فتح الحصة المرتبطة بالدرس في سجل المتابعة.</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <select id="interWs" style="${LEARN_SELECT_STYLE} max-width:360px;">${learnWsOptions(interGrade)}</select>
        <button class="btn-add" id="interWsCopy">${icon("link", 14)} نسخ رابط الورقة</button>
        <button class="btn-add" id="interWsMsg">${icon("note", 14)} نسخ رسالة جاهزة</button>
        <button class="btn-add" id="interWsPrint">${icon("folder", 14)} طباعة الورقة</button>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
        <button class="btn-secondary" style="width:auto; padding:8px 14px;" id="interLessonsCopy">رابط الدروس</button>
        <button class="btn-secondary" style="width:auto; padding:8px 14px;" id="interLabCopy">رابط المعمل الافتراضي</button>
        <button class="btn-secondary" style="width:auto; padding:8px 14px;" id="interWsAllCopy">رابط كل أوراق العمل</button>
      </div></div>
    <div class="section-card"><div class="section-head"><h3>${icon("chart")} نتائج الطلاب</h3></div><div id="interResults"><div class="empty-state">جاري التحميل...</div></div></div>`}`;
  hydrateIcons(area);
  if (!list.length) return;
  document.getElementById("interClass").addEventListener("change", (e) => { interClassId = e.target.value; renderInteractiveSection(); });
  document.getElementById("interCopy").addEventListener("click", () => learnCopy(learnStudentLink(interClassId, null), "تم نسخ رابط الطلاب"));
  const wsKey = () => document.getElementById("interWs").value;
  const clsName = () => { const o = document.getElementById("interClass"); return o ? o.options[o.selectedIndex].text : ""; };
  document.getElementById("interWsCopy").addEventListener("click", () => learnCopy(learnWsLink(interClassId, wsKey()), "تم نسخ رابط الورقة — أرسله للطلاب"));
  document.getElementById("interWsMsg").addEventListener("click", () => {
    const l = learnLesson(wsKey());
    learnCopy(`السلام عليكم ورحمة الله وبركاته\nطلابي الأعزاء (${clsName()})\nحلّوا ورقة العمل التفاعلية: «${l ? l.title : ""}»\nالرابط: ${learnWsLink(interClassId, wsKey())}\nاختر اسمك ثم أجب وسلّم الورقة وستُسجَّل درجتك تلقائياً.\nالمعلم: ${LEARN_TEACHER}`, "تم نسخ الرسالة — الصقها وأرسلها");
  });
  document.getElementById("interWsPrint").addEventListener("click", () => window.open(learnBase() + (learnG2(wsKey()) ? "print2.html" : "print.html") + "?w=" + wsKey() + "&f=1&key=0", "_blank"));
  document.getElementById("interLessonsCopy").addEventListener("click", () => learnCopy(learnStudentLink(interClassId, "lessons"), "تم نسخ رابط الدروس"));
  document.getElementById("interLabCopy").addEventListener("click", () => learnCopy(learnStudentLink(interClassId, "lab"), "تم نسخ رابط المعمل"));
  document.getElementById("interWsAllCopy").addEventListener("click", () => learnCopy(learnStudentLink(interClassId, "ws"), "تم نسخ رابط أوراق العمل"));
  interLoadClass();
}

async function interLoadClass() {
  const cid = String(interClassId);
  document.getElementById("interLinkTxt").textContent = learnStudentLink(cid, null);
  interLoadResults(cid);
}

async function interLoadResults(cid) {
  const holder = document.getElementById("interResults"); if (!holder) return;
  const { data: studs } = await supabaseClient.from("students").select("id, full_name").eq("class_id", cid).order("full_name", { ascending: true });
  const students = studs || [];
  if (!students.length) { holder.innerHTML = `<div class="empty-state">لا يوجد طلاب في هذا الفصل</div>`; return; }
  const ids = students.map((s) => String(s.id));
  const [lab, res] = await Promise.all([
    fetchAllPages(() => supabaseClient.from("lab_progress").select("student_id, challenge_id, xp, passed").eq("passed", true).in("student_id", ids).order("id", { ascending: true })),
    fetchAllPages(() => supabaseClient.from("mh_results").select("student_id, kind, ref_id, score, max, detail").in("student_id", ids).order("id", { ascending: true })),
  ]);
  const rows = students.map((s) => {
    const id = String(s.id), g2 = interGrade === "2", l = lab.filter((x) => String(x.student_id) === id && String(x.challenge_id).indexOf("g2") === 0 === g2), r = res.filter((x) => String(x.student_id) === id && String(x.ref_id || "").indexOf("g2") === 0 === g2);
    const ws = r.filter((x) => x.kind === "worksheet"), ex = r.filter((x) => x.kind.startsWith("exam"));
    return { s, xp: l.reduce((a, b) => a + (b.xp || 0), 0), ch: l.length, wsn: ws.length, wsa: ws.length ? Math.round(ws.reduce((a, b) => a + 100 * b.score / (b.max || 1), 0) / ws.length) : null, ln: r.filter((x) => x.kind === "lesson").length, ex };
  });
  holder.innerHTML = `<div class="grade-table-wrap"><table class="grade-table"><thead><tr><th>الطالب</th><th>المعمل XP</th><th>التحديات</th><th>أوراق العمل</th><th>متوسطها</th><th>الدروس</th></tr></thead><tbody>${rows.map((r) => `
    <tr><td class="student-name-cell">${escapeHtml(r.s.full_name)}</td><td>${r.xp}</td><td>${r.ch}/${interGrade === "2" ? 24 : 35}</td><td>${r.wsn}</td><td>${r.wsa === null ? "—" : r.wsa + "%"}</td><td>${r.ln}</td>
</tr>`).join("")}</tbody></table></div>`;
}
