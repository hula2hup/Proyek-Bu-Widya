/* Viewer 3D WYLCORE untuk Three.js r128 (script biasa, tanpa bundler).
   Satuan meter. x = arah A1 ke A2, y = atas, z = sisi kanan arah A1 ke A2. */
(function () {
  'use strict';
  const B = window.WYLCORE_BIM = window.WYLCORE_BIM || {};
  B.models = B.models || {};

  B.STATUS = {
    Normal: { color: 0x22c55e, label: 'Normal' },
    Affected: { color: 0xf59e0b, label: 'Terdampak' },
    Change: { color: 0x3b82f6, label: 'Perubahan disetujui' },
    Clash: { color: 0xef4444, label: 'Risiko tinggi' }
  };
  const MATERIAL = {
    concrete: 0xc3c7c4, girder: 0xaeb6b8, deck: 0xd3d6d2, topping: 0xc9cdc9, barrier: 0xe2e4e0, lean: 0x9fa49f,
    pile: 0x8f9a9f, stone: 0x9a9c92, soil: 0xb19a78, asphalt: 0x4d5358, steel: 0x6f7d86, rubber: 0x34393c, pvc: 0x7f94a0
  };
  const HAZE = 0xdceaf4;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function bytes(b64) {
    const s = atob(b64), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  /* data = [posisi Int16 base64, indeks Uint16 base64], 1 satuan = 2 mm */
  B.decode = function (data) {
    const p = new Int16Array(bytes(data[0])), idx = new Uint16Array(bytes(data[1]));
    const out = new Float32Array(idx.length * 3);
    for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = p[idx[i] * 3 + k] * 0.002;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  };
  /* Balok bersudut bebas dari daftar titik penampang [z, y] yang ditarik sepanjang titik x */
  B.sweep = function (section, stations) {
    const pos = [], n = section.length;
    const at = (s, q) => [s.x + (s.skew || 0) * q[0], q[1] + s.dy, q[0]];
    for (let i = 0; i + 1 < stations.length; i++) {
      const a = stations[i], b = stations[i + 1];
      for (let j = 0; j < n; j++) {
        const p = section[j], q = section[(j + 1) % n];
        pos.push(...at(a, p), ...at(b, p), ...at(b, q), ...at(a, p), ...at(b, q), ...at(a, q));
      }
    }
    const tri = THREE.ShapeUtils.triangulateShape(section.map(q => new THREE.Vector2(q[0], q[1])), []);
    tri.forEach(t => {
      pos.push(...t.flatMap(k => at(stations[0], section[k])));
      pos.push(...[t[2], t[1], t[0]].flatMap(k => at(stations[stations.length - 1], section[k])));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    return g;
  };

  B.createViewer = function (opt) {
    const canvas = opt.canvas, wrap = opt.wrap || canvas.parentElement;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(HAZE);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 1200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x5d6f66, 0.66));
    const sun = new THREE.DirectionalLight(0xffffff, 0.48);
    sun.position.set(35, 80, 75);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.2);
    fill.position.set(-40, 30, -70);
    scene.add(fill);

    const S = { key: null, def: null, root: null, groups: {}, data: {}, sel: null, hover: null, wire: false, mode: 'cr', filter: null, home: null, raf: 0, dead: false };
    const cam = { t: new THREE.Vector3(), r: 90, th: 0.7, ph: 1.15 };
    const ghost = new THREE.MeshLambertMaterial({ color: 0xaab4ba, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });

    function place() {
      camera.position.set(cam.t.x + cam.r * Math.sin(cam.ph) * Math.sin(cam.th), cam.t.y + cam.r * Math.cos(cam.ph), cam.t.z + cam.r * Math.sin(cam.ph) * Math.cos(cam.th));
      camera.lookAt(cam.t);
    }
    function draw() { if (S.dead) return; place(); renderer.render(scene, camera); }
    let queued = false;
    function redraw() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); }

    function glide(to, r, th, ph) {
      cancelAnimationFrame(S.raf);
      const a = { t: cam.t.clone(), r: cam.r, th: cam.th, ph: cam.ph };
      const b = { r, th: th == null ? cam.th : th, ph: ph == null ? cam.ph : ph };
      const set = e => { cam.t.lerpVectors(a.t, to, e); cam.r = a.r + (b.r - a.r) * e; cam.th = a.th + (b.th - a.th) * e; cam.ph = a.ph + (b.ph - a.ph) * e; draw(); };
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { set(1); return; }
      const t0 = performance.now();
      const step = now => { const k = clamp((now - t0) / 450, 0, 1); set(1 - Math.pow(1 - k, 3)); if (k < 1) S.raf = requestAnimationFrame(step); };
      S.raf = requestAnimationFrame(step);
    }

    /* Dipanggil builder model: semua mesh satu bimObjectId masuk ke satu grup */
    const ctx = {
      add(id, geometry, material, o) {
        o = o || {};
        const g = S.groups[id] || (S.groups[id] = new THREE.Group());
        if (!g.parent) { g.userData.bimObjectId = id; S.root.add(g); }
        const m = new THREE.MeshLambertMaterial({ color: MATERIAL[material], side: THREE.DoubleSide, transparent: !!o.opacity, opacity: o.opacity || 1, depthWrite: !o.opacity });
        const mesh = o.count ? new THREE.InstancedMesh(geometry, m, o.count) : new THREE.Mesh(geometry, m);
        mesh.frustumCulled = !o.count;
        mesh.userData = { bimObjectId: id, base: MATERIAL[material], own: m };
        g.add(mesh);
        if (o.edges !== false && !o.count) {
          const line = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 28), new THREE.LineBasicMaterial({ color: 0x3c474d, transparent: true, opacity: 0.38 }));
          line.raycast = function () {};
          g.add(line);
        }
        return mesh;
      }
    };

    function clear() {
      if (!S.root) return;
      S.root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.userData.own || o.material; if (m && m !== ghost) m.dispose(); if (o.isInstancedMesh && o.dispose) o.dispose(); });
      scene.remove(S.root);
      S.root = null; S.groups = {}; S.sel = S.hover = null;
    }
    function ground(def) {
      const y = def.CONFIG.ground.y, size = def.CONFIG.ground.size;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(size, 64), new THREE.MeshBasicMaterial({ color: 0xc4d2c6, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = y - 0.02; disc.raycast = function () {};
      const grid = new THREE.GridHelper(size * 1.4, Math.round(size * 1.4 / 5), 0x9fb3a6, 0xb3c3b8);
      grid.position.y = y; grid.raycast = function () {};
      S.root.add(disc, grid);
    }

    function statusOf(id) { const d = S.data[id]; return (d && d.computedStatus) || 'Normal'; }
    function visibleByFilter(id) { return !S.filter || S.filter(id, S.data[id] || null); }
    function paint() {
      Object.keys(S.groups).forEach(id => {
        const st = statusOf(id), on = id === S.sel, hv = id === S.hover;
        const dim = (S.sel && !on && !hv) || (!S.sel && !visibleByFilter(id) && !hv);
        S.groups[id].children.forEach(o => {
          if (!o.isMesh) { o.visible = !dim && !S.wire; return; }
          const m = o.userData.own;
          m.color.setHex(S.mode === 'status' || st !== 'Normal' ? B.STATUS[st].color : o.userData.base);
          if (on && S.mode !== 'status' && st === 'Normal') m.color.setHex(0x4b93c4);
          if (on) m.emissive.copy(m.color).multiplyScalar(0.16); else m.emissive.setHex(hv ? 0x1c1c1c : 0x000000);
          m.wireframe = S.wire;
          o.material = dim ? ghost : m;
        });
      });
      redraw();
    }

    function bounds(id) {
      const b = new THREE.Box3(), v = new THREE.Vector3(), M = new THREE.Matrix4();
      S.groups[id].children.forEach(o => {
        if (!o.isMesh) return;
        if (o.isInstancedMesh) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const g = o.geometry.boundingBox;
          for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); [g.min, g.max].forEach(p => b.expandByPoint(v.copy(p).applyMatrix4(M))); }
        } else b.expandByObject(o);
      });
      return b;
    }
    function home(instant) {
      const h = S.home; if (!h) return;
      const fit = Math.max(1, 1.55 / Math.max(0.4, camera.aspect));
      if (instant) { cancelAnimationFrame(S.raf); cam.t.set(h.t[0], h.t[1], h.t[2]); cam.r = h.r * fit; cam.th = h.th; cam.ph = h.ph; draw(); }
      else glide(new THREE.Vector3(h.t[0], h.t[1], h.t[2]), h.r * fit, h.th, h.ph);
    }

    const api = {
      load(key) {
        const def = B.models[key]; if (!def) throw new Error('Model tidak dikenal: ' + key);
        clear();
        S.key = key; S.def = def; S.data = {}; S.root = new THREE.Group(); scene.add(S.root);
        def.build(ctx); ground(def);
        S.home = def.CONFIG.camera;
        size(); home(true); paint();
        return def;
      },
      setData(elements) { S.data = elements || {}; paint(); },
      select(id, o) {
        S.sel = id && S.groups[id] ? id : null; paint();
        if (S.sel && o && o.focus) { const b = bounds(S.sel), s = b.getSize(new THREE.Vector3()); glide(b.getCenter(new THREE.Vector3()), clamp(Math.max(s.x, s.y, s.z) * 2.1, 16, 150)); }
        if (opt.onSelect && !(o && o.silent)) opt.onSelect(S.sel);
      },
      setColorMode(m) { S.mode = m; paint(); },
      setFilter(fn) { S.filter = fn || null; paint(); },
      setWireframe(v) { S.wire = v; paint(); },
      toggleWireframe() { api.setWireframe(!S.wire); return S.wire; },
      /* Kamera awal dari database: posisi dan target {x, y, z} dalam meter */
      setHome(pos, target) {
        if (!pos || !target) return;
        const d = new THREE.Vector3(pos.x - target.x, pos.y - target.y, pos.z - target.z), r = d.length();
        if (!(r > 1)) return;
        S.home = { t: [target.x, target.y, target.z], r, th: Math.atan2(d.x, d.z), ph: Math.acos(d.y / r) };
        home(true);
      },
      reset() { api.select(null); home(false); },
      view(th, ph, r, t) { cancelAnimationFrame(S.raf); cam.th = th; cam.ph = ph; if (r) cam.r = r; if (t) cam.t.set(t[0], t[1], t[2]); draw(); },
      resize: size, draw, bounds,
      ids() { return Object.keys(S.groups); },
      screen(id) { const p = bounds(id).getCenter(new THREE.Vector3()).project(camera); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; },
      get key() { return S.key; }, get model() { return S.def; }, get selected() { return S.sel; }, get info() { return renderer.info; },
      dispose() { S.dead = true; cancelAnimationFrame(S.raf); if (ro) ro.disconnect(); clear(); ghost.dispose(); renderer.dispose(); }
    };

    function size() {
      const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(size) : null;
    if (ro) ro.observe(wrap); else window.addEventListener('resize', size);

    /* Kontrol: seret = putar, klik kanan atau Shift + seret = geser, roda atau cubit = zoom */
    const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), ptr = new Map();
    let down = null, pinch = 0;
    canvas.style.touchAction = 'none';
    function hit(e) {
      const r = canvas.getBoundingClientRect();
      pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(pt, camera);
      const h = ray.intersectObjects(Object.values(S.groups), true).find(x => x.object.isMesh && (S.sel || visibleByFilter(x.object.userData.bimObjectId)));
      return h ? h.object.userData.bimObjectId : null;
    }
    function pan(dx, dy) {
      const k = 2 * cam.r * Math.tan(camera.fov * Math.PI / 360) / (wrap.clientHeight || 1);
      const e = camera.matrix.elements;
      cam.t.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), -dx * k).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), dy * k);
    }
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      cancelAnimationFrame(S.raf); ptr.set(e.pointerId, e);
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* pointer sintetis */ }
      down = { x: e.clientX, y: e.clientY, m: 0, pan: e.button === 2 || e.shiftKey };
    });
    canvas.addEventListener('pointermove', e => {
      if (!down) {
        if (e.pointerType === 'mouse') { const id = hit(e); canvas.style.cursor = id ? 'pointer' : 'grab'; if (id !== S.hover) { S.hover = id; paint(); } }
        return;
      }
      const old = ptr.get(e.pointerId); ptr.set(e.pointerId, e);
      if (ptr.size === 2) {
        const q = [...ptr.values()], d = Math.hypot(q[0].clientX - q[1].clientX, q[0].clientY - q[1].clientY);
        if (pinch) cam.r = clamp(cam.r * pinch / d, 8, 320);
        pinch = d; down.m = 99;
        if (old) pan((e.clientX - old.clientX) / 2, (e.clientY - old.clientY) / 2);
        redraw(); return;
      }
      const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.m += Math.abs(dx) + Math.abs(dy);
      if (down.pan) pan(dx, dy); else { cam.th -= dx * 0.007; cam.ph = clamp(cam.ph - dy * 0.006, 0.05, 2.4); }
      redraw();
    });
    function up(e) {
      ptr.delete(e.pointerId); pinch = 0;
      if (down && down.m < 5 && e.type === 'pointerup' && !down.pan) { const id = hit(e); api.select(id === S.sel ? null : id); }
      if (!ptr.size) down = null;
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { if (S.hover) { S.hover = null; paint(); } });
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.r = clamp(cam.r * Math.exp(e.deltaY * 0.001), 8, 320); redraw(); }, { passive: false });

    size();
    return api;
  };
})();
