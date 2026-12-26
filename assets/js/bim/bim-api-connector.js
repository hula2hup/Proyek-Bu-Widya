/* Pengambil data BIM Viewer dari backend/api_bim_elements.php, dengan cache per proyek. */
(function () {
  'use strict';
  const B = window.WYLCORE_BIM = window.WYLCORE_BIM || {};
  const URL_API = 'backend/api_bim_elements.php';
  const cache = new Map();

  async function get(params) {
    const res = await fetch(URL_API + '?' + new URLSearchParams(params), { credentials: 'same-origin' });
    let body = null;
    try { body = await res.json(); } catch (_) { /* server membalas selain JSON */ }
    if (!res.ok || !body || body.status !== 'success') {
      const err = new Error((body && body.message) || 'Data proyek belum bisa dimuat.');
      err.code = res.status;
      throw err;
    }
    return body;
  }

  B.api = {
    async models() { return (await get({ action: 'models' })).data || []; },
    project(projectId, fresh) {
      if (fresh) cache.delete(projectId);
      if (!cache.has(projectId)) {
        const job = get({ project_id: projectId }).then(body => {
          if (Array.isArray(body.elements)) body.elements = {};
          return body;
        });
        cache.set(projectId, job);
        job.catch(() => cache.delete(projectId));
      }
      return cache.get(projectId);
    }
  };
})();
