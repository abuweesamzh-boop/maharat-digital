/* قفل الدروس: يظهر للطالب ما فتحه المعلم فقط (المعاينة بلا قفل) */
(function(){
 var C=window.MAHARAT_CONFIG||{};var sc=document.currentScript;var id=sc&&sc.getAttribute('data-id');
 if(/[?&]preview=1/.test(location.search))return;
 var S;try{S=JSON.parse(localStorage.getItem('maharat_student')||'null')}catch(e){}
 if(!S||!S.id||S.id==='guest'||!S.class_id||!C.url)return;
 var isG2=id?id.indexOf('g2')===0:/index2\.html/.test(location.pathname);
 if(S.g&&(S.g==='2')!==isG2){location.replace(S.g==='2'?'index2.html':'index.html');return}
 fetch(C.url+'/rest/v1/mh_exam_access?select=exam_id&open=eq.true&class_id=eq.'+encodeURIComponent(S.class_id),{headers:{apikey:C.key,Authorization:'Bearer '+C.key}})
 .then(function(r){return r.json()}).then(function(rows){
  var open={};rows.forEach(function(x){if(x.exam_id.indexOf('ls:')===0)open[x.exam_id.slice(3)]=1});
  if(id){ if(open[id])return;
   var o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:99999;background:#F3F6F5;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:system-ui,sans-serif;direction:rtl';
   o.innerHTML='<div><div style="font-size:64px">🔒</div><h2 style="color:#0A4F44">هذا الدرس لم يفتحه المعلم بعد</h2><p>سيُفتح لك عندما نصل إليه في الحصة.</p><a href="'+(id.indexOf('g2')===0?'index2.html':'index.html')+'" style="display:inline-block;margin-top:10px;background:#2F6FD6;color:#fff;padding:10px 22px;border-radius:12px;text-decoration:none;font-weight:700">◀ رجوع للدروس</a></div>';
   document.body.appendChild(o);document.body.style.overflow='hidden';return}
  document.querySelectorAll('.card li a').forEach(function(a){var k=(a.getAttribute('href')||'').replace('.html','');
   if(!open[k]){var s=document.createElement('span');s.style.cssText='display:block;padding:8px 10px;margin:4px 0;border-radius:10px;background:rgba(0,0,0,.06);opacity:.55;cursor:not-allowed';var t=a.querySelector('span'),e=a.querySelector('em');s.textContent='🔒 '+(e?e.textContent+'. ':'')+(t?t.textContent:a.textContent);s.style.fontWeight='600';s.style.fontSize='17px';a.replaceWith(s)}});
 }).catch(function(){});
})();
