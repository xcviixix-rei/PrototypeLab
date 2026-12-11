'use strict';
/* =====================================================================
   SCENE — the arcade room around the game (inline SVG, no image files).
   Two layers:
     .scene-base  static art with glow filters (painted once)
     .scene-fx    cheap animated bits with no filters (string lights,
                  claw, skee-ball, neon flicker, INSERT COIN)
   The room is 1280x720 like the stage. The HUD side panels are frosted
   glass, so the room glows through; the menus tint it instead of hiding it.
   ===================================================================== */
const SCENE = (() => {
  const W = 1280, FLOOR = 596;
  const COL = { pink: '#ff3d7f', cyan: '#29e7ff', yellow: '#ffd23f', green: '#5cf28a', purple: '#b388ff', orange: '#ff9f43' };

  // neon tube text: a blurred colored stroke plus a thin hot-white core.
  // Small signs use solid glowing letters instead, so they stay readable.
  const neon = (x, y, txt, col, size, extra = '') => size < 24
    ? `<g ${extra}><text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="ntxt" fill="${col}" filter="url(#glowSm)">${txt}</text>` +
      `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="ntxt" fill="#fff" fill-opacity=".55">${txt}</text></g>`
    : `<g ${extra}><text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="ntxt" fill="none" stroke="${col}" stroke-width="${(size / 8).toFixed(1)}" filter="url(#glowBig)">${txt}</text>` +
      `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="ntxt" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="${(size / 28).toFixed(1)}">${txt}</text></g>`;
  const stacked = (x, y0, step, letters, col, size) => letters.split('').map((ch, i) => neon(x, y0 + i * step, ch, col, size)).join('');

  // ---- background arcade cabinets ----
  const SCREENS = {
    invaders: (x, y, w, h) => {
      const px = 4, alien = ['0010000100', '0001001000', '0011111100', '0110110110', '1111111111', '1011111101', '1010000101', '0001101100'];
      let r = '';
      for (const [k, col] of [[0, COL.green], [1, COL.cyan]]) {
        const ox = x + 10 + k * 44, oy = y + 14;
        alien.forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') r += `<rect x="${ox + i * px}" y="${oy + j * px}" width="${px}" height="${px}" fill="${col}"/>`; }));
      }
      return r + `<rect x="${x + w / 2 - 6}" y="${y + h - 18}" width="12" height="6" fill="${COL.yellow}"/><rect x="${x + w / 2 - 1}" y="${y + h - 24}" width="2" height="6" fill="${COL.yellow}"/>`;
    },
    racer: (x, y, w, h) => `<path d="M${x + w / 2 - 6} ${y + 8} L${x + 6} ${y + h} H${x + w - 6} L${x + w / 2 + 6} ${y + 8}Z" fill="#2c2c3c"/>` +
      `<path d="M${x + w / 2} ${y + 12} V${y + h}" stroke="${COL.yellow}" stroke-width="3" stroke-dasharray="8 8"/>` +
      `<rect x="${x + w / 2 + 6}" y="${y + h - 26}" width="16" height="22" rx="4" fill="${COL.pink}"/><rect x="${x + 18}" y="${y + 28}" width="10" height="14" rx="3" fill="${COL.cyan}"/>`,
    maze: (x, y, w, h) => {
      let r = `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" fill="none" stroke="#3d5afe" stroke-width="3" rx="4"/>` +
        `<path d="M${x + 24} ${y + 6} V${y + 30} M${x + w - 24} ${y + h - 6} V${y + h - 30} M${x + 6} ${y + h / 2} H${x + 30}" stroke="#3d5afe" stroke-width="3"/>`;
      for (let i = 0; i < 6; i++) r += `<circle cx="${x + 16 + i * ((w - 32) / 5)}" cy="${y + h / 2 + 10}" r="2" fill="#ffe0b2"/>`;
      return r + `<path d="M${x + w / 2 + 10} ${y + h / 2 - 12} a9 9 0 1 0 0.1 0 l-9 9z" fill="${COL.yellow}"/>`;
    },
  };
  function cabinet(x, w, h, col, title, screen) {
    const top = FLOOR - h, sx = x + 12, sy = top + 44, sw = w - 24, sh = Math.round(h * 0.33);
    const cp = sy + sh + 10;
    return `<g>
      <path d="M${x} ${FLOOR} V${top + 36} L${x + 8} ${top} H${x + w - 8} L${x + w} ${top + 36} V${FLOOR} Z" fill="url(#cabBody)" stroke="#0b0616" stroke-width="3"/>
      <path d="M${x + 3} ${top + 40} V${FLOOR - 4}" stroke="${col}" stroke-width="3" opacity=".8" filter="url(#glowSm)"/>
      <path d="M${x + w - 3} ${top + 40} V${FLOOR - 4}" stroke="${col}" stroke-width="3" opacity=".8" filter="url(#glowSm)"/>
      <rect x="${x + 8}" y="${top + 5}" width="${w - 16}" height="28" rx="5" fill="${col}" filter="url(#glowSm)"/>
      <text x="${x + w / 2}" y="${top + 25}" font-size="12" text-anchor="middle" class="ntxt" fill="#1a0a24">${title}</text>
      <rect x="${sx - 3}" y="${sy - 3}" width="${sw + 6}" height="${sh + 6}" rx="7" fill="#120a22"/>
      <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="5" fill="#05030a"/>
      ${SCREENS[screen](sx, sy, sw, sh)}
      <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="5" fill="url(#scan)" opacity=".5"/>
      <path d="M${x + 4} ${cp} H${x + w - 4} L${x + w + 6} ${cp + 26} H${x - 6} Z" fill="#3b2668" stroke="#0b0616" stroke-width="2"/>
      <line x1="${x + 26}" y1="${cp + 14}" x2="${x + 26}" y2="${cp + 2}" stroke="#222" stroke-width="3"/><circle cx="${x + 26}" cy="${cp + 1}" r="5" fill="#ff4d5e"/>
      <circle cx="${x + w - 44}" cy="${cp + 13}" r="4" fill="${COL.cyan}"/><circle cx="${x + w - 32}" cy="${cp + 13}" r="4" fill="${COL.yellow}"/><circle cx="${x + w - 20}" cy="${cp + 13}" r="4" fill="${COL.green}"/>
      <rect x="${x + w / 2 - 18}" y="${FLOOR - 66}" width="36" height="40" rx="4" fill="#1a1030" stroke="#0b0616" stroke-width="2"/>
      <rect x="${x + w / 2 - 12}" y="${FLOOR - 58}" width="8" height="12" rx="2" fill="${COL.orange}" opacity=".85"/><rect x="${x + w / 2 + 4}" y="${FLOOR - 58}" width="8" height="12" rx="2" fill="${COL.orange}" opacity=".85"/>
    </g>`;
  }

  function scoreboard() {
    const rows = [['1.', 'KAT', '98,450'], ['2.', 'MOL', '77,120'], ['3.', 'ZAP', '51,900'], ['4.', 'ACE', '32,010']];
    return `<g>
      <rect x="22" y="78" width="214" height="160" rx="12" fill="#07040d" stroke="#3b2c61" stroke-width="4"/>
      ${neon(129, 106, 'HIGH SCORES', COL.yellow, 17)}
      ${rows.map((r, i) => `<text x="40" y="${134 + i * 20}" class="led" fill="${i ? COL.cyan : COL.yellow}">${r[0]} ${r[1]}</text><text x="218" y="${134 + i * 20}" class="led" text-anchor="end" fill="${i ? COL.cyan : COL.yellow}">${r[2]}</text>`).join('')}
      <text x="40" y="${134 + 4 * 20}" class="led" fill="${COL.green}">★ YOU</text><text id="scene-best" x="218" y="${134 + 4 * 20}" class="led" text-anchor="end" fill="${COL.green}">0</text>
    </g>`;
  }

  function prizeShelf() {
    const rows = [['🧸', '🦄', '🎮', '🤖', '🦖'], ['🐙', '🦆', '🎸', '🍩', '🐱'], ['🎈', '🪀', '🐸', '🛸', '👾']];
    const tags = ['1K', '500', '250', '100', '50'];
    let r = neon(1160, 118, 'PRIZES', COL.yellow, 34);
    rows.forEach((row, j) => {
      const y = 188 + j * 78;
      row.forEach((e, i) => {
        const x = 1072 + i * 43;
        r += `<text x="${x}" y="${y}" font-size="32" text-anchor="middle">${e}</text>`;
        r += `<rect x="${x - 12}" y="${y + 9}" width="24" height="11" rx="2" fill="#fff6d5"/><text x="${x}" y="${y + 18}" font-size="8" font-weight="900" text-anchor="middle" fill="#7a4b00">${tags[j + (i % 3)] || '50'}</text>`;
      });
      r += `<rect x="1046" y="${y + 4}" width="228" height="7" rx="2" fill="#7a4a24"/><rect x="1046" y="${y + 4}" width="228" height="2" fill="#b07a45"/>`;
    });
    return r;
  }

  function skeeBall() {
    const ringY = 452;
    return `<g>
      <path d="M1084 ${FLOOR} L1112 ${ringY + 34} H1210 L1238 ${FLOOR} Z" fill="#2b1a4d" stroke="#0b0616" stroke-width="3"/>
      <path d="M1084 ${FLOOR} L1112 ${ringY + 34}" stroke="${COL.pink}" stroke-width="4" filter="url(#glowSm)"/><path d="M1238 ${FLOOR} L1210 ${ringY + 34}" stroke="${COL.pink}" stroke-width="4" filter="url(#glowSm)"/>
      <path d="M1120 ${FLOOR - 8} L1132 ${ringY + 40} H1190 L1202 ${FLOOR - 8} Z" fill="#3b2668"/>
      <rect x="1104" y="${ringY - 30}" width="114" height="66" rx="10" fill="#1c1233" stroke="#4a3775" stroke-width="3"/>
      <ellipse cx="1161" cy="${ringY + 6}" rx="44" ry="22" fill="none" stroke="${COL.cyan}" stroke-width="4" filter="url(#glowSm)"/>
      <ellipse cx="1161" cy="${ringY + 6}" rx="26" ry="13" fill="none" stroke="${COL.yellow}" stroke-width="4" filter="url(#glowSm)"/>
      <ellipse cx="1161" cy="${ringY + 6}" rx="9" ry="5" fill="#000" stroke="${COL.pink}" stroke-width="3"/>
      <text x="1161" y="${ringY - 14}" font-size="10" text-anchor="middle" class="ntxt" fill="${COL.yellow}">100</text>
    </g>`;
  }

  function clawMachine() {
    const x = 248, w = 76, top = 340;
    let plush = '';
    [['#ff7ab6', 258], ['#29e7ff', 274], ['#ffd23f', 292], ['#5cf28a', 308]].forEach(([c, px], i) => {
      const py = 496 - (i % 2) * 7;
      plush += `<circle cx="${px}" cy="${py}" r="9" fill="${c}"/><circle cx="${px - 3}" cy="${py - 2}" r="1.6" fill="#1a1010"/><circle cx="${px + 3}" cy="${py - 2}" r="1.6" fill="#1a1010"/>`;
    });
    return `<g>
      <rect x="${x}" y="${top}" width="${w}" height="24" rx="6" fill="${COL.pink}" filter="url(#glowSm)"/>
      <text x="${x + w / 2}" y="${top + 17}" font-size="12" text-anchor="middle" class="ntxt" fill="#2a0614">CLAW</text>
      <rect x="${x}" y="${top + 24}" width="${w}" height="146" fill="#29e7ff0d" stroke="#6a52a8" stroke-width="4"/>
      <line x1="${x + 4}" y1="${top + 34}" x2="${x + w - 4}" y2="${top + 34}" stroke="#8f86c9" stroke-width="3"/>
      ${plush}
      <path d="M${x + 6} ${top + 42} L${x + 18} ${top + 160}" stroke="#fff" stroke-opacity=".12" stroke-width="6"/>
      <rect x="${x}" y="${top + 170}" width="${w}" height="${FLOOR - top - 170}" fill="url(#cabBody)" stroke="#0b0616" stroke-width="3"/>
      <rect x="${x + 10}" y="${top + 188}" width="30" height="26" rx="3" fill="#05030a" stroke="#4a3775" stroke-width="2"/>
      <rect x="${x + 50}" y="${top + 192}" width="8" height="14" rx="2" fill="${COL.orange}"/>
    </g>`;
  }

  function gumball() {
    const cx = 997, cy = 474;
    const cols = [COL.pink, COL.cyan, COL.yellow, COL.green, COL.orange, COL.purple, '#ff4d5e'];
    let balls = '';
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, rr = 7 + (i * 7) % 20;
      balls += `<circle cx="${(cx + Math.cos(a) * rr * 0.95).toFixed(1)}" cy="${(cy + 6 + Math.sin(a) * rr * 0.75).toFixed(1)}" r="5" fill="${cols[i % cols.length]}"/>`;
    }
    return `<g>
      <rect x="${cx - 6}" y="${cy + 64}" width="12" height="${FLOOR - cy - 70}" fill="#3b2668"/><ellipse cx="${cx}" cy="${FLOOR - 4}" rx="26" ry="6" fill="#3b2668"/>
      <path d="M${cx - 24} ${cy + 30} H${cx + 24} L${cx + 30} ${cy + 66} H${cx - 30} Z" fill="#e0245f" stroke="#5a0b22" stroke-width="2"/>
      <rect x="${cx - 8}" y="${cy + 44}" width="16" height="12" rx="3" fill="#ffd23f"/>
      <circle cx="${cx}" cy="${cy}" r="34" fill="#ffffff14" stroke="#b8e6ff" stroke-width="3"/>${balls}
      <ellipse cx="${cx - 12}" cy="${cy - 14}" rx="10" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 ${cx - 12} ${cy - 14})"/>
      <rect x="${cx - 14}" y="${cy - 42}" width="28" height="10" rx="4" fill="#e0245f"/>
    </g>`;
  }

  function carpetPattern() {
    return `<pattern id="carpet" width="140" height="70" patternUnits="userSpaceOnUse">
      <rect width="140" height="70" fill="#140b2c"/>
      <path d="M8 22 q8 -10 16 0 t16 0" stroke="${COL.pink}" stroke-width="3" fill="none" opacity=".55"/>
      <polygon points="74,8 86,28 62,28" fill="none" stroke="${COL.cyan}" stroke-width="3" opacity=".5"/>
      <circle cx="114" cy="22" r="7" fill="none" stroke="${COL.yellow}" stroke-width="3" opacity=".5"/>
      <path d="M36 54 l6 -6 l6 6 l6 -6 l6 6" stroke="${COL.green}" stroke-width="3" fill="none" opacity=".45"/>
      <circle cx="102" cy="56" r="3" fill="${COL.orange}" opacity=".7"/><circle cx="16" cy="52" r="2.5" fill="${COL.purple}" opacity=".8"/>
      <path d="M124 46 l5 9 h-10z" fill="${COL.pink}" opacity=".55"/>
    </pattern>`;
  }

  function base() {
    return `<svg class="scene-base" viewBox="0 0 1280 720" width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26154a"/><stop offset="1" stop-color="#170d2e"/></linearGradient>
        <linearGradient id="cabBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2d1b52"/><stop offset=".5" stop-color="#3a2468"/><stop offset="1" stop-color="#22143f"/></linearGradient>
        <linearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
        <radialGradient id="spot" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffe9ff" stop-opacity=".16"/><stop offset="1" stop-color="#ffe9ff" stop-opacity="0"/></radialGradient>
        <radialGradient id="vignette" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
        <pattern id="stripes" width="48" height="10" patternUnits="userSpaceOnUse"><rect width="24" height="10" fill="#ffffff" fill-opacity=".022"/></pattern>
        <pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000"/></pattern>
        ${carpetPattern()}
        <filter id="glowBig" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <filter id="glowSm" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <!-- wall, wallpaper, wainscot -->
      <rect width="1280" height="${FLOOR}" fill="url(#wall)"/>
      <rect width="1280" height="470" fill="url(#stripes)"/>
      <rect y="470" width="1280" height="${FLOOR - 470}" fill="#140b28"/>
      ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 80 + 6}" y="480" width="68" height="${FLOOR - 492}" rx="4" fill="none" stroke="#24164a" stroke-width="3"/>`).join('')}
      <rect y="466" width="1280" height="7" fill="#3b2c61"/><rect y="466" width="1280" height="2" fill="#5b4490"/>
      <!-- ceiling lights pooling on the wall -->
      <ellipse cx="200" cy="0" rx="260" ry="330" fill="url(#spot)"/><ellipse cx="640" cy="0" rx="300" ry="380" fill="url(#spot)"/><ellipse cx="1080" cy="0" rx="260" ry="330" fill="url(#spot)"/>
      <!-- neon signs -->
      ${neon(640, 54, '★ ARCADE ★', COL.pink, 30)}
      ${neon(129, 286, 'OPEN 24/7', COL.green, 18)}
      ${stacked(285, 190, 46, 'WIN', COL.pink, 38)}
      ${stacked(997, 182, 44, 'PLAY', COL.cyan, 36)}
      ${scoreboard()}
      ${prizeShelf()}
      <!-- props on the floor -->
      ${cabinet(14, 104, 262, COL.cyan, 'GALAXY', 'invaders')}
      ${cabinet(126, 104, 250, COL.orange, 'TURBO', 'racer')}
      ${clawMachine()}
      ${gumball()}
      ${skeeBall()}
      <!-- baseboard neon + carpet -->
      <rect y="${FLOOR - 3}" width="1280" height="4" fill="${COL.cyan}" filter="url(#glowSm)" opacity=".7"/>
      <rect y="${FLOOR}" width="1280" height="${720 - FLOOR}" fill="url(#carpet)"/>
      <rect y="${FLOOR}" width="1280" height="${720 - FLOOR}" fill="url(#floorFade)"/>
      <rect width="1280" height="720" fill="url(#vignette)"/>
    </svg>`;
  }

  // ---- animated layer: no filters, so repainting it stays cheap ----
  function fx() {
    const cols = [COL.pink, COL.yellow, COL.cyan, COL.green, COL.orange];
    let defs = '', bulbs = '', k = 0;
    cols.forEach((c, i) => { defs += `<radialGradient id="bg${i}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".35" stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; });
    // two sagging strings of lights along the ceiling
    for (const [x0, x1] of [[0, 640], [640, W]]) {
      const y0 = 10, sag = 46, cx = (x0 + x1) / 2;
      bulbs += `<path d="M${x0} ${y0} Q${cx} ${y0 + sag * 2} ${x1} ${y0}" stroke="#0b0616" stroke-width="2" fill="none"/>`;
      for (let t = 0.04; t < 1; t += 0.06) {
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
        const ci = k % cols.length;
        bulbs += `<g class="tw" style="animation-delay:${((k * 0.37) % 2.4).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${(y + 7).toFixed(1)}" r="12" fill="url(#bg${ci})"/></g><rect x="${(x - 2.5).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="5" height="5" fill="#222"/><circle cx="${x.toFixed(1)}" cy="${(y + 7).toFixed(1)}" r="3.6" fill="${cols[ci]}"/>`;
        k++;
      }
    }
    // claw swinging over the plushies, a skee-ball rolling, INSERT COIN, a flickering letter
    const claw = `<g class="claw"><line x1="286" y1="374" x2="286" y2="412" stroke="#cfd6e0" stroke-width="2"/><rect x="279" y="410" width="14" height="7" rx="2" fill="#cfd6e0"/>
      <path d="M281 417 q-8 10 -2 18 M291 417 q8 10 2 18" stroke="#cfd6e0" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    const skee = `<circle class="skee" cx="1161" cy="590" r="7" fill="#ffd23f" stroke="#7a4b00" stroke-width="2"/>`;
    const coin = [66, 178].map(x => `<text class="coin" x="${x}" y="${FLOOR - 262 + 44 + 82}" font-size="8" text-anchor="middle" fill="#fff">INSERT COIN</text>`).join('');
    const flicker = `<rect class="flick" x="982" y="${182 + 44 - 30}" width="30" height="36" fill="#1f1140"/>`;
    return `<svg class="scene-fx" viewBox="0 0 1280 720" width="1280" height="720" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${bulbs}${claw}${skee}${coin}${flicker}</svg>`;
  }

  function build() {
    const el = document.getElementById('scene');
    if (!el || el.dataset.built) return;
    el.innerHTML = base() + fx();
    el.dataset.built = '1';
  }
  function setBest(score) { const t = document.getElementById('scene-best'); if (t) t.textContent = Math.round(score || 0).toLocaleString('en-US'); }
  function setAnimated(on) { const el = document.getElementById('scene'); if (el) el.classList.toggle('still', !on); }

  // Chasing marquee bulbs around any rounded box (the board cabinet, the title marquee)
  function bulbRing(host, spacing = 22, inset = 7) {
    if (!host) return;
    host.querySelectorAll(':scope > .bulb-ring').forEach(n => n.remove());
    const w = host.offsetWidth, h = host.offsetHeight;
    if (!w || !h) return;
    const ring = document.createElement('div');
    ring.className = 'bulb-ring';
    const pts = [], r = 18;
    const line = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / spacing));
      for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
    };
    line(inset + r, inset, w - inset - r, inset);
    line(w - inset, inset + r, w - inset, h - inset - r);
    line(w - inset - r, h - inset, inset + r, h - inset);
    line(inset, h - inset - r, inset, inset + r);
    ring.innerHTML = pts.map(([x, y], i) => `<i class="b${i % 3}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"></i>`).join('');
    host.prepend(ring);
  }

  return { build, setBest, setAnimated, bulbRing };
})();
