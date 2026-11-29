/* قسم «الدروس التفاعلية» في لوحة المعلم: روابط الفصول + التحكم بالاختبارات + نتائج الطلاب */
let interClassId = null;

async function renderInteractiveSection() {
  document.getElementById("pageTitle").textContent = "الدروس التفاعلية";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("id, title").order("created_at", { ascending: true });
  const list = classes || [];
  if (!interClassId || !list.find((c) => String(c.id) === String(interClassId))) interClassId = list[0] ? list[0].id : null;
  area.innerHTML = `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>${icon("rocket")} منصة الطالب التفاعلية</h3></div>
      <p style="color:var(--text-muted); font-size:13px; line-height:1.9; margin-bottom:12px;">يدخل الطالب من <b>رابط فصله</b> فيختار اسمه، ثم يصل إلى الدروس التفاعلية والمعمل الافتراضي وأوراق العمل والاختبارات. تظهر نتائجه هنا وتُسحب إلى سجل المتابعة من داخل <b>الحصة</b> المرتبطة بالدرس (المهام الأدائية / التطبيق العملي / الاختبارات).</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="btn-add" onclick="window.open(learnBase()+'lessons/index.html','_blank')">${icon("folder", 14)} معاينة الدروس التفاعلية</button>
        <button class="btn-add" onclick="window.open(learnBase()+'lab.html?preview=1','_blank')">${icon("rocket", 14)} معاينة المعمل الافتراضي</button>
        <button class="btn-add" onclick="window.open(learnBase()+'worksheets.html?preview=1','_blank')">${icon("note", 14)} معاينة أوراق العمل</button>
      </div>
    </div>
    ${list.length === 0 ? `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>` : `
    <div class="section-card" style="margin-bottom:18px;">
      <div class="section-head"><h3>اختر الفصل</h3>
        <select id="interClass" style="${LEARN_SELECT_STYLE} max-width:280px;">${list.map((c) => `<option value="${c.id}" ${String(c.id) === String(interClassId) ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button class="btn-add" id="interCopy">${icon("link", 14)} نسخ رابط طلاب هذا الفصل</button>
        <span id="interLinkTxt" style="font-size:12px; color:var(--text-muted); direction:ltr; word-break:break-all;"></span>
      </div>
    </div>
    <div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>${icon("edit")} التحكم بالاختبارات الإلكترونية</h3></div><div id="interExams"></div></div>
    <div class="section-card"><div class="section-head"><h3>${icon("chart")} نتائج الطلاب</h3></div><div id="interResults"><div class="empty-state">جاري التحميل...</div></div></div>`}`;
  hydrateIcons(area);
  if (!list.length) return;
  document.getElementById("interClass").addEventListener("change", (e) => { interClassId = e.target.value; interLoadClass(); });
  document.getElementById("interCopy").addEventListener("click", () => learnCopy(learnStudentLink(interClassId), "تم نسخ رابط الطلاب"));
  interLoadClass();
}

async function interLoadClass() {
  const cid = String(interClassId);
  document.getElementById("interLinkTxt").textContent = learnStudentLink(cid);
  interLoadExams(cid);
  interLoadResults(cid);
}

async function interLoadExams(cid) {
  const holder = document.getElementById("interExams"); if (!holder) return;
  const { data } = await supabaseClient.from("mh_exam_access").select("exam_id, open").eq("class_id", cid);
  const ac = {}; (data || []).forEach((a) => (ac[a.exam_id] = a.open));
  holder.innerHTML = `<table class="grade-table"><thead><tr><th>الاختبار</th><th>النوع</th><th>الحالة</th><th></th></tr></thead><tbody>${LEARN_EXAMS.map((e) => `
    <tr><td style="text-align:right">${escapeHtml(e.t)}</td><td>${e.kind === "written_exam" ? "تحريري" : "عملي"}</td>
    <td><span style="font-weight:800; color:${ac[e.id] ? "#047857" : "#B91C1C"}">${ac[e.id] ? "مفتوح" : "مغلق"}</span></td>
    <td><button class="btn-add" style="padding:6px 14px;" data-x="${e.id}" data-o="${ac[e.id] ? 0 : 1}">${ac[e.id] ? "إغلاق" : "فتح"}</button></td></tr>`).join("")}</tbody></table>
    <p style="color:var(--text-muted); font-size:11.5px; margin-top:8px;">افتح الاختبار وقت الحصة فقط. لكل طالب محاولة واحدة.</p>`;
  holder.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await supabaseClient.from("mh_exam_access").upsert({ exam_id: b.dataset.x, class_id: cid, open: b.dataset.o === "1" }, { onConflict: "exam_id,class_id" });
    if (error) { alert("تعذر التغيير: " + error.message); return; }
    interLoadExams(cid);
  }));
}

async function interLoadResults(cid) {
  const holder = document.getElementById("interResults"); if (!holder) return;
  const { data: studs } = await supabaseClient.from("students").select("id, full_name").eq("class_id", cid).order("full_name", { ascending: true });
  const students = studs || [];
  if (!students.length) { holder.innerHTML = `<div class="empty-state">لا يوجد طلاب في هذا الفصل</div>`; return; }
  const ids = students.map((s) => String(s.id));
  const [lab, res] = await Promise.all([
    fetchAllPages(() => supabaseClient.from("lab_progress").select("student_id, xp, passed").eq("passed", true).in("student_id", ids).order("id", { ascending: true })),
    fetchAllPages(() => supabaseClient.from("mh_results").select("student_id, kind, ref_id, score, max, detail").in("student_id", ids).order("id", { ascending: true })),
  ]);
  const rows = students.map((s) => {
    const id = String(s.id), l = lab.filter((x) => String(x.student_id) === id), r = res.filter((x) => String(x.student_id) === id);
    const ws = r.filter((x) => x.kind === "worksheet"), ex = r.filter((x) => x.kind.startsWith("exam"));
    return { s, xp: l.reduce((a, b) => a + (b.xp || 0), 0), ch: l.length, wsn: ws.length, wsa: ws.length ? Math.round(ws.reduce((a, b) => a + 100 * b.score / (b.max || 1), 0) / ws.length) : null, ln: r.filter((x) => x.kind === "lesson").length, ex };
  });
  holder.innerHTML = `<div class="grade-table-wrap"><table class="grade-table"><thead><tr><th>الطالب</th><th>المعمل XP</th><th>التحديات</th><th>أوراق العمل</th><th>متوسطها</th><th>الدروس</th><th>الاختبارات الإلكترونية</th></tr></thead><tbody>${rows.map((r) => `
    <tr><td class="student-name-cell">${escapeHtml(r.s.full_name)}</td><td>${r.xp}</td><td>${r.ch}/35</td><td>${r.wsn}</td><td>${r.wsa === null ? "—" : r.wsa + "%"}</td><td>${r.ln}</td>
    <td style="text-align:right">${r.ex.length ? r.ex.map((x) => {
      const e = learnExam(x.ref_id), started = x.detail && x.detail.status === "started";
      return `<span style="display:inline-flex; gap:4px; align-items:center; margin:2px 0;">${escapeHtml(e ? e.t.replace(/^اختبار /, "") : x.ref_id)}: <b>${started ? "بدأ" : x.score + "/" + x.max}</b> <button class="sess-act" title="السماح بإعادة الاختبار" data-reset="${r.s.id}|${x.kind}|${x.ref_id}">↺</button></span><br>`;
    }).join("") : "—"}</td></tr>`).join("")}</tbody></table></div>`;
  holder.querySelectorAll("[data-reset]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("حذف نتيجة هذا الاختبار والسماح للطالب بإعادته؟")) return;
    const [sid, kind, ref] = b.dataset.reset.split("|");
    const { error } = await supabaseClient.from("mh_results").delete().eq("student_id", sid).eq("kind", kind).eq("ref_id", ref);
    if (error) { alert("تعذر الحذف: " + error.message); return; }
    interLoadResults(cid);
  }));
}
