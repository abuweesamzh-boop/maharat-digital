/* صفحة «فتح الدروس والأوراق»: المعلم يفتح درس اليوم وورقته للفصل؛ ما عداه يظهر مقفلاً للطالب */
let ulClass = null, ulGrade = "1", ulSel = null;
async function renderUnlockSection() {
  document.getElementById("pageTitle").textContent = "فتح الدروس والأوراق";
  const area = document.getElementById("contentArea");
  const { data: classes } = await supabaseClient.from("classes").select("*").order("created_at", { ascending: true });
  const list = classes || [];
  if (!list.length) { area.innerHTML = `<div class="section-card"><div class="empty-state">أضف فصلاً أولاً</div></div>`; return; }
  if (!ulClass || !list.find((c) => String(c.id) === String(ulClass))) ulClass = list[0].id;
  ulGrade = ulSel || learnGradeOf(list.find((c) => String(c.id) === String(ulClass)));
  const cid = String(ulClass);
  const { data: acc, error } = await supabaseClient.from("mh_exam_access").select("*").eq("class_id", cid);
  if (error) { area.innerHTML = `<div class="section-card"><div class="empty-state">شغّل learn_integration.sql أولاً</div></div>`; return; }
  const on = {}; (acc || []).forEach((a) => { if (a.open) on[a.exam_id] = 1; });
  const WL = ulGrade === "2" ? [["g2w1","git-branch","الشروط"],["g2w2","repeat","الحلقات"],["g2w3","layers","الحلقات المتداخلة"],["g2w4","puzzle","الدوال"],["g2w5","table-2","الجداول المتقدمة"]] : [["w1","printer","الطباعة"],["w2","package","المتغيرات"],["w3","keyboard","المدخلات"],["w4","calculator","العمليات"],["w5","turtle","السلحفاة"],["w6","table-2","الجداول"]];
  const LL = LEARN_LESSONS.filter((l) => learnG2(l.id) === (ulGrade === "2"));
    const nOpen = LL.filter((l) => on["ls:" + l.id]).length, pct = LL.length ? Math.round((nOpen / LL.length) * 100) : 0;
  const lastOpen = {}; LL.forEach((l) => { if (on["ls:" + l.id]) lastOpen[l.part] = l.id; });
  const wTile = ([k, ic, n]) => { const o = on["lab:" + k]; return `<button class="ul-w ${o ? "on" : ""}" data-k="lab:${k}" data-o="${o ? 0 : 1}"><span class="e">${lic(ic, 26)}</span><b>${n}</b><span class="st">${lic(o ? "lock-open" : "lock", 16)}${o ? "مُرسَل" : "غير مُرسَل"}</span></button>`; };
  const groups = []; LL.forEach((l) => { const key = l.part + " · " + l.unit; let g2 = groups.find((x) => x.key === key); if (!g2) groups.push((g2 = { key, items: [] })); g2.items.push(l); });
  const sw = (k, lab, id) => `<button class="ul-sw ${on[k + ":" + id] ? "on" : ""}" data-k="${k}:${id}" data-o="${on[k + ":" + id] ? 0 : 1}">${lic(on[k + ":" + id] ? "lock-open" : "lock", 17)} ${lab}</button>`;
  const unitsHtml = groups.map((g2, gi) => {
    const op = g2.items.filter((l) => on["ls:" + l.id]).length;
    const rows = g2.items.map((l, i) => `<div class="ul-row ${lastOpen[l.part] === l.id ? "today" : ""}"><div class="ul-n">${i + 1}</div><div class="ul-t">${escapeHtml(l.title)}${lastOpen[l.part] === l.id ? `<em>${lic("star", 14)} درس اليوم</em>` : ""}</div>${sw("ls", "الدرس", l.id)}${sw("ws", "الورقة", l.id)}<button class="ul-today" data-upto="${l.id}">${lic("star", 16)} درس اليوم</button></div>`).join("");
    return `<div class="ul-sec"><div class="ul-sech" ><div class="ic">${lic("book-open", 24)}</div><h3>${escapeHtml(g2.key)}</h3><small>${op} / ${g2.items.length} مُرسَل</small><button class="mini" data-unit="${gi}:1">${lic("lock-open", 16)} إرسال الوحدة</button><button class="mini" data-unit="${gi}:0">${lic("lock", 16)} إيقاف الوحدة</button></div>${rows}</div>`;
  }).join("");
  area.innerHTML = `<div class="ul-hero"><h2>${lic("lock-keyhole-open", 30)} إرسال الدروس وأوراق العمل للفصل</h2><p>تظهر المهمة المُرسَلة في صفحة الطالب ضمن «المهام المطلوبة» مع موعد التسليم الذي تحدده، وغير المُرسَل يظهر له مقفلاً. زر <b>«درس اليوم»</b> يإرسال الدرس وورقته وكل ما قبله في نفس الجزء ويقفل ما بعده.</p>
    <div class="ul-top"><label style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.14);border:1.5px solid rgba(255,255,255,.4);border-radius:12px;padding:8px 14px;font-weight:700;font-size:16px">موعد التسليم (اختياري) <input type="date" id="ulDue" style="border:0;border-radius:8px;padding:6px 10px;font-family:inherit;font-size:15px;color:#101A33"></label><select id="ulC">${list.map((c) => `<option value="${c.id}" ${String(c.id) === cid ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("")}</select><span style="display:flex;gap:6px"><button class="ul-gb ${ulGrade === "1" ? "on" : ""}" data-g="1">${lic("graduation-cap", 18)} الأول المتوسط</button><button class="ul-gb ${ulGrade === "2" ? "on" : ""}" data-g="2">${lic("graduation-cap", 18)} الثاني المتوسط</button></span>
      <div class="ul-prog"><small><span>الدروس المُرسَلة</span><span>${nOpen} من ${LL.length}</span></small><div class="ul-bar"><i style="width:${pct}%"></i></div></div></div>
    <div class="ul-acts"><button class="a" id="ulAll">${lic("lock-open", 18)} إرسال الكل</button><button class="b" id="ulNone">${lic("lock", 18)} إيقاف الكل</button></div></div>
    <div class="ul-sec"><div class="ul-sech" style="background:#2A5D84"><div class="ic">${lic("flask-conical", 24)}</div><h3>المعمل الافتراضي (التطبيق العملي)</h3><small>أرسل العوالم تباعاً</small></div><div class="ul-worlds">${WL.map(wTile).join("")}</div></div>
    ${unitsHtml}
    <div class="ul-note">${lic("file-text", 22)}<div><b>الاختبارات الإلكترونية:</b> تُفتح وتُغلق من صفحة «الاختبارات الإلكترونية» (مقفلة حتى تفتحها أنت).</div></div>`;
  const put = async (items) => { await supabaseClient.from("mh_exam_access").upsert(items.map(([k, o]) => ({ exam_id: k, class_id: cid, open: o, ...(o ? { sent_at: new Date().toISOString(), due_at: (document.getElementById("ulDue") && document.getElementById("ulDue").value) ? new Date(document.getElementById("ulDue").value + "T23:59:00").toISOString() : null } : {}) })), { onConflict: "exam_id,class_id" }); renderUnlockSection(); };
  document.getElementById("ulC").onchange = (e) => { ulClass = e.target.value; ulSel = null; renderUnlockSection(); };
  area.querySelectorAll(".ul-gb").forEach((b) => (b.onclick = () => { ulSel = b.dataset.g; renderUnlockSection(); }));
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
