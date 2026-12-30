'use strict';
document.addEventListener('submit', (e) => { if (e.target.dataset.confirm && !confirm(e.target.dataset.confirm)) e.preventDefault(); });
document.querySelector('[data-print]')?.addEventListener('click', () => print());

for (const box of document.querySelectorAll('[data-upload]')) {
  const file = box.querySelector('[type=file]'), shots = box.querySelector('.shots'), note = box.querySelector('[role=status]'), save = box.closest('form').querySelector('[data-save]'), max = Number(box.dataset.max);
  const show = (url) => {
    const f = document.createElement('figure'), i = new Image(), h = document.createElement('input'), b = document.createElement('button');
    i.src = url; i.alt = ''; h.type = 'hidden'; h.name = box.dataset.name; h.value = url; b.type = 'button'; b.className = 'ghost'; b.dataset.remove = ''; b.textContent = 'شيل'; f.append(i, h, b);
    if (max === 1) shots.replaceChildren(f); else shots.append(f);
  };
  box.addEventListener('click', (e) => { if (e.target.matches('[data-remove]')) { e.target.closest('figure').remove(); note.textContent = 'احفظ حتى تنشال الصورة.'; } });
  file.onchange = async () => {
    save.disabled = true; let ok = 0, problem = '';
    for (const f of file.files) {
      if (max > 1 && shots.children.length >= max) { problem = `الحد الأعلى ${max} صور.`; break; }
      if (f.size > 5 * 1024 * 1024) { problem = `«${f.name}» أكبر من 5 ميغا.`; continue; }
      note.textContent = 'جاري الرفع…';
      try { const r = await fetch('/admin/upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: f }), d = await r.json(); if (r.ok) { show(d.url); ok++; } else problem = d.error; } catch { problem = 'ما كملت عملية الرفع. حاول مرة ثانية.'; }
    }
    note.textContent = [problem, ok && 'انرفعت. احفظ حتى تنعتمد.'].filter(Boolean).join(' '); file.value = ''; save.disabled = false;
  };
}

const vs = document.querySelector('[data-variants]');
if (vs) {
  const rows = vs.querySelector('[data-rows]'), sync = () => { const any = rows.children.length > 0; vs.querySelector('[data-many]').hidden = !any; document.querySelector('[data-single]').hidden = any; };
  vs.addEventListener('click', (e) => {
    if (e.target.matches('[data-vadd]')) { rows.append(vs.querySelector('template').content.cloneNode(true)); rows.lastElementChild.querySelector('[name=v_name]').focus(); sync(); }
    if (e.target.matches('[data-vremove]')) { e.target.closest('.vrow').remove(); sync(); }
  });
}
