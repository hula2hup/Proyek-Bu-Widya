/* WYLCORE Revisi 2027 — Admin Enhancements (Poin 6 & Poin 7) */
(function () {
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function rp(n) {
    if (n == null || n === '') return '—';
    return 'Rp ' + Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  }

  // ---------- POIN 6: Penelusuran Cepat WBS & Risiko (Admin -> Site Engineer) ----------
  function mountSearchPanel() {
    const host = document.getElementById('site-engineer');
    if (!host || document.getElementById('revSearchPanel')) return;
    const panel = document.createElement('div');
    panel.id = 'revSearchPanel';
    panel.className = 'rev-panel';
    panel.style.marginBottom = '18px';
    panel.innerHTML = `
      <div class="rev-panel-head">
        <div>
          <h3>Penelusuran Cepat WBS & Risiko (Penyaringan Konteks)</h3>
          <p class="rev-sub">Mempercepat penelaahan CR dengan filter konteks, urutan skor relevansi, dan pengukuran waktu pencarian otomatis.</p>
        </div>
        <span class="rev-badge rev-b-blue" id="revSearchTiming">Siap mencari</span>
      </div>
      <div class="rev-filter-grid">
        <div><label class="rev-label">Kata Kunci</label><input id="rsQ" class="rev-input" placeholder="cth: aspal, girder, K3L"></div>
        <div><label class="rev-label">Prefix WBS</label><input id="rsWbs" class="rev-input" placeholder="cth: 1.7 atau 6.1"></div>
        <div><label class="rev-label">Kode Risiko</label><input id="rsRisk" class="rev-input" placeholder="cth: R5.1"></div>
        <div><label class="rev-label">Tingkat Risiko</label><select id="rsTier" class="rev-select">
          <option value="">Semua</option><option value="high">Tinggi (≥ 8)</option><option value="medium">Sedang (5–7)</option><option value="low">Rendah (≤ 4)</option>
        </select></div>
        <div><label class="rev-label">Status CR</label><select id="rsStatus" class="rev-select">
          <option value="">Semua</option><option value="PENDING">PENDING</option><option value="APPROVED">APPROVED</option><option value="REJECTED">REJECTED</option>
        </select></div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <button class="rev-btn rev-btn-primary" onclick="window.__revRunSearch()">Telusuri</button>
          <button class="rev-btn" onclick="window.__revResetSearch()">Reset</button>
        </div>
      </div>
      <div id="revSearchMetrics" class="rev-kpi-row" style="display:none;"></div>
      <div id="revSearchResults"></div>`;
    const firstCard = host.querySelector('.stats-grid, .card, .se-card');
    if (firstCard && firstCard.parentNode === host) host.insertBefore(panel, firstCard);
    else host.appendChild(panel);
  }

  window.__revResetSearch = function () {
    ['rsQ','rsWbs','rsRisk','rsTier','rsStatus'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.getElementById('revSearchMetrics').style.display = 'none';
    document.getElementById('revSearchResults').innerHTML = '';
    document.getElementById('revSearchTiming').textContent = 'Siap mencari';
  };

  window.__revRunSearch = async function () {
    const params = new URLSearchParams({
      q: document.getElementById('rsQ').value.trim(),
      wbs_prefix: document.getElementById('rsWbs').value.trim(),
      risk_code: document.getElementById('rsRisk').value.trim(),
      risk_tier: document.getElementById('rsTier').value,
      status: document.getElementById('rsStatus').value,
    });
    const res = await fetch('backend/api_search_cr.php?' + params.toString());
    const d = await res.json();
    const m = d.metrics || {};
    document.getElementById('revSearchTiming').textContent = `${m.duration_ms ?? 0} ms · ${m.relevant_count ?? 0} relevan`;

    const mk = document.getElementById('revSearchMetrics');
    mk.style.display = 'grid';
    mk.innerHTML = `
      <div class="rev-kpi green"><div class="k-lbl">Waktu Pencarian</div><div class="k-val">${m.duration_ms ?? 0} ms</div><div class="k-note">vs ±18 menit manual</div></div>
      <div class="rev-kpi blue"><div class="k-lbl">Hasil Ditemukan</div><div class="k-val">${m.result_count ?? 0}</div><div class="k-note">${m.repo_match_count ?? 0} aturan WBS-risiko</div></div>
      <div class="rev-kpi amber"><div class="k-lbl">Relevansi (Precision)</div><div class="k-val">${m.precision_pct ?? 0}%</div><div class="k-note">${m.relevant_count ?? 0} hasil relevan</div></div>
      <div class="rev-kpi"><div class="k-lbl">Skor Tertinggi</div><div class="k-val">${m.top_score ?? '—'}%</div><div class="k-note">urut skor tertinggi</div></div>`;

    const rows = (d.results || []).map(r => `
      <tr>
        <td><strong>${esc(r.changeId)}</strong><br><span class="rev-badge ${r.status === 'APPROVED' ? 'rev-b-green' : r.status === 'REJECTED' ? 'rev-b-red' : 'rev-b-amber'}">${esc(r.status)}</span></td>
        <td><b>${esc(r.description)}</b><br><small>${esc(r.wbsLevel5 || '')}</small></td>
        <td>${esc(r.riskVariable || '—')} (${esc(r.risk || '—')}/10)<br><small>${esc(r.risk_nama || '')}</small></td>
        <td><strong>${r.relevance_score}%</strong><br>${(r.match_reasons || []).map(x => `<span class="rev-badge rev-b-blue" style="margin:2px 2px 0 0;">${esc(x)}</span>`).join('')}</td>
      </tr>`).join('') || '<tr><td colspan="4">Tidak ada hasil yang cocok.</td></tr>';

    const repo = (d.repository_matches || []).slice(0, 4).map(rm =>
      `<li><b>${esc(rm.wbs_kode)} · ${esc(rm.risk_kode)}</b> (${esc(rm.risk_nama)}) — ${esc(rm.saran)}</li>`).join('');

    document.getElementById('revSearchResults').innerHTML = `
      <div class="rev-table-wrap"><table class="rev-table">
        <thead><tr><th>CR</th><th>Uraian & WBS</th><th>Risiko</th><th>Relevansi</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      ${repo ? `<div class="rev-callout" style="margin-top:10px;"><b>Referensi Repositori WBS–Risiko yang Cocok:</b><ul>${repo}</ul></div>` : ''}`;
  };

  // ---------- POIN 7: Log Negosiasi & Berita Acara (Admin -> Project Manager) ----------
  let currentBaCr = '';
  async function mountNegoPanel() {
    const host = document.getElementById('project-manager');
    if (!host || document.getElementById('revNegoPanel')) return;
    const panel = document.createElement('div');
    panel.id = 'revNegoPanel';
    panel.className = 'rev-panel';
    host.appendChild(panel);
    loadNegoSummary();
  }

  async function loadNegoSummary() {
    const panel = document.getElementById('revNegoPanel');
    if (!panel) return;
    try {
      const res = await fetch('backend/api_cr_negotiations.php?action=list');
      const d = await res.json();
      const th = d.thresholds || { min_risk: 8, min_cost: 100000000 };
      const rows = (d.items || []).map(r => `
        <tr>
          <td><strong>${esc(r.changeId)}</strong><br><small>${esc(r.description || '')}</small></td>
          <td>${esc(r.risk || '—')}/10 · ${rp(r.costImpact)}</td>
          <td><span class="rev-badge ${r.ba_required ? 'rev-b-red' : 'rev-b-slate'}">${r.ba_required ? 'WAJIB BA' : 'Opsional'}</span></td>
          <td>${r.nego_count} putaran</td>
          <td>${r.latest_ba_status ? `<span class="rev-badge ${r.latest_ba_status === 'SIGNED' ? 'rev-b-green' : 'rev-b-amber'}">${esc(r.latest_ba_status)}</span><br><small>${esc(r.ba_number || '')}</small>` : '<span class="rev-sub">Belum ada BA</span>'}</td>
          <td><button class="rev-btn rev-btn-sm rev-btn-primary" onclick="window.__revOpenNegoDetail('${esc(r.changeId)}')">Kelola Negosiasi & BA</button></td>
        </tr>`).join('');

      panel.innerHTML = `
        <div class="rev-panel-head">
          <div>
            <h3>Subsistem Pencatatan Negosiasi & Berita Acara (BA)</h3>
            <p class="rev-sub">Usulan subsistem untuk merekam putaran negosiasi dan menjadikan BA bertanda tangan sebagai dasar sah persetujuan CR.</p>
          </div>
          <span class="rev-badge rev-b-red">Wajib BA jika risiko ≥ ${th.min_risk} atau biaya ≥ ${rp(th.min_cost)}</span>
        </div>
        <div class="rev-table-wrap"><table class="rev-table">
          <thead><tr><th>CR</th><th>Risiko & Biaya</th><th>Aturan BA</th><th>Negosiasi</th><th>Status BA</th><th>Aksi</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <div id="revNegoDetail" style="margin-top:14px;"></div>`;
    } catch (e) {
      panel.innerHTML = `<div class="rev-callout err">Gagal memuat subsistem negosiasi: ${esc(e.message)}</div>`;
    }
  }

  window.__revOpenNegoDetail = async function (changeId) {
    currentBaCr = changeId;
    const box = document.getElementById('revNegoDetail');
    const res = await fetch(`backend/api_cr_negotiations.php?action=list&changeId=${encodeURIComponent(changeId)}`);
    const d = await res.json();
    const g = d.gate || {};
    const negos = d.negotiations || [];
    const bas = d.minutes || [];

    box.innerHTML = `
      <div style="border-top:2px solid #e2e8f0;padding-top:14px;">
        <div class="rev-callout ${g.allowed_to_approve ? 'ok' : 'err'}">
          <b>Gerbang Persetujuan ${esc(changeId)}:</b> ${g.allowed_to_approve ? 'BOLEH APPROVE' : 'DITAHAN — MENUNGGU BA SIGNED'} — ${esc(g.reason || '')}
        </div>
        <div class="rev-grid-2">
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;">Log Negosiasi (Berversi)</h4>
            <div class="rev-table-wrap" style="margin-bottom:10px;"><table class="rev-table">
              <thead><tr><th>Ver</th><th>Pihak & Alternatif</th><th>Biaya / Waktu</th><th>Status</th></tr></thead>
              <tbody>${negos.map(n => `<tr>
                <td><b>${esc(n.version_label)}</b></td>
                <td><small>${esc(n.parties)}</small><br><b>${esc(n.proposed_alternative)}</b>${n.agreement ? `<br><small><i>Hasil: ${esc(n.agreement)}</i></small>` : ''}</td>
                <td>${rp(n.cost_proposal)}<br>${n.time_proposal_days ?? '—'} hr</td>
                <td><span class="rev-badge ${n.status === 'AGREED' ? 'rev-b-green' : 'rev-b-amber'}">${esc(n.status)}</span></td>
              </tr>`).join('') || '<tr><td colspan="4">Belum ada putaran negosiasi.</td></tr>'}</tbody>
            </table></div>
            <div class="rev-filter-grid">
              <div><label class="rev-label">Pihak Terlibat *</label><input id="ngParties" class="rev-input" placeholder="Kontraktor; Konsultan; PPK"></div>
              <div><label class="rev-label">Status</label><select id="ngStatus" class="rev-select"><option>PROPOSED</option><option>COUNTER</option><option>AGREED</option><option>REJECTED</option></select></div>
              <div><label class="rev-label">Usulan Biaya (Rp)</label><input id="ngCost" type="number" class="rev-input"></div>
              <div><label class="rev-label">Usulan Waktu (hr)</label><input id="ngTime" type="number" class="rev-input"></div>
            </div>
            <div style="margin-bottom:8px;"><label class="rev-label">Alternatif yang Dibahas *</label><textarea id="ngAlt" class="rev-textarea" placeholder="Uraikan alternatif teknis/biaya..."></textarea></div>
            <div style="margin-bottom:8px;"><label class="rev-label">Kesepakatan Putaran Ini</label><input id="ngAgr" class="rev-input" placeholder="Hasil sementara / kesepakatan akhir"></div>
            <button class="rev-btn rev-btn-primary" onclick="window.__revAddNego()">+ Catat Putaran Negosiasi</button>
          </div>
          <div>
            <h4 style="margin:0 0 8px;color:#0f2d52;">Berita Acara (BA)</h4>
            <div class="rev-table-wrap" style="margin-bottom:10px;"><table class="rev-table">
              <thead><tr><th>Nomor & Versi</th><th>Ringkasan & Nilai</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>${bas.map(b => `<tr>
                <td><b>${esc(b.ba_number)}</b> (v${b.version_no})<br><small class="rev-mono">${esc((b.content_hash || 'draft').slice(0,12))}</small></td>
                <td>${esc(b.summary)}<br><small>${rp(b.agreed_cost)} · ${b.agreed_time_days ?? '—'} hr</small></td>
                <td><span class="rev-badge ${b.status === 'SIGNED' ? 'rev-b-green' : b.status === 'SUPERSEDED' ? 'rev-b-slate' : 'rev-b-amber'}">${esc(b.status)}</span></td>
                <td>${b.status === 'DRAFT' ? `<button class="rev-btn rev-btn-sm rev-btn-success" onclick="window.__revSignBa(${b.id})">Tandatangani</button>` : '—'}</td>
              </tr>`).join('') || '<tr><td colspan="4">Belum ada Berita Acara.</td></tr>'}</tbody>
            </table></div>
            <div style="margin-bottom:8px;"><label class="rev-label">Peserta Rapat *</label><input id="baPart" class="rev-input" placeholder="PM; Konsultan Supervisi; PPK"></div>
            <div class="rev-filter-grid">
              <div><label class="rev-label">Biaya Disepakati (Rp)</label><input id="baCost" type="number" class="rev-input"></div>
              <div><label class="rev-label">Waktu Disepakati (hr)</label><input id="baTime" type="number" class="rev-input"></div>
            </div>
            <div style="margin-bottom:8px;"><label class="rev-label">Ringkasan Berita Acara *</label><textarea id="baSum" class="rev-textarea" placeholder="Ringkasan kesepakatan final rapat..."></textarea></div>
            <button class="rev-btn rev-btn-primary" onclick="window.__revSaveBa()">Simpan Draft Berita Acara</button>
          </div>
        </div>
      </div>`;
  };

  window.__revAddNego = async function () {
    const fd = new FormData();
    fd.append('action', 'add_negotiation');
    fd.append('change_id', currentBaCr);
    fd.append('parties', document.getElementById('ngParties').value.trim());
    fd.append('status', document.getElementById('ngStatus').value);
    fd.append('cost_proposal', document.getElementById('ngCost').value);
    fd.append('time_proposal_days', document.getElementById('ngTime').value);
    fd.append('proposed_alternative', document.getElementById('ngAlt').value.trim());
    fd.append('agreement', document.getElementById('ngAgr').value.trim());
    const res = await fetch('backend/api_cr_negotiations.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (json.status === 'success') { await loadNegoSummary(); window.__revOpenNegoDetail(currentBaCr); }
  };
  window.__revSaveBa = async function () {
    const fd = new FormData();
    fd.append('action', 'save_ba');
    fd.append('change_id', currentBaCr);
    fd.append('participants', document.getElementById('baPart').value.trim());
    fd.append('agreed_cost', document.getElementById('baCost').value);
    fd.append('agreed_time_days', document.getElementById('baTime').value);
    fd.append('summary', document.getElementById('baSum').value.trim());
    const res = await fetch('backend/api_cr_negotiations.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (json.status === 'success') { await loadNegoSummary(); window.__revOpenNegoDetail(currentBaCr); }
  };
  window.__revSignBa = async function (baId) {
    const signedBy = prompt('Nama pihak yang menandatangani Berita Acara:', 'PM Kontraktor; Konsultan Supervisi; PPK');
    if (!signedBy) return;
    const fd = new FormData();
    fd.append('action', 'sign_ba');
    fd.append('ba_id', baId);
    fd.append('signed_by', signedBy);
    const res = await fetch('backend/api_cr_negotiations.php', { method: 'POST', body: fd });
    const json = await res.json();
    alert(json.message || 'Selesai');
    if (json.status === 'success') { await loadNegoSummary(); window.__revOpenNegoDetail(currentBaCr); }
  };

  function init() {
    mountSearchPanel();
    mountNegoPanel();
    const orig = window.switchMenu;
    if (typeof orig === 'function') {
      window.switchMenu = function (id, el) {
        const out = orig.apply(this, arguments);
        if (id === 'site-engineer') mountSearchPanel();
        if (id === 'project-manager') mountNegoPanel();
        return out;
      };
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 600);
})();
