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
    scifi: { name: 'Sci-fi', say: 'Bridge of a starship', top: '#101d38', ink: '#06101f', spark: ['#7fe7f2', '#ffffff', '#ff9d3c'], lamp: ['#ff776d', '#ffb04a', '#56e0ad', '#5ab8ff', '#b0a3ff', '#e3eefc'], cloth: [['#33233b', '#21182b'], ['#33302f', '#212024'], ['#143840', '#0e262f'], ['#173760', '#0f2442'], ['#292c5e', '#1b1d41'], ['#25375a', '#18253f']] },
    boardwalk: { name: 'Boardwalk', say: 'Neon and salt air, 1987', top: '#15101f', ink: '#120a14', inks: { Red: '#ffffff' }, spark: ['#ffd05a', '#35e0c8', '#ff5a4f'], lamp: ['#d32f2a', '#ffc94a', '#35e0a8', '#3fc8f0', '#c58bff', '#fff0d2'], cloth: [['#271218', '#170b12'], ['#261d10', '#16110c'], ['#0f231e', '#0a1613'], ['#0f202a', '#0a131b'], ['#1f1530', '#130d1e'], ['#25212a', '#15121a']] },
    witchy: { name: 'Witchy', say: 'Apothecary by candlelight', top: '#1c2817', ink: '#141a0e', inks: { Red: '#ffffff' }, spark: ['#ffcf6b', '#d9cf9a', '#a583c4'], lamp: ['#a8324a', '#e6b04a', '#7fb86a', '#7fb0c0', '#b790d4', '#eae0bc'], cloth: [['#3c1d25', '#281318'], ['#3b2f17', '#271f0f'], ['#233a20', '#172715'], ['#1f333a', '#142227'], ['#33243f', '#22182b'], ['#35352a', '#23231b']] },
    deepsea: { name: 'Deep sea', say: 'Something is glowing', top: '#06202d', ink: '#02141c', spark: ['#5ff0e0', '#c08bff', '#ffffff'], lamp: ['#ff8080', '#ffd27a', '#4ff0b0', '#4fd0ff', '#c79bff', '#dffcff'], cloth: [['#2c2030', '#171a26'], ['#26302c', '#121f24'], ['#0b3a38', '#062428'], ['#0a364c', '#062231'], ['#232a52', '#131c36'], ['#17394a', '#0c2532']] },
    steampunk: { name: 'Steampunk', say: 'Copper, steam and gauges', top: '#3a2418', ink: '#1a0f08', inks: { Red: '#ffffff' }, spark: ['#e0a06a', '#ffc766', '#c98a4b'], lamp: ['#b53a24', '#ffb84a', '#7cc0a2', '#8fb4c8', '#c49ac0', '#f2e4c6'], cloth: [['#4d2519', '#331810'], ['#4a341a', '#302110'], ['#243f38', '#172a25'], ['#2a3a44', '#1b262d'], ['#3d2a3c', '#281b27'], ['#41382f', '#2a241e']] },
    pixel: { name: 'Pixel arcade', say: 'Insert coin', top: '#2a2170', ink: '#120e30', spark: ['#ffe14d', '#ff6b6b', '#5fe08a'], lamp: ['#ff6b6b', '#ffd93b', '#5fe08a', '#5fc4ff', '#c792ff', '#ffffff'], cloth: [['#5a2450', '#5a2450'], ['#54401f', '#54401f'], ['#1d4f45', '#1d4f45'], ['#214a86', '#214a86'], ['#45308c', '#45308c'], ['#3d3a78', '#3d3a78']] },
    autumn: { name: 'Cozy autumn', say: 'Rain on the window', top: '#333c4f', ink: '#25160f', inks: { Red: '#ffffff' }, spark: ['#e89a3c', '#d9662c', '#e8b84a'], lamp: ['#bf4524', '#f5b254', '#9cbf78', '#8fb8d8', '#c9a0c4', '#f7ead2'], cloth: [['#54302c', '#432521'], ['#503c28', '#402f1f'], ['#37472f', '#2b3825'], ['#33465c', '#283749'], ['#46374d', '#372b3d'], ['#464850', '#36383f']] }
  };
  const fill = (t) => { t.LAMP = {}; t.CLOTH = {}; t.LITINK = {}; C.forEach((c, i) => { t.LAMP[c] = t.lamp[i]; t.CLOTH[c] = t.cloth[i]; t.LITINK[c] = (t.inks || {})[c] || t.ink; }); return t; };
  Object.values(T).forEach(fill);

  // ---- Looks people make themselves. They pick a few colours; the rest is worked out here, and nudged until every word can be read.
  const FONTS = { Alegreya: 1, Saira: 1, 'Pirata One': 1.2, 'Chakra Petch': 1, Cinzel: .85, Milonga: 1, Quicksand: 1, 'Special Elite': .95, VT323: 1.3, 'Exo 2': 1, Michroma: .7, Righteous: .95, Macondo: 1.05, Comfortaa: .9, Rye: .85, 'Jersey 15': 1.25, 'Press Start 2P': .58, 'Delius Swash Caps': .95 };
  const SHAPES = { soft: 'Soft', square: 'Square', round: 'Round', arch: 'Arch', cut: 'Cut corners', petal: 'Petal', bubble: 'Bubble', pixel: 'Pixel' };
  const MOTIFS = ['', 'star', 'bolt', 'moon', 'bat', 'drop', 'claw', 'web', 'eye', 'rose', 'petal', 'cap', 'leaf', 'wing', 'sprig', 'candle', 'moons', 'maple', 'acorn', 'mug', 'jelly', 'fish', 'shell', 'planet', 'orbit', 'atom', 'circuit', 'gear', 'wheel', 'pixheart', 'pixpotion', 'pixgem'];
  const SCENES = ['', 'boardwalk', 'witchy', 'deepsea', 'steampunk', 'pixel', 'autumn', 'gothic', 'cyberpunk', 'vampiric', 'fae', 'horror', 'wasteland', 'scifi'];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (v) => '#' + v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
  const lum = (h) => { const v = rgb(h).map((x) => x / 255).map((x) => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const nudge = (c, to, min, ...against) => { for (let k = 0; k <= 1; k += .04) { const x = mix(c, to, k); if (against.every((a) => ratio(x, a) >= min)) return x; } return to; };
  const inkOn = (c) => { const dark = mix(c, '#000000', .88); return ratio(dark, c) >= 4.6 ? dark : ratio('#ffffff', c) >= ratio('#000000', c) ? '#ffffff' : '#000000'; };
  const BLANK = { name: '', bg: '#1b1626', pick: '#e9c46a', lamp: ['#c9374f', '#e9b44c', '#6fbf8b', '#6fa8dc', '#a884e0', '#ece6f5'], font: 'Alegreya', shape: 'soft', motif: 'star', scene: '', pic: '', veil: 1 };
  // Anything may arrive here from a file or another screen, so every value is checked
  const tidy = (d) => {
    d = d && typeof d === 'object' ? d : {}; const col = (v, or) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or), one = (v, list, or) => (list.includes(v) ? v : or);
    return { ...(/^[a-f0-9]{12}$/.test(d.id) ? { id: d.id } : {}), name: String(d.name || '').slice(0, 30), bg: col(d.bg, BLANK.bg), pick: col(d.pick, BLANK.pick), lamp: BLANK.lamp.map((c, i) => col((Array.isArray(d.lamp) ? d.lamp : [])[i], c)), font: one(d.font, Object.keys(FONTS), BLANK.font), shape: one(d.shape, Object.keys(SHAPES), BLANK.shape), motif: one(d.motif, MOTIFS, ''), scene: one(d.scene, SCENES, ''), pic: /^[a-f0-9]{16}$/.test(d.pic) ? d.pic : '', veil: [0, 1, 2].includes(d.veil) ? d.veil : 1 };
  };
  const make = (d) => {
    d = tidy(d); const light = ratio('#000000', d.bg) > ratio('#ffffff', d.bg), W = '#ffffff', K = '#000000', far = light ? W : K, near = light ? K : W;
    const ink = mix(d.bg, near, light ? .86 : .92), away = (c, min = 5) => nudge(c, far, min, ink);
    const bg = away(d.bg), panel = away(light ? mix(bg, W, .55) : mix(bg, W, .07)), raise = away(light ? mix(bg, W, .25) : mix(bg, W, .17)), well = away(light ? mix(bg, W, .82) : mix(bg, K, .5));
    const dim = nudge(mix(ink, bg, .3), near, 4.6, bg, panel), line = mix(panel, ink, .25), edge = nudge(mix(panel, ink, .45), near, 3.1, panel);
    const cloth = d.lamp.map((c) => [away(mix(panel, c, light ? .3 : .24)), away(mix(light ? panel : bg, c, light ? .3 : .13))]), ON = d.lamp[1], RED = d.lamp[0];
    const inks = Object.fromEntries(C.map((c, i) => [c, inkOn(d.lamp[i])]));
    const good = nudge(light ? '#1c6140' : '#7fd0ab', near, 4.6, panel), bad = nudge(light ? '#9a1030' : '#ff9a9a', near, 4.6, panel, bg), link = nudge(d.pick, near, 4.6, panel);
    const v = { bg, panel, raise, well, ink, dim, line, edge, good, bad, link, icon: nudge(d.pick, near, 3.1, ...cloth.flat()), on: ON, onink: inkOn(ON), red: RED, redink: inkOn(RED), dark: K, pick: d.pick, pickink: inkOn(d.pick), focus: nudge(d.pick, near, 4.6, bg), keyedge: mix(d.bg, d.pick, .5), keylight: '#ffffff22', head: panel, headline: d.pick, frame: d.pick, m1: d.lamp[2], toast: ink, toastink: bg, serif: `"${d.font}",Georgia,serif`, hw: ['Alegreya', 'Cinzel'].includes(d.font) ? 700 : ['Saira', 'Quicksand', 'Comfortaa', 'Chakra Petch', 'Exo 2'].includes(d.font) ? 600 : 400, fs: FONTS[d.font], motif: d.motif ? `url(art/m-${d.motif}.svg)` : 'none', scene: d.pic && d.id ? `url(looks/${d.id}-${d.pic}.jpg)` : d.scene ? `url(art/${d.scene}.svg)` : 'none' };
    return fill({ mine: true, d, name: d.name || 'My look', say: 'Made by you', top: panel, light, ink: K, inks, spark: [d.pick, d.lamp[1], d.lamp[4]], lamp: d.lamp, cloth, v });
  };
  if (typeof module !== 'undefined') { module.exports = { T, FONTS, SHAPES, MOTIFS, SCENES, BLANK, tidy, make, ratio }; return; }
  // Chat names keep their own colour, moved just far enough to be read on the panel
  const legible = (c) => { const v = api.now.v; return v ? nudge(c, v.ink, 4.5, v.panel) : c; };
  const html = document.documentElement, vars = ['motif', 'scene'];
  // Puts a look someone made on an element: its colours become style values, its shape an attribute
  const dress = (e, t) => { e.setAttribute('data-theme', 'mine'); e.setAttribute('data-shape', t.d.shape); e.setAttribute('data-pic', t.d.pic && t.d.id ? 'own' : ''); e.setAttribute('data-motif', t.d.motif ? '1' : ''); e.setAttribute('data-veil', t.d.veil); for (const k in t.v) { e.style.setProperty('--' + k, t.v[k]); if (!vars.includes(k)) vars.push(k); } };
  const api = root.Looks = { T, FONTS, SHAPES, MOTIFS, SCENES, BLANK, tidy, make, dress, legible, id: 'academic', now: T.academic,
    wear(t, id) {
      for (const k of vars) html.style.removeProperty('--' + k);
      for (const k of ['shape', 'pic', 'motif', 'veil']) html.removeAttribute('data-' + k);
      api.id = id; api.now = t; if (t.mine) dress(html, t); else html.setAttribute('data-theme', id);
      const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t.top;
    },
    // id is one of the looks above, or the id of a look in the list of made ones
    set(id, made) { const d = (made || []).find((x) => x.id === id); if (d) return api.wear(make(d), id); if (!Object.prototype.hasOwnProperty.call(T, id)) id = 'academic'; api.wear(T[id], id); }
  };
  // The look you wore last is kept on this device, so the deck opens in it straight away
  let was = '', mine = null; try { was = localStorage.getItem('deck.theme') || ''; mine = JSON.parse(localStorage.getItem('deck.mine') || 'null'); } catch (e) { /* private mode */ }
  api.set(was, mine ? [mine] : []);
})(this);
