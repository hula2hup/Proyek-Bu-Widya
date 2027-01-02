/* WYLCORE Revisi 2027 — Project Manager Enhancements (Poin 1, 2, 3, 4, 7) */
(function () {
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function rp(n) {
    const num = Number(n || 0);
    return 'Rp ' + num.toLocaleString('id-ID', { maximumFractionDigits: 0 });
  }
  function activeProj() {
    if (typeof currentProjectId !== 'undefined' && currentProjectId) return currentProjectId;
    const sel = document.querySelector('#projectSelect, select');
    return (sel && sel.value && sel.value.startsWith('PRJ-')) ? sel.value : 'PRJ-001';
  }

  // ---------- Modal Helper ----------
  function ensureModal() {
    let m = document.getElementById('revPmModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'revPmModal';
    m.className = 'rev-modal-backdrop';
    m.innerHTML = '<div class="rev-modal"><div class="rev-modal-head"><h4 id="revPmModalTitle">Detail</h4><button class="rev-btn rev-btn-sm" onclick="document.getElementById(\'revPmModal\').classList.remove(\'open\')">Tutup</button></div><div id="revPmModalBody"></div></div>';
    m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('open'); });
    document.body.appendChild(m);
    return m;
  }
  function showModal(title, html) {
    const m = ensureModal();
    document.getElementById('revPmModalTitle').textContent = title;
    document.getElementById('revPmModalBody').innerHTML = html;
    m.classList.add('open');
  }

  // ---------- POIN 1: Riwayat Versi WBS ----------
  async function renderWbsVersions() {
    const host = document.getElementById('bim');
    if (!host) return;
    let panel = document.getElementById('revWbsPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'revWbsPanel';
      panel.className = 'rev-panel';
      host.appendChild(panel);
    }
    const pid = activeProj();
    panel.innerHTML = '<div class="rev-panel-head"><div><h3>Riwayat Versi WBS & Perlindungan Baseline</h3><p class="rev-sub">Setiap CR yang disetujui otomatis membuat versi WBS baru. Versi lama dikunci (read-only) dan cabang lain tetap utuh.</p></div><span class="rev-badge rev-b-blue">Memuat...</span></div>';
    try {
      const res = await fetch(`backend/api_wbs_versions.php?action=list&project_id=${encodeURIComponent(pid)}`);
      const data = await res.json();
      const vers = data.versions || [];
      const rows = vers.map(v => `
        <tr>
          <td><strong>${esc(v.version_label)}</strong></td>
          <td><span class="rev-badge ${v.status === 'ACTIVE' ? 'rev-b-green' : 'rev-b-slate'}">${v.status === 'ACTIVE' ? 'AKTIF' : 'TERKUNCI (SUPERSEDED)'}</span></td>
          <td>${esc(v.parent_version || '—')}</td>
          <td>${esc(v.source_change_id || 'Baseline awal')}</td>
          <td>${esc(v.affected_branch || 'Seluruh WBS')}</td>
          <td>${v.item_count} item (${v.changed_count} berubah)</td>
          <td class="rev-mono">${esc((v.snapshot_hash || '').slice(0, 12))}…</td>
          <td>${v.parent_version ? `<button class="rev-btn rev-btn-sm" onclick="window.__revCompareWbs('${esc(pid)}','${esc(v.parent_version)}','${esc(v.version_label)}')">Bandingkan</button>` : '<span class="rev-sub">Awal</span>'}</td>
        </tr>`).join('') || '<tr><td colspan="8">Belum ada riwayat versi WBS.</td></tr>';

      panel.innerHTML = `
        <div class="rev-panel-head">
          <div>
            <h3>Riwayat Versi WBS & Perlindungan Baseline (${esc(pid)})</h3>
            <p class="rev-sub">Proteksi otomatis: trigger database mencegah ubah/hapus baris versi lama, dan idempotency mencegah duplikasi versi saat approve ganda.</p>
          </div>
          <span class="rev-badge rev-b-green">Versi Aktif: ${esc(data.active_version || 'v1.0')}</span>
        </div>
        <div class="rev-callout ok">
          <strong>Mekanisme Perlindungan:</strong> Versi lama diberi status <span class="rev-mono">SUPERSEDED</span> + hash SHA-256 snapshot. Saat CR baru disetujui, hanya cabang terdampak yang ditandai <span class="rev-mono">UPDATED_BY_CR</span>; seluruh cabang lain disalin utuh (<span class="rev-mono">CARRIED_FORWARD</span>).
        </div>
        <div class="rev-table-wrap">
          <table class="rev-table">
            <thead><tr><th>Versi</th><th>Status</th><th>Induk</th><th>Pemicu CR</th><th>Cabang</th><th>Cakupan</th><th>Hash Snapshot</th><th>Aksi</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    } catch (e) {
      panel.innerHTML = `<div class="rev-callout err">Gagal memuat versi WBS: ${esc(e.message)}</div>`;
    }
  }
  window.__revCompareWbs = async function (pid, fromV, toV) {
    const res = await fetch(`backend/api_wbs_versions.php?action=diff&project_id=${encodeURIComponent(pid)}&from=${encodeURIComponent(fromV)}&to=${encodeURIComponent(toV)}`);
    const json = await res.json();
    const d = json.data || {};
    const list = (d.updated || []).map(u => `<li><b>${esc(u.wbs_code)}</b> — ${esc(u.new_name)} <span class="rev-badge rev-b-amber">${esc(u.source_change_id || '')}</span><br><small>${esc(u.change_note || '')}</small></li>`).join('') || '<li>Tidak ada perubahan.</li>';
    showModal(`Perbandingan WBS ${fromV} → ${toV}`, `
      <div class="rev-kpi-row">
        <div class="rev-kpi green"><div class="k-lbl">Cabang Tetap Utuh</div><div class="k-val">${d.unchanged_count || 0}</div><div class="k-note">item tidak tersentuh</div></div>
        <div class="rev-kpi amber"><div class="k-lbl">Diperbarui CR</div><div class="k-val">${(d.updated || []).length}</div><div class="k-note">item pada cabang terdampak</div></div>
        <div class="rev-kpi blue"><div class="k-lbl">Ditambahkan</div><div class="k-val">${(d.added || []).length}</div><div class="k-note">item baru</div></div>
      </div>
      <strong>Detail Perubahan:</strong><ul>${list}</ul>
    `);
  };

  // ---------- POIN 2: Siklus Keputusan -> Penutupan CR -> Validasi Pelajaran ----------
  async function renderKbLifecycle() {
    const host = document.getElementById('knowledge-base');
    if (!host) return;
    let panel = document.getElementById('revKbLifePanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'revKbLifePanel';
      panel.className = 'rev-panel';
      host.appendChild(panel);
    }
    try {
      const res = await fetch('backend/api_knowledge_base.php?action=lifecycle');
      const data = await res.json();
      const items = data.items || [];
      const stageMap = {
        '0_MENUNGGU_KEPUTUSAN': ['Menunggu Keputusan', 'rev-b-slate'],
        '1_KEPUTUSAN_SAH': ['Keputusan Sah', 'rev-b-blue'],
        '2_DRAFT_MENUNGGU_PENUTUPAN_CR': ['Draft (CR Belum Ditutup)', 'rev-b-amber'],
        '3_CR_DITUTUP_PELAJARAN_DIPERIKSA': ['CR Ditutup · Siap Diperiksa', 'rev-b-purple'],
        '4_TERVALIDASI_MENUNGGU_TERBIT': ['Tervalidasi · Siap Terbit', 'rev-b-blue'],
        '5_TERBIT_DAPAT_DIPAKAI_ULANG': ['TERBIT (Reusable)', 'rev-b-green'],
      };
      const rows = items.map(r => {
        const sm = stageMap[r.lifecycle_stage] || [r.lifecycle_stage, 'rev-b-slate'];
        const actions = [];
        if (r.decision_status === 'APPROVED' && r.closure_status !== 'CLOSED') {
          actions.push(`<button class="rev-btn rev-btn-sm rev-btn-primary" onclick="window.__revCloseCrModal('${esc(r.changeId)}')">Tutup CR</button>`);
        }
        if (r.knowledge_doc_id && !['PUBLISHED'].includes((r.knowledge_status || '').toUpperCase())) {
          actions.push(`<button class="rev-btn rev-btn-sm rev-btn-success" onclick="window.__revPublishKbModal('${esc(r.knowledge_doc_id)}','${esc(r.changeId)}','${esc(r.closure_status)}')">Periksa & Terbitkan</button>`);
        }
        return `
          <tr>
            <td><strong>${esc(r.changeId)}</strong><br><small>${esc(r.description || '')}</small></td>
            <td><span class="rev-badge ${r.decision_status === 'APPROVED' ? 'rev-b-green' : r.decision_status === 'REJECTED' ? 'rev-b-red' : 'rev-b-amber'}">${esc(r.decision_status)}</span></td>
            <td><span class="rev-badge ${r.closure_status === 'CLOSED' ? 'rev-b-green' : 'rev-b-slate'}">${esc(r.closure_status)}</span></td>
            <td>${esc(r.knowledge_doc_id || '—')}${r.knowledge_status ? `<br><span class="rev-badge ${r.knowledge_status === 'PUBLISHED' ? 'rev-b-green' : 'rev-b-amber'}">${esc(r.knowledge_status)}</span>` : ''}</td>
            <td><span class="rev-badge ${sm[1]}">${esc(sm[0])}</span></td>
            <td>${actions.join(' ') || '<span class="rev-sub">—</span>'}</td>
          </tr>`;
      }).join('');

      panel.innerHTML = `
        <div class="rev-panel-head">
          <div>
            <h3>Pemisahan Relasi: Keputusan CR → Penutupan CR → Penerbitan Pelajaran</h3>
            <p class="rev-sub">Keputusan <b>APPROVED</b> hanya menghasilkan <b>DRAFT</b> pelajaran. Dokumen baru bisa <b>TERBIT (PUBLISHED)</b> setelah CR ditutup dan lolos checklist kurator.</p>
          </div>
          <span class="rev-badge rev-b-purple">Hanya PUBLISHED dipakai rekomendasi</span>
        </div>
        <div class="rev-table-wrap">
          <table class="rev-table">
            <thead><tr><th>CR</th><th>Keputusan</th><th>Penutupan CR</th><th>Dokumen KB</th><th>Tahap Siklus</th><th>Aksi</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    } catch (e) {
      panel.innerHTML = `<div class="rev-callout err">Gagal memuat siklus KB: ${esc(e.message)}</div>`;
    }
  }
  window.__revCloseCrModal = function (changeId) {
    showModal(`Tutup Change Request ${changeId}`, `
      <div class="rev-callout">Tahap ini <b>terpisah</b> dari persetujuan. Pastikan pelaksanaan perubahan di lapangan telah selesai diverifikasi sebelum menutup CR.</div>
      <div style="margin-bottom:10px;"><label class="rev-label">Tanggal Selesai Pelaksanaan</label><input id="revCloseDate" type="date" class="rev-input" value="${new Date().toISOString().slice(0,10)}"></div>
      <div style="margin-bottom:10px;"><label class="rev-label">Tindakan Pelaksanaan Lapangan *</label><textarea id="revCloseAct" class="rev-textarea" placeholder="Jelaskan apa yang sudah dikerjakan di lapangan..."></textarea></div>
      <div style="margin-bottom:12px;"><label class="rev-label">Hasil Aktual / Verifikasi PM</label><textarea id="revCloseOut" class="rev-textarea" placeholder="Ringkasan hasil aktual & bukti verifikasi..."></textarea></div>
      <button class="rev-btn rev-btn-primary" onclick="window.__revSubmitCloseCr('${esc(changeId)}')">Sahkan Penutupan CR</button>
    `);
  };
  window.__revSubmitCloseCr = async function (changeId) {
    const fd = new FormData();
    fd.append('action', 'close_cr');
    fd.append('changeId', changeId);
    fd.append('executionDate', document.getElementById('revCloseDate').value);
    fd.append('actionsTaken', document.getElementById('revCloseAct').value.trim());
    fd.append('actualOutcome', document.getElementById('revCloseOut').value.trim());
    const res = await fetch('backend/api_knowledge_base.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (res.ok && json.status === 'success') {
      document.getElementById('revPmModal').classList.remove('open');
      renderKbLifecycle();
    }
  };
  window.__revPublishKbModal = function (docId, changeId, closureStatus) {
    const isClosed = (closureStatus || '').toUpperCase() === 'CLOSED';
    showModal(`Pemeriksaan Sebelum Terbit: ${docId}`, `
      <div class="rev-callout ${isClosed ? 'ok' : 'warn'}">
        Status penutupan CR <b>${esc(changeId)}</b>: <b>${esc(closureStatus)}</b>.
        ${isClosed ? 'CR sudah ditutup — lanjutkan checklist kurasi.' : 'Penerbitan akan ditolak sistem sampai CR ditutup terlebih dahulu.'}
      </div>
      <label class="rev-check-item"><input type="checkbox" id="chkCrClosed" ${isClosed ? 'checked' : ''}> CR terkait sudah selesai dilaksanakan dan berstatus <b>CLOSED</b>.</label>
      <label class="rev-check-item"><input type="checkbox" id="chkEv"> Bukti foto/dokumen lapangan telah diperiksa.</label>
      <label class="rev-check-item"><input type="checkbox" id="chkRoot"> Akar penyebab perubahan sudah tertulis jelas.</label>
      <label class="rev-check-item"><input type="checkbox" id="chkSol"> Solusi yang diterapkan sudah terverifikasi berhasil.</label>
      <div style="margin:10px 0;"><label class="rev-label">Catatan Kurator</label><textarea id="revCurNote" class="rev-textarea" placeholder="Catatan hasil pemeriksaan..."></textarea></div>
      <button class="rev-btn rev-btn-success" onclick="window.__revSubmitPublishKb('${esc(docId)}')">Terbitkan sebagai Pengetahuan Resmi</button>
    `);
  };
  window.__revSubmitPublishKb = async function (docId) {
    const checklist = {
      cr_closed: document.getElementById('chkCrClosed').checked,
      evidence_checked: document.getElementById('chkEv').checked,
      root_cause_clear: document.getElementById('chkRoot').checked,
      solution_verified: document.getElementById('chkSol').checked,
    };
    const fd = new FormData();
    fd.append('action', 'curate');
    fd.append('docId', docId);
    fd.append('targetStatus', 'PUBLISHED');
    fd.append('curationNotes', document.getElementById('revCurNote').value.trim());
    fd.append('checklist', JSON.stringify(checklist));
    const res = await fetch('backend/api_knowledge_base.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (json.success) {
      document.getElementById('revPmModal').classList.remove('open');
      renderKbLifecycle();
    }
  };

  // ---------- POIN 3: Waktu Keputusan vs Dampak Jadwal (CPM) + Manual vs Digital ----------
  async function renderCpmAndBenchmark() {
    const host = document.getElementById('dashboard');
    if (!host) return;
    let panel = document.getElementById('revCpmPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'revCpmPanel';
      panel.className = 'rev-panel';
      host.appendChild(panel);
    }
    const pid = activeProj();
    try {
      const res = await fetch(`backend/api_cpm_benchmark.php?project_id=${encodeURIComponent(pid)}&case_id=CR-002`);
      const d = await res.json();
      const sum = d.summary || {};
      const cpm = d.cpm || { activities: [], critical_path: [] };
      const bm = d.benchmark || {};
      const maxH = Math.max(bm.manual_total_hours || 1, bm.digital_total_hours || 1);

      const crRows = (d.cr_timing || []).map(r => `
        <tr>
          <td><strong>${esc(r.changeId)}</strong></td>
          <td>${esc(r.wbs_code || '—')}</td>
          <td>${r.decision_duration_hours != null ? `<b>${r.decision_duration_hours} jam</b> (${r.decision_duration_days} hr)` : '<span class="rev-sub">Belum diputuskan</span>'}</td>
          <td>+${r.activity_time_impact_days} hari</td>
          <td>${esc(r.mapped_activity)}</td>
          <td><span class="rev-badge ${r.is_on_critical_path ? 'rev-b-red' : 'rev-b-green'}">${r.is_on_critical_path ? 'KRITIS (Float 0)' : 'Non-kritis (Float ' + r.total_float_days + ' hr)'}</span></td>
          <td><strong>${r.project_schedule_delay_days > 0 ? '+' + r.project_schedule_delay_days + ' hari' : '0 hari'}</strong></td>
        </tr>`).join('');

      const actRows = (cpm.activities || []).map(a => `
        <tr class="${a.is_critical ? 'rev-crit' : ''}">
          <td><strong>${esc(a.activity_code)}</strong></td>
          <td>${esc(a.activity_name)}</td>
          <td>${a.duration_days} hr</td>
          <td>${esc((a.predecessors || []).join(', ') || '—')}</td>
          <td>${a.es} – ${a.ef}</td>
          <td>${a.ls} – ${a.lf}</td>
          <td><strong>${a.total_float} hr</strong></td>
          <td>${a.is_critical ? '<span class="rev-badge rev-b-red">Jalur Kritis</span>' : '<span class="rev-badge rev-b-slate">Punya Kelonggaran</span>'}</td>
        </tr>`).join('');

      const bmSteps = (bm.manual_steps || []).map((ms, i) => {
        const ds = (bm.digital_steps || [])[i] || { elapsed_hours: 0 };
        return `
          <div class="rev-bar-row">
            <div class="rev-bar-lbl"><span><b>${ms.step_order}.</b> ${esc(ms.step_name)}</span><span>Manual: <b>${ms.elapsed_hours} jam</b> · Digital: <b>${ds.elapsed_hours} jam</b></span></div>
            <div class="rev-bar-track" style="margin-bottom:3px;"><div class="rev-bar-fill manual" style="width:${Math.max(2, (ms.elapsed_hours / 125) * 100)}%"></div></div>
            <div class="rev-bar-track"><div class="rev-bar-fill digital" style="width:${Math.max(2, (ds.elapsed_hours / 125) * 100)}%"></div></div>
          </div>`;
      }).join('');

      panel.innerHTML = `
        <div class="rev-panel-head">
          <div>
            <h3>Waktu Pengambilan Keputusan vs Dampak Jadwal Proyek (CPM)</h3>
            <p class="rev-sub">Durasi berkas lengkap → keputusan sah <b>dipisahkan</b> dari dampak durasi aktivitas dan perubahan akhir proyek (memakai jalur kritis & kelonggaran/float).</p>
          </div>
          <span class="rev-badge rev-b-amber">Jadwal CPM: Data Contoh ${esc(pid)}</span>
        </div>
        <div class="rev-kpi-row">
          <div class="rev-kpi blue"><div class="k-lbl">Rata-Rata Durasi Keputusan</div><div class="k-val">${sum.avg_decision_days ?? '—'} hr</div><div class="k-note">${sum.avg_decision_hours ?? '—'} jam (berkas lengkap → sah)</div></div>
          <div class="rev-kpi"><div class="k-lbl">Durasi Total Proyek (CPM)</div><div class="k-val">${sum.project_duration_days || 0} hr</div><div class="k-note">${sum.critical_path_count || 0} aktivitas di jalur kritis</div></div>
          <div class="rev-kpi red"><div class="k-lbl">Manual (${esc(bm.case_change_id || 'CR-002')})</div><div class="k-val">${bm.manual_total_days || 0} hr</div><div class="k-note">${bm.manual_total_hours || 0} jam total</div></div>
          <div class="rev-kpi green"><div class="k-lbl">Digital WYLCORE</div><div class="k-val">${bm.digital_total_days || 0} hr</div><div class="k-note">Hemat ${bm.saving_percent || 0}% (${bm.saving_days || 0} hr)</div></div>
        </div>
        <div class="rev-callout">
          <strong>Jalur Kritis:</strong> <span class="rev-mono">${esc((cpm.critical_path || []).join(' → '))}</span><br>
          Perubahan pada aktivitas <b>kritis (float = 0)</b> langsung menggeser tanggal selesai proyek. Perubahan pada aktivitas non-kritis hanya menggeser proyek jika melebihi nilai <b>float</b>.
        </div>
        <div class="rev-table-wrap" style="margin-bottom:14px;">
          <table class="rev-table">
            <thead><tr><th>CR</th><th>WBS</th><th>Durasi Keputusan</th><th>Dampak Aktivitas</th><th>Aktivitas Jadwal</th><th>Posisi Jalur</th><th>Dampak Akhir Proyek</th></tr></thead>
            <tbody>${crRows}</tbody>
          </table>
        </div>
        <div class="rev-grid-2">
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;font-size:14px;">Perbandingan Manual vs Digital — Kasus ${esc(bm.case_change_id || 'CR-002')}</h4>
            <p class="rev-sub" style="margin-bottom:10px;"><span class="rev-badge rev-b-red">Merah = Manual (${bm.manual_total_hours} jam)</span> <span class="rev-badge rev-b-green">Hijau = Digital (${bm.digital_total_hours} jam)</span></p>
            ${bmSteps}
          </div>
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;font-size:14px;">Jaringan Aktivitas & Kelonggaran (Total Float)</h4>
            <div class="rev-table-wrap" style="max-height:310px;overflow-y:auto;">
              <table class="rev-table">
                <thead><tr><th>Kode</th><th>Aktivitas</th><th>Dur</th><th>Pendahulu</th><th>ES–EF</th><th>LS–LF</th><th>Float</th><th>Status</th></tr></thead>
                <tbody>${actRows}</tbody>
              </table>
            </div>
          </div>
        </div>`;
    } catch (e) {
      panel.innerHTML = `<div class="rev-callout err">Gagal memuat analisis CPM: ${esc(e.message)}</div>`;
    }
  }

  // ---------- POIN 4: Ilustrasi Jembatan Beton Pracetak ----------
  function renderBridgeIllustration() {
    const host = document.getElementById('laporan');
    if (!host || document.getElementById('revBridgePanel')) return;
    const panel = document.createElement('div');
    panel.id = 'revBridgePanel';
    panel.className = 'rev-panel';
    panel.innerHTML = `
      <div class="rev-panel-head">
        <div>
          <h3>Ilustrasi Jembatan Beton Pracetak (Bahan Paparan Lintas Bidang)</h3>
          <p class="rev-sub">Membantu hadirin non-sipil memahami komponen utama jembatan dan urutan pelaksanaannya sebelum membaca data perubahan WBS.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="rev-btn rev-btn-primary" href="assets/jembatan-pracetak-berlabel.svg" download>Unduh Diagram Berlabel (SVG)</a>
          <a class="rev-btn" href="assets/jembatan-pracetak-ai.jpg" download>Unduh Ilustrasi Realistis (JPG)</a>
        </div>
      </div>
      <div class="rev-grid-2">
        <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#f8fafc;">
          <img src="assets/jembatan-pracetak-berlabel.svg" alt="Diagram komponen jembatan beton pracetak berlabel" style="width:100%;display:block;">
          <div style="padding:8px 12px;font-size:12px;color:#475569;"><b>Diagram Vektor Berlabel:</b> Memuat kode WBS tiap komponen dan 6 urutan pelaksanaan utama.</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#f8fafc;">
          <img src="assets/jembatan-pracetak-ai.jpg" alt="Ilustrasi 3D jembatan beton pracetak" style="width:100%;display:block;" onerror="this.closest('div').style.display='none'">
          <div style="padding:8px 12px;font-size:12px;color:#475569;"><b>Ilustrasi Visual (Isometrik):</b> Cocok untuk slide pembuka paparan lintas bidang.</div>
        </div>
      </div>`;
    host.appendChild(panel);
  }

  // ---------- Init ----------
  function init() {
    renderCpmAndBenchmark();
    renderWbsVersions();
    renderKbLifecycle();
    renderBridgeIllustration();

    const origShow = window.showSection;
    if (typeof origShow === 'function') {
      window.showSection = function (id, btn) {
        const out = origShow.apply(this, arguments);
        if (id === 'dashboard') renderCpmAndBenchmark();
        if (id === 'bim') renderWbsVersions();
        if (id === 'knowledge-base') renderKbLifecycle();
        if (id === 'laporan') renderBridgeIllustration();
        return out;
      };
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 600);
})();
