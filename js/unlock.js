/* صفحة «فتح الدروس والأوراق»: المعلم يفتح درس اليوم وورقته للفصل؛ ما عداه يظهر مقفلاً للطالب */
let ulClass = null, ulGrade = "1";
async function renderUnlockSection() {
  document.getElementById("pageTitle").textContent = "فتح الدروس والأوراق";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("*").order("created_at", { ascending: true });
  const list = classes || [];
  if (!list.length) { area.innerHTML = `<div class="section-card"><div class="empty-state">أضف فصلاً أولاً</div></div>`; return; }
  if (!ulClass || !list.find((c) => String(c.id) === String(ulClass))) ulClass = list[0].id;
  ulGrade = learnGradeOf(list.find((c) => String(c.id) === String(ulClass)));
  const cid = String(ulClass);
  const { data: acc, error } = await supabaseClient.from("mh_exam_access").select("exam_id, open").eq("class_id", cid);
  if (error) { area.innerHTML = `<div class="section-card"><div class="empty-state">شغّل learn_integration.sql أولاً</div></div>`; return; }
  const on = {}; (acc || []).forEach((a) => { if (a.open) on[a.exam_id] = 1; });
  const WL = ulGrade === "2" ? [["g2w1","🔀 الشروط"],["g2w2","🔁 الحلقات"],["g2w3","🧱 الحلقات المتداخلة"],["g2w4","🧩 الدوال"],["g2w5","📊 الجداول المتقدمة"]] : [["w1","🖨️ الطباعة"],["w2","📦 المتغيرات"],["w3","⌨️ المدخلات"],["w4","🧮 العمليات"],["w5","🐢 السلحفاة"],["w6","📊 الجداول"]];
  const LL = LEARN_LESSONS.filter((l) => learnG2(l.id) === (ulGrade === "2"));
  const PAL = [["#4338CA","#6D28D9"],["#0F9D8A","#0B5E63"],["#BE185D","#9D174D"],["#E8762B","#B04A0F"],["#2563EB","#1E3A8A"],["#7C3AED","#4C1D95"]];
  const nOpen = LL.filter((l) => on["ls:" + l.id]).length, pct = LL.length ? Math.round((nOpen / LL.length) * 100) : 0;
  const lastOpen = {}; LL.forEach((l) => { if (on["ls:" + l.id]) lastOpen[l.part] = l.id; });
  const wTile = ([k, n]) => { const [e, ...r] = n.split(" "); const o = on["lab:" + k]; return `<button class="ul-w ${o ? "on" : ""}" data-k="lab:${k}" data-o="${o ? 0 : 1}"><span class="e" style="background:none;padding:0">${e}</span><b>${r.join(" ")}</b><span>${o ? "🔓 مفتوح" : "🔒 مقفل"}</span></button>`; };
  const groups = []; LL.forEach((l) => { const key = l.part + " · " + l.unit; let g2 = groups.find((x) => x.key === key); if (!g2) groups.push((g2 = { key, items: [] })); g2.items.push(l); });
  const sw = (k, lab, id) => `<button class="ul-sw ${on[k + ":" + id] ? "on" : ""}" data-k="${k}:${id}" data-o="${on[k + ":" + id] ? 0 : 1}">${on[k + ":" + id] ? "🔓" : "🔒"} ${lab}</button>`;
  const unitsHtml = groups.map((g2, gi) => {
    const [c1, c2] = PAL[gi % PAL.length]; const op = g2.items.filter((l) => on["ls:" + l.id]).length;
    const rows = g2.items.map((l, i) => `<div class="ul-row ${lastOpen[l.part] === l.id ? "today" : ""}"><div class="ul-n">${i + 1}</div><div class="ul-t">${escapeHtml(l.title)}${lastOpen[l.part] === l.id ? "<em>⭐ درس اليوم</em>" : ""}</div>${sw("ls", "الدرس", l.id)}${sw("ws", "الورقة", l.id)}<button class="ul-today" data-upto="${l.id}">⭐ درس اليوم</button></div>`).join("");
    return `<div class="ul-sec"><div class="ul-sech" style="background:linear-gradient(135deg,${c1},${c2})"><div class="ic">📘</div><h3>${escapeHtml(g2.key)}</h3><small>${op} / ${g2.items.length} مفتوح</small><button class="mini" data-unit="${gi}:1">فتح الوحدة</button><button class="mini" data-unit="${gi}:0">إغلاق الوحدة</button></div>${rows}</div>`;
  }).join("");
  area.innerHTML = `<div class="ul-hero"><h2>🔓 فتح الدروس وأوراق العمل</h2><p>الطالب يرى المفتوح فقط، والمقفل يظهر له 🔒 ولا يفتح. زر <b>«⭐ درس اليوم»</b> يفتح الدرس وورقته وكل ما قبله في نفس الجزء ويقفل ما بعده.</p>
    <div class="ul-top"><select id="ulC">${list.map((c) => `<option value="${c.id}" ${String(c.id) === cid ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select><span class="ul-grade">🎓 ${learnGradeName(ulGrade)}</span>
      <div class="ul-prog"><small><span>الدروس المفتوحة</span><span>${nOpen} من ${LL.length}</span></small><div class="ul-bar"><i style="width:${pct}%"></i></div></div></div>
    <div class="ul-acts"><button class="a" id="ulAll">🔓 فتح الكل</button><button class="b" id="ulNone">🔒 إغلاق الكل</button></div></div>
    <div class="ul-sec"><div class="ul-sech" style="background:linear-gradient(135deg,#10B981,#0F766E)"><div class="ic">💻</div><h3>المعمل الافتراضي (التطبيق العملي)</h3><small>افتح العوالم تباعاً</small></div><div class="ul-worlds">${WL.map(wTile).join("")}</div></div>
    ${unitsHtml}
    <div class="ul-note">📝 <b>الاختبارات الإلكترونية:</b> تُفتح وتُغلق من صفحة «الاختبارات الإلكترونية» (مقفلة حتى تفتحها أنت).</div>`;
  const put = async (items) => { await supabaseClient.from("mh_exam_access").upsert(items.map(([k, o]) => ({ exam_id: k, class_id: cid, open: o })), { onConflict: "exam_id,class_id" }); renderUnlockSection(); };
  document.getElementById("ulC").onchange = (e) => { ulClass = e.target.value; renderUnlockSection(); };
  document.getElementById("ulAll").onclick = () => put([...LL.flatMap((l) => [["ls:" + l.id, true], ["ws:" + l.id, true]]), ...WL.map(([k]) => ["lab:" + k, true])]);
  document.getElementById("ulNone").onclick = () => put([...LL.flatMap((l) => [["ls:" + l.id, false], ["ws:" + l.id, false]]), ...WL.map(([k]) => ["lab:" + k, false])]);
  area.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => put([[b.dataset.k, b.dataset.o === "1"]])));
  area.querySelectorAll("[data-unit]").forEach((b) => (b.onclick = () => { const [gi, o] = b.dataset.unit.split(":"); put(groups[+gi].items.flatMap((l) => [["ls:" + l.id, o === "1"], ["ws:" + l.id, o === "1"]])); }));
  area.querySelectorAll("[data-upto]").forEach((b) => (b.onclick = () => {
    const t = LL.find((l) => l.id === b.dataset.upto);
    const same = LL.filter((l) => l.part === t.part); const idx = same.indexOf(t);
    put(same.flatMap((l, i) => [["ls:" + l.id, i <= idx], ["ws:" + l.id, i <= idx]]));
  }));
}
