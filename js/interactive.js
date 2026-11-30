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
  const cur = list.find((c) => String(c.id) === String(interClassId));
  area.innerHTML = `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>${icon("rocket")} منصة الطالب التفاعلية</h3></div>
      <p style="color:var(--text-muted); font-size:16px; line-height:1.9; margin-bottom:14px;">يدخل كل طالب إلى <b>صفحته الخاصة</b> بالباركود أو برمز الدخول (8 أرقام) المطبوع على بطاقته، فيرى درجاته واختباراته والمهام المطلوبة والمنهج وأوراق العمل. لا توجد روابط تُنسخ: <b>أنت ترسل</b> الدرس أو الورقة أو الاختبار إلى الفصل من داخل المنصة، ويسلّمه الطالب من صفحته.</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn-add" onclick="goToSection('unlock')">${icon("upload", 16)} إرسال الدروس والأوراق للفصل</button>
        <button class="btn-add" onclick="goToSection('examresults')">${icon("edit", 16)} إرسال الاختبارات</button>
        <button class="btn-add" id="interCards">${icon("qr", 16)} بطاقات دخول الطلاب (باركود + رمز)</button>
        <button class="btn-secondary" style="width:auto;padding:10px 16px" onclick="window.open(learnBase()+'print'+interGp()+'.html','_blank')">${icon("print", 16)} طباعة ورقة عمل / اختبار</button>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-top:14px;"><b>معاينة المنصة (للمعلم):</b>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('hub','?preview=1','1')">الأول المتوسط</button>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('hub','?preview=1','2')">الثاني المتوسط</button>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('worksheets','?preview=1','1')">أوراق العمل التفاعلية 1</button>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('worksheets','?preview=1','2')">أوراق العمل التفاعلية 2</button>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('lab','?preview=1','1')">المعمل 1</button>
        <button class="btn-secondary" style="width:auto;padding:8px 14px" onclick="interOpen('lab','?preview=1','2')">المعمل 2</button></div>
    </div>
    ${list.length === 0 ? `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>` : `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>اختر الفصل <span style="font-size:14px;background:var(--navy,#1B3A7A);color:#fff;border-radius:10px;padding:2px 10px;margin-inline-start:8px">${learnGradeName(interGrade)}</span></h3>
        <select id="interClass" style="${LEARN_SELECT_STYLE} max-width:280px;">${list.map((c) => `<option value="${c.id}" ${String(c.id) === String(interClassId) ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
    </div>
    <div class="section-card"><div class="section-head"><h3>${icon("chart")} نتائج الطلاب</h3></div><div id="interResults"><div class="empty-state">جاري التحميل...</div></div></div>`}`;
  hydrateIcons(area);
  if (!list.length) return;
  document.getElementById("interClass").addEventListener("change", (e) => { interClassId = e.target.value; renderInteractiveSection(); });
  document.getElementById("interCards").addEventListener("click", () => { const c = list.find((x) => String(x.id) === String(interClassId)); if (c) printClassQRCodes(c.id, c.title); });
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
