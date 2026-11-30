let exSel = null;
/* صفحة «الاختبارات الإلكترونية»: إرسال الاختبار للطلاب + فتح/إغلاق + نتائج الطلاب (منفصلة عن سجل المتابعة) + طباعة وتصدير */
let exClassId = null, exExamId = null, exCache = null;

function examResGo(classId, examId) {
  exClassId = classId; exExamId = examId;
  const link = document.querySelector('.nav-link[data-section="examresults"]');
  if (link) link.click();
}

async function renderExamResultsSection() {
  document.getElementById("pageTitle").textContent = "الاختبارات الإلكترونية";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("*").order("created_at", { ascending: true });
  const list = classes || [];
  if (!exClassId || !list.find((c) => String(c.id) === String(exClassId))) exClassId = list[0] ? list[0].id : null;
  const exG = exSel || learnGradeOf(list.find((c) => String(c.id) === String(exClassId)));
  window.__exG = exG;
  const EXL = LEARN_EXAMS.filter((e) => learnG2(e.id) === (exG === "2"));
  if (!exExamId || (exExamId !== "all" && !EXL.find((e) => e.id === exExamId))) exExamId = EXL[0].id;
  if (!list.length) { area.innerHTML = `<div class="section-card"><div class="empty-state">أضف فصلاً وطلاباً من «سجل المتابعة» أولاً</div></div>`; return; }
  const examOpts = EXL.map((e) => `<option value="${e.id}" ${e.id === exExamId ? "selected" : ""}>${escapeHtml(e.t)}</option>`).join("");
  area.innerHTML = `
    <div class="section-card" style="margin-bottom:18px; border-inline-start:4px solid var(--gold);">
      <div class="section-head"><h3>${icon("edit")} الاختبارات الإلكترونية — ${escapeHtml(LEARN_TEACHER)}</h3></div>
      <p style="color:var(--text-muted); font-size:12.5px; line-height:1.9; margin-bottom:12px;">هذه الصفحة <b>مستقلة عن سجل المتابعة</b>: درجات الاختبارات الإلكترونية تُحفظ هنا فقط للمراجعة والطباعة والتصدير. كل طالب له محاولة واحدة، والاختبار موحّد لجميع الطلاب (نفس الأسئلة من 30 درجة) ويغطي جميع دروس الوحدة.</p>
      <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px;">
        <div class="field"><label>الفصل</label><select id="exClass" style="${LEARN_SELECT_STYLE}">${list.map((c) => `<option value="${c.id}" ${String(c.id) === String(exClassId) ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
        <div class="field"><label>الصف</label><select id="exG" style="${LEARN_SELECT_STYLE}"><option value="1" ${exG === "1" ? "selected" : ""}>الأول المتوسط</option><option value="2" ${exG === "2" ? "selected" : ""}>الثاني المتوسط</option></select></div>
        <div class="field"><label>الاختبار</label><select id="exExam" style="${LEARN_SELECT_STYLE}">${examOpts}<option value="all" ${exExamId === "all" ? "selected" : ""}>— ملخص كل الاختبارات —</option></select></div>
      </div>
    </div>
    <div id="exSend"></div>
    <div class="section-card"><div class="section-head"><h3>${icon("chart")} النتائج</h3><div id="exActs" style="display:flex; gap:8px; flex-wrap:wrap;"></div></div><div id="exBody"><div class="empty-state">جاري التحميل...</div></div></div>`;
  hydrateIcons(area);
  document.getElementById("exG").addEventListener("change", (e) => { exSel = e.target.value; exExamId = null; renderExamResultsSection(); });
  document.getElementById("exClass").addEventListener("change", (e) => { exSel = null; exExamId = null; exClassId = e.target.value; renderExamResultsSection(); });
  document.getElementById("exExam").addEventListener("change", (e) => { exExamId = e.target.value; exLoad(); });
  exLoad();
}

async function exLoad() {
  const cid = String(exClassId);
  const [{ data: acc }, { data: studs }] = await Promise.all([
    supabaseClient.from("mh_exam_access").select("exam_id, open").eq("class_id", cid),
    supabaseClient.from("students").select("id, full_name").eq("class_id", cid).order("full_name", { ascending: true }),
  ]);
  const access = {}; (acc || []).forEach((a) => (access[a.exam_id] = a.open));
  const students = studs || [];
  const ids = students.map((s) => String(s.id));
  let res = [];
  if (ids.length) res = await fetchAllPages(() => supabaseClient.from("mh_results").select("student_id, ref_id, score, max, detail, updated_at").eq("kind", "exam_written").in("student_id", ids).order("id", { ascending: true }));
  exCache = { cid, access, students, res };
  exRenderSend();
  exRenderBody();
}

function exRenderSend() {
  const holder = document.getElementById("exSend"); if (!holder) return;
  const { access, cid } = exCache;
  if (exExamId === "all") {
    holder.innerHTML = `<div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>${icon("link")} إرسال الاختبارات</h3></div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;"><button class="btn-add" id="exCopyAll">${icon("link", 14)} نسخ رابط الاختبارات للطلاب</button></div></div>`;
    hydrateIcons(holder);
    document.getElementById("exCopyAll").onclick = () => learnCopy(learnStudentLink(cid, "exam"), "تم نسخ رابط الاختبارات");
    return;
  }
  const e = learnExam(exExamId), open = !!access[exExamId];
  holder.innerHTML = `<div class="section-card" style="margin-bottom:18px;"><div class="section-head"><h3>${icon("link")} إرسال: ${escapeHtml(e.t)}</h3>
      <span style="font-weight:800; color:${open ? "#047857" : "#B91C1C"}">${open ? "● مفتوح للطلاب" : "● مغلق"}</span></div>
    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
      <button class="btn-add" id="exToggle">${open ? "إغلاق الاختبار" : "فتح الاختبار للطلاب الآن"}</button>
      <button class="btn-add" id="exCopy">${icon("link", 14)} نسخ رابط الاختبار</button>
      <button class="btn-add" id="exMsg">${icon("note", 14)} نسخ رسالة جاهزة</button>
      <button class="btn-add" id="exPrint">${icon("folder", 14)} طباعة نماذج ورقية (أ، ب)</button>
    </div>
    <p style="color:var(--text-muted); font-size:11.5px; margin-top:8px;">افتح الاختبار وقت الحصة فقط ثم أغلقه. يدخل الطالب من الرابط، يختار اسمه، ويجد الاختبار مفتوحاً في صفحة «الاختبارات».</p></div>`;
  hydrateIcons(holder);
  document.getElementById("exToggle").onclick = async () => {
    const { error } = await supabaseClient.from("mh_exam_access").upsert({ exam_id: exExamId, class_id: cid, open: !open }, { onConflict: "exam_id,class_id" });
    if (error) { alert("تعذر التغيير: " + error.message); return; }
    exLoad();
  };
  document.getElementById("exCopy").onclick = () => learnCopy(learnStudentLink(cid, "exam"), "تم نسخ رابط الاختبار — أرسله للطلاب");
  document.getElementById("exMsg").onclick = () => learnCopy(`السلام عليكم ورحمة الله وبركاته\nطلابي الأعزاء\n${e.t}\nالرابط: ${learnStudentLink(cid, "exam")}\nاختر اسمك ثم ابدأ الاختبار (محاولة واحدة، والوقت محدد).\nالمعلم: ${LEARN_TEACHER}`, "تم نسخ الرسالة");
  document.getElementById("exPrint").onclick = () => window.open(learnBase() + (learnG2(exExamId) ? "print2.html" : "print.html") + "?e=" + exExamId + "&f=2", "_blank");
}

