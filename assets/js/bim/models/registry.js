/* Hubungan project_id, model_key, dan file model. Muat setelah semua file model. */
(function () {
  'use strict';
  const B = window.WYLCORE_BIM;
  B.registry = {
    list() { return Object.keys(B.models).map(key => ({ project_id: B.models[key].projectId, model_key: key, model_name: B.models[key].name })); },
    has(key) { return !!B.models[key]; },
    elements(projectId) {
      const key = Object.keys(B.models).find(k => B.models[k].projectId === projectId);
      return key ? B.models[key].elements : [];
    }
  };
})();
