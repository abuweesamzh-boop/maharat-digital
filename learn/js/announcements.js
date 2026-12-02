/* صفحة «الإعلانات والواجبات»: واجب مدرستي / مشروع / مهمة بتاريخ تسليم — تظهر في ملف الطالب */
const ANN_KINDS = { homework: ["<i data-ic=book-open></i>", "واجب (مدرستي)"], project: ["<i data-ic=puzzle></i>", "مشروع"], task: ["<i data-ic=circle-check></i>", "مهمة محددة"], notice: ["<i data-ic=megaphone></i>", "إعلان"] };
async function renderAnnouncementsSection() {
  document.getElementById("pageTitle").textContent = "الإعلانات والواجبات";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("id, title").order("created_at", { ascending: true });
  const { data: rows, error } = await supabaseClient.from("mh_announcements").select("*").order("created_at", { ascending: false });
  if (error) { area.innerHTML = `<div class="section-card"><div class="empty-state">شغّل ملف learn_integration.sql في Supabase أولاً (القسم 8).</div></div>`; return; }
  const cn = (id) => (id ? ((classes || []).find((c) => String(c.id) === String(id)) || {}).title || "فصل" : "كل الفصول");
  const S = LEARN_SELECT_STYLE;
  area.innerHTML = `
  <div class="section-card" style="margin-bottom:18px;border-inline-start:4px solid var(--gold)">
    <div class="section-head"><h3><i data-ic=megaphone></i> إعلان جديد</h3></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
      <div class="field"><label>النوع</label><select id="anK" style="${S}">${Object.entries(ANN_KINDS).map(([k, v]) => `<option value="${k}">${v[0]} ${v[1]}</option>`).join("")}</select></div>
      <div class="field"><label>الفصل</label><select id="anC" style="${S}"><option value="">كل الفصول</option>${(classes || []).map((c) => `<option value="${c.id}">${escapeHtml(c.title)}</option>`).join("")}</select></div>
      <div class="field"><label>تاريخ التسليم (اختياري)</label><input type="date" id="anD" style="${S}"></div>
    </div>
    <div class="field" style="margin-top:10px"><label>العنوان</label><input id="anT" style="${S}" placeholder="مثال: واجب الدرس الثالث على منصة مدرستي"></div>
    <div class="field" style="margin-top:10px"><label>التفاصيل (اختياري)</label><textarea id="anB" rows="3" style="${S}" placeholder="المطلوب بالتحديد…"></textarea></div>
    <div class="field" style="margin-top:10px"><label>رابط (اختياري — مدرستي أو غيره)</label><input id="anL" style="${S}" placeholder="https://"></div>
    <button class="btn btn-primary" id="anAdd" style="margin-top:12px">نشر الإعلان</button>
  </div>
  <div class="section-card"><div class="section-head"><h3>الإعلانات المنشورة</h3></div>
  ${(rows || []).length ? rows.map((r) => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid #DCE3F2;flex-wrap:wrap${r.active ? "" : ";opacity:.5"}">
    <div><b>${ANN_KINDS[r.kind] ? ANN_KINDS[r.kind][0] : "<i data-ic=megaphone></i>"} ${escapeHtml(r.title)}</b><div style="font-size:14px;color:var(--text-muted)">${escapeHtml(cn(r.class_id))}${r.due_date ? " • التسليم: " + r.due_date : ""}</div></div>
    <div style="display:flex;gap:6px"><button class="btn btn-ghost" data-t="${r.id}" data-a="${r.active}">${r.active ? "إخفاء" : "إظهار"}</button><button class="btn btn-ghost" data-d="${r.id}">حذف</button></div></div>`).join("") : `<div class="empty-state">لا توجد إعلانات</div>`}</div>`;
  document.getElementById("anAdd").onclick = async () => {
    const title = document.getElementById("anT").value.trim();
    if (!title) { alert("اكتب العنوان"); return; }
    const { error: e } = await supabaseClient.from("mh_announcements").insert({
      kind: document.getElementById("anK").value, class_id: document.getElementById("anC").value || null, title,
      body: document.getElementById("anB").value.trim() || null, link: document.getElementById("anL").value.trim() || null,
      due_date: document.getElementById("anD").value || null });
    if (e) { alert("تعذّر النشر: " + e.message); return; }
    renderAnnouncementsSection();
  };
  area.querySelectorAll("[data-t]").forEach((b) => (b.onclick = async () => { await supabaseClient.from("mh_announcements").update({ active: b.dataset.a !== "true" }).eq("id", b.dataset.t); renderAnnouncementsSection(); }));
  area.querySelectorAll("[data-d]").forEach((b) => (b.onclick = async () => { if (confirm("حذف الإعلان؟")) { await supabaseClient.from("mh_announcements").delete().eq("id", b.dataset.d); renderAnnouncementsSection(); } }));
}
