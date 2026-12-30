// Komunikácia s Cloudflare Workerom. Chyba nesie kód zo servera (napr. 'too_big').
const API = (() => {
  async function request(path, options) {
    const response = await fetch(CONFIG.API_URL + path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error((data && data.error) || 'server');
    return data;
  }

  return {
    listGames: async () => (await request('/api/games')).games,
    getGame: (id) => request(`/api/games/${encodeURIComponent(id)}`),
    uploadGame: (game) => request('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(game)
    })
  };
})();
