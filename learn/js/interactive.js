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
    <div class="pf-hero"><div class="pf-ic">${icon("rocket", 26)}</div><div><h3>منصة الطالب التفاعلية</h3><p>يدخل كل طالب بصفحته الخاصة (باركود أو رمز 8 أرقام) فيرى درجاته وسجل متابعته وملاحظاتك والمهام المرسلة له. لا روابط تُنسخ: أنت ترسل من هنا والطالب يسلّم من منصته.</p></div></div>
    <div class="pf-title">① اختر الفصل</div>
    <div class="pf-classes" id="pfClasses">${list.map((c) => `<button class="pf-c ${String(c.id) === String(interClassId) ? "on" : ""}" data-c="${c.id}">${escapeHtml(c.title)}<small>${learnGradeName(learnGradeOf(c))}</small></button>`).join("")}</div>
    <div class="pf-title">② ماذا تريد أن تفعل؟</div>
    <div class="pf-grid">
      <button class="pf-t t1" onclick="goToSection('unlock')"><span>${icon("upload", 26)}</span><b>إرسال الدروس والأوراق</b><small>حدّد ما يظهر للفصل وموعد التسليم</small></button>
      <button class="pf-t t2" onclick="goToSection('examresults')"><span>${icon("edit", 26)}</span><b>إرسال الاختبارات</b><small>افتح الاختبار الإلكتروني وتابع النتائج</small></button>
      <button class="pf-t t3" id="interCards"><span>${icon("qr", 26)}</span><b>بطاقات دخول الطلاب</b><small>باركود + رمز لكل طالب للطباعة</small></button>
      <button class="pf-t t4" onclick="window.open(learnBase()+'print'+interGp()+'.html','_blank')"><span>${icon("print", 26)}</span><b>طباعة ورقة عمل / اختبار</b><small>نسخة أسئلة فقط أو محلولة</small></button>
    </div>
    <div class="pf-title">③ معاينة المنصة كما يراها الطالب</div>
    <div class="pf-prev">${[["1", "الصف الأول المتوسط"], ["2", "الصف الثاني المتوسط"]].map(([g, n]) => `<div class="pf-pg"><h4>${n}</h4><div>
        <button onclick="interOpen('hub','?preview=1','${g}')">الصفحة الرئيسية</button>
        <button onclick="interOpen('lessons','?preview=1','${g}')">الدروس</button>
        <button onclick="interOpen('worksheets','?preview=1','${g}')">أوراق العمل التفاعلية</button>
        <button onclick="interOpen('lab','?preview=1','${g}')">المعمل</button></div></div>`).join("")}</div>
    ${list.length === 0 ? `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>` : `
    <div class="section-card"><div class="section-head"><h3>${icon("chart")} نتائج الطلاب</h3></div><div id="interResults"><div class="empty-state">جاري التحميل...</div></div></div>`}`;
  hydrateIcons(area);
  if (!list.length) return;
  document.querySelectorAll("#pfClasses .pf-c").forEach((b) => b.addEventListener("click", () => { interClassId = b.dataset.c; renderInteractiveSection(); }));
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
