// The looks a screen can wear. Colours for text and panels are in themes.css; button colours are here.
// Saved buttons always keep the names Red, Amber, Green, Blue, Violet and White, so any button works in any look.
(function (root) {
  const C = ['Red', 'Amber', 'Green', 'Blue', 'Violet', 'White'];
  // lamp: lit colour. cloth: two shades for an unlit button. ink: text on a lit button, where it is not the usual one.
  const T = {
    academic: { name: 'Academic', say: 'Walnut and brass', top: '#2e1f15', ink: '#17100c', lamp: ['#d8593f', '#dfae55', '#86ad80', '#86a6be', '#b193b2', '#e8dabb'], cloth: [['#43211f', '#331a18'], ['#44341c', '#342817'], ['#26372e', '#1d2b24'], ['#26323e', '#1d2731'], ['#3a2934', '#2d2029'], ['#3d3026', '#2f251d']] },
    gothic: { name: 'Gothic', say: 'Stone and stained glass', top: '#1b1b24', ink: '#120f18', inks: { Red: '#ffffff' }, spark: ['#b79cf0', '#e0566b', '#6b9df0'], lamp: ['#b5233f', '#e6b450', '#55bd92', '#7aa8f5', '#b995f5', '#dfe3ee'], cloth: [['#40202b', '#26141b'], ['#40341d', '#272013'], ['#1b3b32', '#112620'], ['#20304f', '#141e33'], ['#33264b', '#201831'], ['#363843', '#24252e']] },
    cyberpunk: { name: 'Cyberpunk', say: 'Neon after midnight', top: '#0d0d18', ink: '#08080f', spark: ['#fcee21', '#00e5ff', '#ff4d94'], lamp: ['#ff5c8f', '#fcee21', '#2bf5a0', '#26d9ff', '#cb8bff', '#e8f0ff'], cloth: [['#26101f', '#160a14'], ['#232110', '#15140a'], ['#0c241c', '#081611'], ['#0b2230', '#07141d'], ['#1f1433', '#130c20'], ['#1b1d2e', '#11121d']] },
    vampiric: { name: 'Vampiric', say: 'Velvet, moon and bats', top: '#1d080e', ink: '#1a0509', inks: { Red: '#ffffff', Violet: '#ffffff' }, spark: ['#1a0509', '#c4142c', '#1a0509'], lamp: ['#c4142c', '#dcb56c', '#74b394', '#8fa9da', '#8a45b5', '#f3e4dc'], cloth: [['#4a0f1c', '#2c0911'], ['#42240f', '#291609'], ['#2c2a1e', '#1b1a12'], ['#2d2033', '#1c1420'], ['#3d1236', '#260b22'], ['#3d2226', '#261518']] },
    fae: { name: 'Fae', say: 'Pink petals and glitter', top: '#ffc4dc', light: true, ink: '#4a0b31', inks: { Red: '#ffffff', Violet: '#ffffff', Green: '#38062a', Blue: '#38062a' }, spark: ['#ffffff', '#ffd35c', '#ff5fab'], lamp: ['#cf0a63', '#ffc63d', '#4fbf8b', '#63bdf0', '#8a3fc9', '#ffffff'], cloth: [['#ffc2da', '#ffc2da'], ['#ffe9b8', '#ffe9b8'], ['#cdf0da', '#cdf0da'], ['#cfeaff', '#cfeaff'], ['#ead4ff', '#ead4ff'], ['#fff4f9', '#fff4f9']] },
    horror: { name: 'Horror', say: 'Something in the woods', top: '#151712', ink: '#10120d', inks: { Red: '#ffffff' }, spark: ['#b3261a', '#7d1710', '#b3261a'], lamp: ['#b3261a', '#d3a63c', '#9cc058', '#85adaf', '#b39ab6', '#ddd9c4'], cloth: [['#33201c', '#1f1512'], ['#2f2a1a', '#1d1a11'], ['#242b1c', '#171b12'], ['#202928', '#141a19'], ['#2a242b', '#1a171b'], ['#2b2c25', '#1b1c17']] },
    wasteland: { name: 'Wasteland', say: 'Bunker terminal', top: '#0a1a0e', ink: '#04140a', lamp: ['#ff7a5c', '#ffc247', '#5dff86', '#6fe3d0', '#c9e265', '#d7ffe0'], cloth: [['#0d2413', '#081a0d'], ['#0d2413', '#081a0d'], ['#0d2413', '#081a0d'], ['#0d2413', '#081a0d'], ['#0d2413', '#081a0d'], ['#0d2413', '#081a0d']] },
    scifi: { name: 'Sci-fi', say: 'Bridge of a starship', top: '#101d38', ink: '#06101f', spark: ['#7fe7f2', '#ffffff', '#ff9d3c'], lamp: ['#ff776d', '#ffb04a', '#56e0ad', '#5ab8ff', '#b0a3ff', '#e3eefc'], cloth: [['#33233b', '#21182b'], ['#33302f', '#212024'], ['#143840', '#0e262f'], ['#173760', '#0f2442'], ['#292c5e', '#1b1d41'], ['#25375a', '#18253f']] }
  };
  for (const t of Object.values(T)) {
    t.LAMP = {}; t.CLOTH = {}; t.LITINK = {};
    C.forEach((c, i) => { t.LAMP[c] = t.lamp[i]; t.CLOTH[c] = t.cloth[i]; t.LITINK[c] = (t.inks || {})[c] || t.ink; });
  }
  if (typeof module !== 'undefined') { module.exports = { T }; return; }
  const api = root.Looks = { T, id: 'academic', now: T.academic, set(id) {
    if (!Object.prototype.hasOwnProperty.call(T, id)) id = 'academic';
    api.id = id; api.now = T[id]; document.documentElement.setAttribute('data-theme', id);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = T[id].top;
  } };
  let was = ''; try { was = localStorage.getItem('deck.theme') || ''; } catch (e) { /* private mode */ }
  api.set(was);
})(this);
