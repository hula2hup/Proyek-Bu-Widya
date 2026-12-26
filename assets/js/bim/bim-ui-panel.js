/* Menghubungkan viewer 3D dengan pilihan model, filter CR, keterangan warna, dan panel objek
   di admin.html, project-manager.html, dan site-engineer.html. */
(function () {
  'use strict';
  const B = window.WYLCORE_BIM;
  const $ = id => document.getElementById(id);
  const DASH = '—';
  const CR_LABEL = { PENDING: 'Menunggu', APPROVED: 'Disetujui', REJECTED: 'Ditolak' };
  const FILTERS = {
    review: [['all', 'Semua CR'], ['pending', 'CR menunggu'], ['approved', 'CR disetujui'], ['clash', 'Risiko tinggi']],
    engineer: [['all', 'Semua CR proyek'], ['mine', 'Hanya CR saya']]
  };
  const TEST = {
    pending: d => d.changeRequests.some(c => c.status === 'PENDING'),
    approved: d => d.changeRequests.some(c => c.status === 'APPROVED'),
    clash: d => d.computedStatus === 'Clash',
    mine: d => d.changeRequests.some(c => c.isMine)
  };

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const rupiah = v => 'Rp ' + Number(v).toLocaleString('id-ID');
  const tanggal = v => { const d = new Date(v); return !v || isNaN(d) ? v || '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };

  /* opt: role ('Admin' | 'Project Manager' | 'Site Engineer'), canOpenCr(id), openCr(id),
     getProject() dan setProject(id) kalau halaman punya pilihan proyek sendiri */
  B.initPage = function (opt) {
    const engineer = opt.role === 'Site Engineer';
    const P = { models: [], project: null, data: null, offline: false, turn: 0 };
    const viewer = B.createViewer({ canvas: $('bimThreeCanvas'), wrap: $('bimViewerWrap'), onSelect: show });
    const pick = $('bimModelSelect'), filter = $('bimCrFilter');

    (engineer ? FILTERS.engineer : FILTERS.review).forEach(f => filter.add(new Option(f[1], f[0])));
    filter.onchange = () => { viewer.select(null); applyFilter(); };
    pick.onchange = () => change(pick.value);

    function note(text) { $('bimNote').textContent = text || ''; }
    function element(id) {
      if (!id) return null;
      const fromDb = P.data && P.data.elements[id];
      if (fromDb) return fromDb;
      const local = viewer.model && viewer.model.elements.find(e => e.bimObjectId === id);
      return local ? Object.assign({ computedStatus: 'Normal', wbs: null, changeRequests: [], knowledge: [] }, local) : null;
    }
    function applyFilter() {
      const t = TEST[filter.value];
      viewer.setFilter(t ? (id, d) => !!d && t(d) : null);
    }

    function legend() {
      const count = {}, rows = P.data ? Object.values(P.data.elements) : [];
      rows.forEach(e => { count[e.computedStatus] = (count[e.computedStatus] || 0) + 1; });
      $('bimLegend').replaceChildren(...['Clash', 'Affected', 'Change'].map(k => {
        const item = el('span', 'bim-key bim-st-' + k);
        item.append(el('i'), B.STATUS[k].label + ' ' + (count[k] || 0));
        return item;
      }));
    }

    function crItem(c) {
      const box = el('div', 'bim-cr'), head = el('div', 'bim-cr-head');
      if (opt.openCr && opt.canOpenCr && opt.canOpenCr(c.changeId)) {
        const a = el('button', 'bim-link', c.changeId);
        a.type = 'button'; a.onclick = () => opt.openCr(c.changeId);
        head.append(a);
      } else head.append(el('b', '', c.changeId));
      head.append(el('span', 'bim-cr-state', CR_LABEL[c.status] || c.status));
      if (engineer) head.append(el('span', 'bim-owner', c.isMine ? 'CR Saya' : 'CR Rekan'));
      box.append(head, el('p', '', c.description || 'Tanpa deskripsi'));
      const meta = ['Risiko ' + c.risk + (c.riskVariable ? ' (' + c.riskVariable + ')' : ''), 'Prioritas ' + c.priority, c.submittedBy, tanggal(c.changeDate)];
      box.append(el('small', '', meta.filter(Boolean).join(', ')));
      const impact = [c.costImpact ? 'Biaya ' + rupiah(c.costImpact) : '', c.timeImpact ? 'Waktu ' + c.timeImpact + ' hari' : ''].filter(Boolean);
      if (impact.length) box.append(el('small', '', impact.join(', ')));
      if (c.approvalNotes) box.append(el('small', '', 'Catatan: ' + c.approvalNotes));
      return box;
    }
    function knowledgeItem(k) {
      const box = el('details', 'bim-kb');
      box.append(el('summary', '', k.documentName || [k.risk_kode, k.risk_nama].filter(Boolean).join(' ') || 'Referensi'));
      const src = k.source === 'knowledge_base' ? [k.docId, k.validationStatus] : ['Repository', k.wbs_kode];
      box.append(el('small', '', src.filter(Boolean).join(', ')));
      [['Insight', k.insight], ['Saran', k.saran], ['Solusi yang dipakai', k.applied_solution], ['Dampak aktual', k.actual_impact]].forEach(r => {
        if (r[1]) box.append(el('h5', '', r[0]), el('p', '', r[1]));
      });
      return box;
    }

    function show(id) {
      const e = element(id), linked = $('bimOiLinked'), wbs = (e && e.wbs) || {};
      $('bimObjInfoPanel').classList.toggle('is-empty', !e);
      $('bimOiDetailWrap').style.display = 'none';
      $('bimTargetLabel').textContent = e ? e.elementName : 'klik elemen pada model';
      $('bimOiId').textContent = e ? e.bimObjectId : DASH;
      $('bimOiType').textContent = e ? e.elementName : DASH;
      $('bimOiWbs').textContent = wbs.kode ? [wbs.kode + ' ' + (wbs.nama || ''), wbs.wbsLevel6].filter(Boolean).join(', ') : 'Belum dipetakan';
      $('bimOiStatus').textContent = e ? B.STATUS[e.computedStatus].label : DASH;
      $('bimOiStatus').className = 'oi-val' + (e ? ' bim-st-' + e.computedStatus : '');
      $('bimOiCr').textContent = !e ? DASH : P.offline ? 'Data belum tersedia' : e.changeRequests.length ? e.changeRequests.length + ' CR' : 'Tidak ada CR';
      linked.replaceChildren();
      if (e && e.changeRequests.length) linked.append(el('h4', '', 'Change Request'), ...e.changeRequests.map(crItem));
      if (e && e.knowledge.length) linked.append(el('h4', '', 'Knowledge'), ...e.knowledge.map(knowledgeItem));
      const ask = $('btnOpenChangeFromObj');
      if (ask) ask.disabled = !e || P.offline;
      $('bimObjInfoPanel').scrollTop = 0;
    }

    function change(projectId) {
      const job = open(projectId, true);
      if (opt.setProject) opt.setProject(projectId);
      return job;
    }

    async function open(projectId, fresh) {
      const turn = ++P.turn, m = P.models.find(x => x.project_id === projectId);
      if (!m) return;
      const same = viewer.key === m.model_key;
      P.project = projectId; pick.value = projectId;
      if (!same) {
        P.data = null;
        if (!B.registry.has(m.model_key)) { note('File model 3D untuk proyek ini belum ada.'); return; }
        viewer.load(m.model_key);
        viewer.setHome(m.camera_pos, m.camera_target);
        show(null); legend();
      }
      if (P.offline) return;
      try {
        const body = await B.api.project(projectId, fresh);
        if (turn !== P.turn) return;
        P.data = body;
        const lost = body.summary.unlinked_cr;
        note(lost ? lost + ' CR proyek ini belum terhubung ke elemen model.' : '');
      } catch (err) {
        if (turn !== P.turn) return;
        note(err.message);
      }
      viewer.setData(P.data ? P.data.elements : {});
      legend(); applyFilter();
      if (viewer.selected) viewer.select(viewer.selected); else show(null);
    }

    const ready = B.api.models().catch(err => {
      if (err.code === 401 || err.code === 403) { note(err.message); return []; }
      P.offline = true;
      note('Data proyek belum bisa dimuat. Model tampil tanpa CR.');
      return B.registry.list();
    }).then(list => {
      P.models = list;
      pick.replaceChildren(...list.map(m => new Option(m.project_id + ' ' + m.model_name, m.project_id)));
      pick.disabled = filter.disabled = !list.length;
      show(null); legend();
      if (!list.length) { if (!$('bimNote').textContent) note('Belum ada model 3D untuk proyek Anda.'); return null; }
      const first = opt.getProject && opt.getProject();
      return open(list.some(m => m.project_id === first) ? first : list[0].project_id);
    });

    return {
      viewer, ready,
      get projectId() { return P.project; },
      current() { return element(viewer.selected); },
      async refresh() {
        await ready;
        const id = (opt.getProject && opt.getProject()) || P.project;
        if (id) return open(P.models.some(m => m.project_id === id) ? id : P.project, true);
      },
      async focus(id) {
        await ready;
        const m = P.models.find(x => id.indexOf(x.project_id + '-BIM-') === 0);
        if (!m) return false;
        await (m.project_id === P.project ? open(m.project_id) : change(m.project_id));
        if (!viewer.ids().includes(id)) return false;
        filter.value = 'all'; applyFilter();
        viewer.select(id, { focus: true });
        return true;
      },
      reset() { viewer.reset(); },
      wireframe() { return viewer.toggleWireframe(); },
      statusColors() { P.full = !P.full; viewer.setColorMode(P.full ? 'status' : 'cr'); return P.full; }
    };
  };

  /* Daftar pilihan ID untuk kolom BIM Object ID di form CR */
  B.fillIdList = async function (projectId) {
    const list = $('bimObjectIdList');
    if (!list || !projectId) return;
    let rows;
    try { rows = Object.values((await B.api.project(projectId)).elements); } catch (_) { rows = B.registry.elements(projectId); }
    list.replaceChildren(...rows.map(e => { const o = new Option(e.elementName, e.bimObjectId); o.label = e.elementName; return o; }));
  };
})();
