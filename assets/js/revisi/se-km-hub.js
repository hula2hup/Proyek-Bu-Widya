/* WYLCORE Revisi 2027 — Site Engineer Knowledge Hub (Poin 5: Seluruh Dimensi KM) */
(function () {
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  let kmData = null;
  let kmTab = 'all';

  function injectSidebarAndPage() {
    const menu = document.querySelector('.sidebar-menu');
    const main = document.querySelector('.main-content') || document.querySelector('.main') || document.getElementById('dashboardPage')?.parentElement;
    if (!menu || !main || document.getElementById('kmHubMenuItem')) return;

    const item = document.createElement('div');
    item.id = 'kmHubMenuItem';
    item.className = 'menu-item';
    item.innerHTML = '📚 Knowledge Hub';
    item.onclick = function () {
      if (typeof showPage === 'function') showPage('kmHubPage', item);
      else {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('kmHubPage')?.classList.add('active');
      }
      loadKmHub();
    };
    menu.appendChild(item);

    const page = document.createElement('div');
    page.id = 'kmHubPage';
    page.className = 'page';
    page.innerHTML = `
      <div class="header-dashboard">
        <div>
          <div class="subtitle">KNOWLEDGE MANAGEMENT • 6 DIMENSI</div>
          <h1>Knowledge Hub — Site Engineer</h1>
          <p>Menangkap pengalaman lapangan, berbagi solusi, menggabungkan referensi, menerapkan kembali, dan mengevaluasi pengetahuan proyek.</p>
        </div>
      </div>
      <div id="kmHubRoot" class="rev-panel" style="margin-top:0;">Memuat Knowledge Hub...</div>`;
    main.appendChild(page);
  }

  async function loadKmHub() {
    const root = document.getElementById('kmHubRoot');
    if (!root) return;
    try {
      const res = await fetch('backend/api_km_hub.php?action=overview&project_id=PRJ-001');
      kmData = await res.json();
      renderKmHub();
    } catch (e) {
      root.innerHTML = `<div class="rev-callout err">Gagal memuat Knowledge Hub: ${esc(e.message)}</div>`;
    }
  }

  function renderKmHub() {
    const root = document.getElementById('kmHubRoot');
    if (!root || !kmData) return;
    const dim = kmData.dimensions || {};
    const docs = kmData.published_docs || [];
    const contribs = kmData.contributions || [];
    const inters = kmData.interactions || [];

    const tabs = [
      ['all', 'Ringkasan 6 Dimensi'],
      ['capture', '1. Create / Capture'],
      ['library', '2. Store & Reuse'],
      ['combine', '3. Combine (WBS+Risiko)'],
      ['social', '4. Share & Evaluate'],
    ];

    let body = '';
    if (kmTab === 'all') {
      body = `
        <div class="rev-grid-2">
          <div class="rev-callout ok">
            <b>1. Create / Capture (Eksternalisasi)</b><br>Ubah pengalaman lapangan (<i>tacit</i>) menjadi catatan lapangan, usulan pelajaran, atau usulan revisi. Saat ini: <b>${dim.create_capture || 0}</b> kontribusi.
          </div>
          <div class="rev-callout">
            <b>2. Store / Organize</b><br>Tersimpan terstruktur per kode WBS, risiko, dan BIM Object. Total: <b>${dim.store_organize || 0}</b> dokumen (${kmData.draft_count || 0} masih draft menunggu penutupan CR).
          </div>
          <div class="rev-callout">
            <b>3. Share (Sosialisasi)</b><br>Diskusi, komentar lintas engineer, dan tanda "bermanfaat". Aktivitas: <b>${dim.share || 0}</b> interaksi.
          </div>
          <div class="rev-callout">
            <b>4. Combine (Kombinasi)</b><br>Menyatukan <b>${(dim.combine || 0).toLocaleString('id-ID')}</b> aturan WBS-risiko dengan pelajaran tervalidasi saat mengisi CR.
          </div>
          <div class="rev-callout ok">
            <b>5. Apply / Reuse (Internalisasi)</b><br>Penanda bahwa pelajaran benar-benar dipakai kembali pada CR aktif. Tercatat: <b>${dim.apply_reuse || 0}</b> penerapan.
          </div>
          <div class="rev-callout warn">
            <b>6. Evaluate / Update</b><br>Rating kegunaan & usulan pembaruan dokumen lama. Aktivitas: <b>${dim.evaluate_update || 0}</b> umpan balik/usulan revisi.
          </div>
        </div>
        <h4 style="margin:12px 0 6px;color:#0f2d52;">Kontribusi Terbaru dari Lapangan</h4>
        <div class="rev-table-wrap"><table class="rev-table">
          <thead><tr><th>Jenis</th><th>Judul</th><th>Oleh</th><th>WBS / Risiko</th><th>Status</th></tr></thead>
          <tbody>${contribs.map(c => `<tr>
            <td><span class="rev-badge rev-b-blue">${esc(c.kind)}</span></td>
            <td><b>${esc(c.title)}</b><br><small>${esc(c.content)}</small></td>
            <td>${esc(c.author_name || '—')}</td>
            <td>${esc(c.wbs_code || '—')} / ${esc(c.risk_code || '—')}</td>
            <td><span class="rev-badge rev-b-amber">${esc(c.status)}</span></td>
          </tr>`).join('') || '<tr><td colspan="5">Belum ada kontribusi.</td></tr>'}</tbody>
        </table></div>`;
    } else if (kmTab === 'capture') {
      body = `
        <div class="rev-callout">Tuliskan kendala lapangan, solusi yang berhasil, atau usulan revisi dokumen lama agar tidak hilang dan bisa ditinjau kurator.</div>
        <div class="rev-filter-grid">
          <div><label class="rev-label">Jenis Kontribusi</label><select id="kmKind" class="rev-select">
            <option value="FIELD_NOTE">Catatan Lapangan (Eksternalisasi)</option>
            <option value="LESSON_PROPOSAL">Usulan Lesson Learned Baru</option>
            <option value="REVISION_PROPOSAL">Usulan Revisi Dokumen Lama</option>
          </select></div>
          <div><label class="rev-label">Kode WBS (opsional)</label><input id="kmWbs" class="rev-input" placeholder="cth: 1.1.1.1"></div>
          <div><label class="rev-label">Kode Risiko (opsional)</label><input id="kmRisk" class="rev-input" placeholder="cth: R4.2"></div>
          <div><label class="rev-label">CR / Doc Terkait (opsional)</label><input id="kmRef" class="rev-input" placeholder="cth: CR-007"></div>
        </div>
        <div style="margin-bottom:10px;"><label class="rev-label">Judul *</label><input id="kmTitle" class="rev-input" placeholder="Ringkasan singkat pengetahuan..."></div>
        <div style="margin-bottom:10px;"><label class="rev-label">Isi Pengetahuan / Pengalaman Lapangan *</label><textarea id="kmContent" class="rev-textarea" placeholder="Ceritakan konteks, akar masalah, dan solusi yang berhasil..."></textarea></div>
        <button class="rev-btn rev-btn-primary" onclick="window.__revAddKmContrib()">Simpan Kontribusi Pengetahuan</button>`;
    } else if (kmTab === 'library') {
      body = `
        <div class="rev-callout ok">Hanya dokumen berstatus <b>PUBLISHED / VALIDATED</b> yang tampil di sini agar tim lapangan tidak memakai pelajaran yang belum terverifikasi.</div>
        <div class="rev-table-wrap"><table class="rev-table">
          <thead><tr><th>Doc ID</th><th>Judul & Solusi</th><th>WBS / Risiko</th><th>Statistik</th><th>Aksi Reuse</th></tr></thead>
          <tbody>${docs.map(d => `<tr>
            <td><strong>${esc(d.docId)}</strong><br><span class="rev-badge rev-b-green">${esc(d.validationStatus)}</span></td>
            <td><b>${esc(d.documentName)}</b><br><small>${esc((d.applied_solution || d.description || '').slice(0, 180))}</small></td>
            <td>${esc(d.wbs_kode || '—')}<br><small>${esc(d.riskVariableLink || '—')}</small></td>
            <td>👍 ${d.helpful_count || 0} · 💬 ${d.comment_count || 0}<br>✅ ${d.applied_count || 0} dipakai · ⭐ ${d.avg_rating || '—'}</td>
            <td style="display:flex;gap:4px;flex-wrap:wrap;">
              <button class="rev-btn rev-btn-sm" onclick="window.__revKmInteract('${esc(d.docId)}','HELPFUL')">👍 Bermanfaat</button>
              <button class="rev-btn rev-btn-sm rev-btn-success" onclick="window.__revKmInteract('${esc(d.docId)}','APPLIED')">✅ Tandai Diterapkan</button>
            </td>
          </tr>`).join('') || '<tr><td colspan="5">Belum ada dokumen terbit.</td></tr>'}</tbody>
        </table></div>`;
    } else if (kmTab === 'combine') {
      body = `
        <div class="rev-callout">Gabungkan aturan <b>knowledge_repository</b> dan pelajaran tervalidasi dari <b>knowledge_base</b> berdasarkan WBS & kode risiko.</div>
        <div class="rev-filter-grid">
          <div><label class="rev-label">Kode WBS</label><input id="kmCombWbs" class="rev-input" placeholder="cth: 1.7.1.1" value="1.7.1.1"></div>
          <div><label class="rev-label">Kode Risiko</label><input id="kmCombRisk" class="rev-input" placeholder="cth: R3.4" value="R3.4"></div>
          <div style="display:flex;align-items:flex-end;"><button class="rev-btn rev-btn-primary" onclick="window.__revKmCombine()">Cari Rekomendasi Gabungan</button></div>
        </div>
        <div id="kmCombOut" class="rev-sub">Klik tombol di atas untuk menggabungkan referensi.</div>`;
    } else {
      body = `
        <div class="rev-grid-2">
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;">Kirim Komentar / Evaluasi Dokumen</h4>
            <div style="margin-bottom:8px;"><label class="rev-label">Pilih Dokumen</label><select id="kmSocDoc" class="rev-select">${docs.map(d => `<option value="${esc(d.docId)}">${esc(d.docId)} — ${esc(d.documentName)}</option>`).join('')}</select></div>
            <div style="margin-bottom:8px;"><label class="rev-label">Jenis</label><select id="kmSocKind" class="rev-select"><option value="COMMENT">Komentar / Diskusi</option><option value="FEEDBACK">Evaluasi & Usulan Perbaikan</option></select></div>
            <div style="margin-bottom:8px;"><label class="rev-label">Rating Kegunaan (1–5)</label><input id="kmSocRate" type="number" min="1" max="5" value="5" class="rev-input"></div>
            <div style="margin-bottom:8px;"><label class="rev-label">Pesan</label><textarea id="kmSocMsg" class="rev-textarea" placeholder="Tulis masukan atau pengalaman Anda..."></textarea></div>
            <button class="rev-btn rev-btn-primary" onclick="window.__revKmSendSocial()">Kirim</button>
          </div>
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;">Aktivitas Berbagi & Evaluasi Terbaru</h4>
            <div class="rev-table-wrap" style="max-height:300px;overflow-y:auto;"><table class="rev-table">
              <thead><tr><th>Doc</th><th>Jenis</th><th>Oleh</th><th>Isi</th></tr></thead>
              <tbody>${inters.map(i => `<tr><td><b>${esc(i.doc_id)}</b></td><td><span class="rev-badge rev-b-purple">${esc(i.kind)}</span></td><td>${esc(i.author_name)}</td><td>${i.rating ? '⭐' + i.rating + ' ' : ''}${esc(i.content || '')}</td></tr>`).join('')}</tbody>
            </table></div>
          </div>
        </div>`;
    }

    root.innerHTML = `
      <div class="rev-kpi-row">
        <div class="rev-kpi blue"><div class="k-lbl">1. Create/Capture</div><div class="k-val">${dim.create_capture || 0}</div></div>
        <div class="rev-kpi"><div class="k-lbl">2. Store/Organize</div><div class="k-val">${dim.store_organize || 0}</div></div>
        <div class="rev-kpi"><div class="k-lbl">3. Share</div><div class="k-val">${dim.share || 0}</div></div>
        <div class="rev-kpi amber"><div class="k-lbl">4. Combine</div><div class="k-val">${(dim.combine || 0).toLocaleString('id-ID')}</div></div>
        <div class="rev-kpi green"><div class="k-lbl">5. Apply/Reuse</div><div class="k-val">${dim.apply_reuse || 0}</div></div>
        <div class="rev-kpi red"><div class="k-lbl">6. Evaluate/Update</div><div class="k-val">${dim.evaluate_update || 0}</div></div>
      </div>
      <div class="rev-tabs">${tabs.map(([id, lbl]) => `<button class="rev-tab ${kmTab === id ? 'active' : ''}" onclick="window.__revKmTab('${id}')">${lbl}</button>`).join('')}</div>
      ${body}`;
  }

  window.__revKmTab = (t) => { kmTab = t; renderKmHub(); };
  window.__revAddKmContrib = async () => {
    const fd = new FormData();
    fd.append('action', 'add_contribution');
    fd.append('project_id', 'PRJ-001');
    fd.append('kind', document.getElementById('kmKind').value);
    fd.append('wbs_code', document.getElementById('kmWbs').value.trim());
    fd.append('risk_code', document.getElementById('kmRisk').value.trim());
    fd.append('related_change_id', document.getElementById('kmRef').value.trim());
    fd.append('title', document.getElementById('kmTitle').value.trim());
    fd.append('content', document.getElementById('kmContent').value.trim());
    const res = await fetch('backend/api_km_hub.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (json.status === 'success') { kmTab = 'all'; loadKmHub(); }
  };
  window.__revKmInteract = async (docId, kind) => {
    const fd = new FormData();
    fd.append('action', 'add_interaction');
    fd.append('doc_id', docId);
    fd.append('kind', kind);
    fd.append('content', kind === 'APPLIED' ? 'Diterapkan pada pekerjaan lapangan.' : 'Bermanfaat.');
    const res = await fetch('backend/api_km_hub.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Tercatat');
    loadKmHub();
  };
  window.__revKmSendSocial = async () => {
    const fd = new FormData();
    fd.append('action', 'add_interaction');
    fd.append('doc_id', document.getElementById('kmSocDoc').value);
    fd.append('kind', document.getElementById('kmSocKind').value);
    fd.append('rating', document.getElementById('kmSocRate').value);
    fd.append('content', document.getElementById('kmSocMsg').value.trim());
    const res = await fetch('backend/api_km_hub.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Tercatat');
    if (json.status === 'success') loadKmHub();
  };
  window.__revKmCombine = async () => {
    const wbs = document.getElementById('kmCombWbs').value.trim();
    const risk = document.getElementById('kmCombRisk').value.trim();
    const res = await fetch(`backend/api_km_hub.php?action=suggestions&wbs=${encodeURIComponent(wbs)}&risk=${encodeURIComponent(risk)}`);
    const json = await res.json();
    const out = document.getElementById('kmCombOut');
    const repoHtml = (json.repository || []).map(r => `<li><b>${esc(r.wbs_kode)} · ${esc(r.risk_kode)}</b> — ${esc(r.saran)}</li>`).join('') || '<li>Tidak ada aturan repositori yang cocok.</li>';
    const lesHtml = (json.validated_lessons || []).map(l => `<li><b>${esc(l.docId)}</b> — ${esc(l.documentName)}: ${esc((l.applied_solution || '').slice(0, 140))}</li>`).join('') || '<li>Belum ada lesson learned terbit untuk konteks ini.</li>';
    out.innerHTML = `<div class="rev-grid-2"><div class="rev-callout"><b>Aturan Referensi (Repository)</b><ul>${repoHtml}</ul></div><div class="rev-callout ok"><b>Lesson Learned Tervalidasi (KB)</b><ul>${lesHtml}</ul></div></div>`;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectSidebarAndPage);
  else setTimeout(injectSidebarAndPage, 400);
})();