function exRowFor(student, examId) {
  const r = exCache.res.find((x) => String(x.student_id) === String(student.id) && x.ref_id === examId);
  if (!r) return { state: "none" };
  if (r.detail && r.detail.status === "started") return { state: "started", r };
  return { state: "done", r, pct: Math.round((100 * r.score) / (r.max || 1)) };
}

function exRenderBody() {
  const body = document.getElementById("exBody"), acts = document.getElementById("exActs");
  const { students } = exCache;
  if (!students.length) { body.innerHTML = `<div class="empty-state">لا يوجد طلاب في هذا الفصل</div>`; acts.innerHTML = ""; return; }
  acts.innerHTML = `<button class="btn-add" id="exPrintRes">${icon("note", 14)} طباعة</button><button class="btn-add" id="exCsv">${icon("folder", 14)} تصدير Excel</button>`;
  hydrateIcons(acts);
  const cname = (document.getElementById("exClass").selectedOptions[0] || {}).text || "";
  if (exExamId === "all") {
    const head = exGradeExams().map((e) => `<th title="${escapeHtml(e.t)}">${escapeHtml(e.t.replace(/^اختبار |^الاختبار /, "").replace(/ — .*/, "").slice(0, 22))}</th>`).join("");
    const rows = students.map((s) => `<tr><td class="student-name-cell">${escapeHtml(s.full_name)}</td>${exGradeExams().map((e) => { const x = exRowFor(s, e.id); return `<td>${x.state === "done" ? `<b>${x.r.score}/${x.r.max}</b>` : x.state === "started" ? "بدأ" : "—"}</td>`; }).join("")}</tr>`).join("");
    body.innerHTML = `<div class="grade-table-wrap"><table class="grade-table"><thead><tr><th>الطالب</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
    exWireActs(cname, "ملخص الاختبارات الإلكترونية", ["الطالب", ...exGradeExams().map((e) => e.t)], students.map((s) => [s.full_name, ...exGradeExams().map((e) => { const x = exRowFor(s, e.id); return x.state === "done" ? `${x.r.score}/${x.r.max}` : x.state === "started" ? "بدأ" : ""; })]));
    return;
  }
  const e = learnExam(exExamId);
  const data = students.map((s) => ({ s, ...exRowFor(s, exExamId) }));
  const done = data.filter((d) => d.state === "done");
  const pcts = done.map((d) => d.pct);
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const pass = pcts.filter((p) => p >= 50).length;
  const bins = [0, 0, 0, 0, 0]; pcts.forEach((p) => { bins[Math.min(4, Math.floor(p / 20))]++; });
  const maxBin = Math.max(1, ...bins);
  const stat = (l, v) => `<div class="stat-card" style="flex:1; min-width:120px; background:var(--bg-surface); border:1px solid var(--border-soft); border-radius:12px; padding:10px 12px; text-align:center;"><div style="font-size:11.5px; color:var(--text-muted);">${l}</div><div style="font-size:21px; font-weight:800;">${v}</div></div>`;
  body.innerHTML = `
    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
      ${stat("أدّوا الاختبار", done.length + " / " + students.length)}${stat("المتوسط", avg === null ? "—" : avg + "%")}${stat("الأعلى", pcts.length ? Math.max(...pcts) + "%" : "—")}${stat("الأدنى", pcts.length ? Math.min(...pcts) + "%" : "—")}${stat("ناجحون (50%+)", pcts.length ? pass + " (" + Math.round((100 * pass) / pcts.length) + "%)" : "—")}
    </div>
    <div style="display:flex; gap:6px; align-items:flex-end; height:70px; margin-bottom:14px;">${bins.map((n, i) => `<div style="flex:1; text-align:center; font-size:13px;"><div style="height:${Math.round((54 * n) / maxBin) + (n ? 4 : 0)}px; background:linear-gradient(180deg,var(--gold),#b8860b); border-radius:6px 6px 0 0; margin-bottom:2px;"></div>${i * 20}–${i === 4 ? 100 : i * 20 + 19}% (${n})</div>`).join("")}</div>
    <div class="grade-table-wrap"><table class="grade-table"><thead><tr><th>#</th><th>الطالب</th><th>الحالة</th><th>الدرجة</th><th>النسبة</th><th>زمن الحل</th><th>تاريخ التسليم</th><th></th></tr></thead><tbody>
    ${data.map((d, i) => `<tr><td>${i + 1}</td><td class="student-name-cell">${escapeHtml(d.s.full_name)}</td>
      <td>${d.state === "done" ? `<span style="color:#047857; font-weight:800">سلّم${d.r.detail && d.r.detail.auto ? " (انتهى الوقت)" : ""}</span>` : d.state === "started" ? `<span style="color:#B45309; font-weight:800">بدأ ولم يسلّم</span>` : `<span style="color:#B91C1C">لم يؤدِّ</span>`}</td>
      <td>${d.state === "done" ? `<b>${d.r.score}</b> / ${d.r.max}` : "—"}</td>
      <td>${d.state === "done" ? d.pct + "%" : "—"}</td>
      <td>${d.state === "done" && d.r.detail && d.r.detail.secs ? Math.ceil(d.r.detail.secs / 60) + " د" : "—"}</td>
      <td style="font-size:11.5px;">${d.r && d.r.updated_at ? new Date(d.r.updated_at).toLocaleString("ar-SA", { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
      <td>${d.r ? `<button class="sess-act" title="حذف النتيجة والسماح بإعادة الاختبار" data-reset="${d.s.id}">↺</button>` : ""}</td></tr>`).join("")}
    </tbody></table></div>`;
  body.querySelectorAll("[data-reset]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("حذف نتيجة هذا الطالب والسماح له بإعادة الاختبار؟")) return;
    const { error } = await supabaseClient.from("mh_results").delete().eq("student_id", b.dataset.reset).eq("kind", "exam_written").eq("ref_id", exExamId);
    if (error) { alert("تعذر الحذف: " + error.message); return; }
    exLoad();
  }));
  exWireActs(cname, e.t, ["#", "الطالب", "الحالة", "الدرجة", "النسبة"], data.map((d, i) => [i + 1, d.s.full_name, d.state === "done" ? "سلّم" : d.state === "started" ? "بدأ ولم يسلّم" : "لم يؤدِّ", d.state === "done" ? `${d.r.score}/${d.r.max}` : "", d.state === "done" ? d.pct + "%" : ""]),
    done.length ? `عدد المؤدّين: ${done.length} من ${students.length} · المتوسط: ${avg}% · الناجحون: ${pass}` : "");
}

function exWireActs(cname, title, head, rows, note) {
  document.getElementById("exCsv").onclick = () => {
    const csv = "﻿" + [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${title} - ${cname}.csv`; a.click();
  };
  document.getElementById("exPrintRes").onclick = () => {
    const w = window.open("", "_blank"); if (!w) { alert("اسمح بالنوافذ المنبثقة للطباعة"); return; }
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
      body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#111}h1{font-size:21px;margin:0}.m{color:#444;font-size:15px;margin:4px 0 14px}
      table{width:100%;border-collapse:collapse;font-size:15px}th,td{border:1px solid #777;padding:5px 8px;text-align:center}th{background:#eee}td:nth-child(2){text-align:right}
      .f{margin-top:26px;display:flex;justify-content:space-between;font-weight:700}@page{size:A4;margin:12mm}</style></head><body>
      <div style="display:flex;justify-content:space-between"><div>المملكة العربية السعودية<br>الهيئة الملكية بينبع<br>متوسطة ابن الخطيب</div><div style="text-align:center"><h1>كشف درجات: ${escapeHtml(title)}</h1><div class="m">الفصل: ${escapeHtml(cname)} · المادة: المهارات الرقمية</div></div><div>${new Date().toLocaleDateString("ar-SA")}</div></div>
      ${note ? `<div class="m">${escapeHtml(note)}</div>` : ""}
      <table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <div class="f"><span>معلم المادة: ${escapeHtml(LEARN_TEACHER)}</span><span>التوقيع: ................</span></div></body></html>`);
    w.document.close(); setTimeout(() => w.print(), 400);
  };
}

function exGradeExams() { const g2 = (window.__exG === "2"); return LEARN_EXAMS.filter((e) => learnG2(e.id) === g2); }
