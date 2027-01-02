// Komunikácia s Cloudflare Workerom. Chyba nesie kód zo servera (napr. 'too_big').
const API = (() => {
  async function request(path, options) {
    const response = await fetch(CONFIG.API_URL + path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const error = new Error((data && data.error) || 'server');
      error.detail = data && data.detail;
      throw error;
    }
    return data;
  }

  // Heslo sa kóduje, aby v hlavičke fungovala aj diakritika.
  function admin(key, path, method = 'GET', body, base = 'games') {
    const headers = { 'X-Admin-Key': encodeURIComponent(key) };
    if (body) headers['Content-Type'] = 'application/json';
    return request(`/api/admin/${base}${path}`, { method, headers, body: body && JSON.stringify(body) });
  }

  return {
    sendFeedback: (category, message) => request('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, message })
    }),
    adminFeedback: async (key) => (await admin(key, '', 'GET', undefined, 'feedback')).feedback,
    adminResolveFeedback: (key, id) => admin(key, `/${encodeURIComponent(id)}/done`, 'POST', undefined, 'feedback'),
    adminDeleteFeedback: (key, id) => admin(key, `/${encodeURIComponent(id)}`, 'DELETE', undefined, 'feedback'),
    listGames: async () => (await request('/api/games')).games,
    getGame: (id) => request(`/api/games/${encodeURIComponent(id)}`),
    uploadGame: (game) => request('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(game)
    }),
    reportGame: (id) => request(`/api/games/${encodeURIComponent(id)}/report`, { method: 'POST' }),
    rateGame: (id, stars) => request(`/api/games/${encodeURIComponent(id)}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars })
    }),
    likeGame: (id) => request(`/api/games/${encodeURIComponent(id)}/like`, { method: 'POST' }),
    playGame: (id) => request(`/api/games/${encodeURIComponent(id)}/play`, { method: 'POST' }),
    adminGetGame: (key, id) => admin(key, `/${encodeURIComponent(id)}`),
    adminSetFeatured: (key, id, featured) => admin(key, `/${encodeURIComponent(id)}/featured`, 'POST', { featured }),
    adminEdit: (key, id, data) => admin(key, `/${encodeURIComponent(id)}/edit`, 'POST', data),
    adminList: async (key) => (await admin(key, '')).games,
    adminSetStatus: (key, id, status) => admin(key, `/${encodeURIComponent(id)}/status`, 'POST', { status }),
    adminDelete: (key, id) => admin(key, `/${encodeURIComponent(id)}`, 'DELETE')
  };
})();
