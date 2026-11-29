/* صفحة «فتح الدروس والأوراق»: المعلم يفتح درس اليوم وورقته للفصل؛ ما عداه يظهر مقفلاً للطالب */
let ulClass = null, ulGrade = "1";
async function renderUnlockSection() {
  document.getElementById("pageTitle").textContent = "فتح الدروس والأوراق";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("id, title").order("created_at", { ascending: true });
  const list = classes || [];
  if (!list.length) { area.innerHTML = `<div class="section-card"><div class="empty-state">أضف فصلاً أولاً</div></div>`; return; }
  if (!ulClass || !list.find((c) => String(c.id) === String(ulClass))) ulClass = list[0].id;
  const cid = String(ulClass);
  const { data: acc, error } = await supabaseClient.from("mh_exam_access").select("exam_id, open").eq("class_id", cid);
  if (error) { area.innerHTML = `<div class="section-card"><div class="empty-state">شغّل learn_integration.sql أولاً</div></div>`; return; }
  const on = {}; (acc || []).forEach((a) => { if (a.open) on[a.exam_id] = 1; });
  const WL = ulGrade === "2" ? [["g2w1","🔀 الشروط"],["g2w2","🔁 الحلقات"],["g2w3","🧱 الحلقات المتداخلة"],["g2w4","🧩 الدوال"],["g2w5","📊 الجداول المتقدمة"]] : [["w1","🖨️ الطباعة"],["w2","📦 المتغيرات"],["w3","⌨️ المدخلات"],["w4","🧮 العمليات"],["w5","🐢 السلحفاة"],["w6","📊 الجداول"]];
  const LL = LEARN_LESSONS.filter((l) => learnG2(l.id) === (ulGrade === "2"));
  let g = "", rows = `<div style="font-weight:800;margin:6px 0">💻 المعمل الافتراضي (التطبيق العملي) — افتح العوالم تباعاً</div><div style="display:flex;gap:8px;flex-wrap:wrap">${WL.map(([k, n]) => `<button class="btn ${on["lab:" + k] ? "btn-primary" : "btn-ghost"}" data-k="lab:${k}" data-o="${on["lab:" + k] ? 0 : 1}" style="padding:6px 12px;font-size:12.5px">${on["lab:" + k] ? "🔓" : "🔒"} ${n}</button>`).join("")}</div>`;
  LL.forEach((l) => {
    const grp = l.part + " · " + l.unit;
    if (grp !== g) { g = grp; rows += `<div style="font-weight:800;margin:16px 0 6px;color:var(--navy)">${escapeHtml(grp)}</div>`; }
    const sw = (k, lab) => `<button class="btn ${on[k + ":" + l.id] ? "btn-primary" : "btn-ghost"}" data-k="${k}:${l.id}" data-o="${on[k + ":" + l.id] ? 0 : 1}" style="padding:6px 12px;font-size:12.5px">${on[k + ":" + l.id] ? "🔓" : "🔒"} ${lab}</button>`;
    rows += `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-top:1px solid #e5e9f4"><span>${escapeHtml(l.title)}</span><span style="display:flex;gap:6px;flex-wrap:wrap">${sw("ls", "الدرس")}${sw("ws", "الورقة")}<button class="btn btn-ghost" data-upto="${l.id}" style="padding:6px 12px;font-size:12.5px">⭐ درس اليوم</button></span></div>`;
  });
  area.innerHTML = `<div class="section-card" style="margin-bottom:18px;border-inline-start:4px solid var(--gold)">
    <div class="section-head"><h3>🔓 فتح الدروس وأوراق العمل — ${escapeHtml(LEARN_TEACHER)}</h3></div>
    <p style="color:var(--text-muted);font-size:12.5px;line-height:1.9;margin-bottom:12px">الطالب يرى المفتوح فقط، والمقفل يظهر له 🔒 ولا يفتح. زر <b>«⭐ درس اليوم»</b> يفتح هذا الدرس وورقته وكل ما قبله في نفس الجزء، ويقفل ما بعده.</p>
    <div class="field"><label>الصف</label><select id="ulG" style="${LEARN_SELECT_STYLE}"><option value="1" ${ulGrade === "1" ? "selected" : ""}>الأول المتوسط</option><option value="2" ${ulGrade === "2" ? "selected" : ""}>الثاني المتوسط</option></select></div><div class="field"><label>الفصل</label><select id="ulC" style="${LEARN_SELECT_STYLE}">${list.map((c) => `<option value="${c.id}" ${String(c.id) === cid ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="ulAll">فتح الكل</button><button class="btn btn-ghost" id="ulNone">إغلاق الكل</button></div></div>
    <div class="section-card">${rows}</div><div class="section-card" style="margin-top:14px"><b>📝 الاختبارات الإلكترونية:</b> تُفتح وتُغلق من صفحة «الاختبارات الإلكترونية» (مقفلة حتى تفتحها أنت).</div>`;
  const put = async (items) => { await supabaseClient.from("mh_exam_access").upsert(items.map(([k, o]) => ({ exam_id: k, class_id: cid, open: o })), { onConflict: "exam_id,class_id" }); renderUnlockSection(); };
  document.getElementById("ulG").onchange = (e) => { ulGrade = e.target.value; renderUnlockSection(); };
  document.getElementById("ulC").onchange = (e) => { ulClass = e.target.value; renderUnlockSection(); };
  document.getElementById("ulAll").onclick = () => put([...LL.flatMap((l) => [["ls:" + l.id, true], ["ws:" + l.id, true]]), ...WL.map(([k]) => ["lab:" + k, true])]);
  document.getElementById("ulNone").onclick = () => put([...LL.flatMap((l) => [["ls:" + l.id, false], ["ws:" + l.id, false]]), ...WL.map(([k]) => ["lab:" + k, false])]);
  area.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => put([[b.dataset.k, b.dataset.o === "1"]])));
  area.querySelectorAll("[data-upto]").forEach((b) => (b.onclick = () => {
    const t = LL.find((l) => l.id === b.dataset.upto);
    const same = LL.filter((l) => l.part === t.part); const idx = same.indexOf(t);
    put(same.flatMap((l, i) => [["ls:" + l.id, i <= idx], ["ws:" + l.id, i <= idx]]));
  }));
}
