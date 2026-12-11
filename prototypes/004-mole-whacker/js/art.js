'use strict';
/* =====================================================================
   ART — all moles & hammers are inline SVG (no image assets needed)
   ===================================================================== */

const MOLE_ART = {
  common:  { body: '#8a5a34', belly: '#c89a6b', snout: '#dcb38c', paw: '#f0b8a0' },
  speedy:  { body: '#4f79c9', belly: '#a9c4f0', snout: '#cfe0ff', paw: '#f0b8a0',
    back: '<g stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".55"><line x1="0" y1="58" x2="10" y2="58"/><line x1="2" y1="70" x2="12" y2="70"/><line x1="0" y1="82" x2="9" y2="82"/></g>',
    front: '<path d="M13 40 Q50 22 87 40 L87 47 Q50 30 13 47Z" fill="#ff3d5a"/><path d="M85 41 l14 -7 l-4 10z M85 45 l13 4 l-8 6z" fill="#ff3d5a"/>' },
  golden:  { body: '#f2b632', belly: '#ffe08a', snout: '#fff0b8', paw: '#ffe9a8', whisker: '#8a6a00',
    front: '<g fill="#fffbe0"><path d="M14 22 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z"/><path d="M84 30 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z"/></g><ellipse cx="34" cy="34" rx="12" ry="7" fill="#fff" opacity=".45" transform="rotate(-25 34 34)"/>' },
  hardhat: { body: '#8a5a34', belly: '#c89a6b', snout: '#dcb38c', paw: '#f0b8a0',
    front: '<g class="helmet"><path d="M13 42 Q13 6 50 6 Q87 6 87 42Z" fill="#ffc107"/><rect x="5" y="37" width="90" height="9" rx="4.5" fill="#ffb300"/><rect x="45" y="7" width="10" height="31" rx="4" fill="#ffd54f"/><path d="M22 30 Q26 16 38 12" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/></g>' },
  mama:    { body: '#9a6040', belly: '#e0b090', snout: '#e8c4a0', paw: '#f0b8a0',
    front: '<g transform="translate(68,26) rotate(18)"><path d="M0 0 L-15 -9 L-15 9Z M0 0 L15 -9 L15 9Z" fill="#ff4f9a"/><circle r="4.5" fill="#ff86bd"/></g><g stroke="#1a1010" stroke-width="1.6" stroke-linecap="round"><line x1="31" y1="44" x2="28" y2="40"/><line x1="34" y1="43" x2="33" y2="39"/><line x1="69" y1="44" x2="72" y2="40"/><line x1="66" y1="43" x2="67" y2="39"/></g>' },
  baby:    { body: '#c9926a', belly: '#f3d2b0', snout: '#f5dcc0', paw: '#f6c6b0',
    front: '<path d="M44 28 Q48 14 52 26 Q56 16 58 28" stroke="#8a5a34" stroke-width="3" fill="none" stroke-linecap="round"/>' },
  jumper:  { body: '#2fae9b', belly: '#a7eadf', snout: '#c9f3ec', paw: '#f0b8a0', whisker: '#0d4a40',
    front: '<g><path d="M22 34 Q50 4 78 34Z" fill="#ff5252"/><path d="M50 14 Q37 19 22 34 L36 34Z" fill="#ffd600"/><path d="M50 14 Q63 19 78 34 L64 34Z" fill="#448aff"/><rect x="48.5" y="3" width="3" height="11" fill="#333"/><ellipse class="prop" cx="50" cy="3.5" rx="14" ry="2.6" fill="#555"/></g>' },
  ghost:   { body: '#d8d2ff', belly: '#f1efff', snout: '#ffffff', paw: '#e6e2ff', eye: '#4a3b8f', whisker: '#8f86c9' },
  iron:    { body: '#8f99a8', belly: '#b9c2ce', snout: '#c9d0da', paw: '#a7b0bd', whisker: '#3a414c',
    front: '<path d="M11 46 Q11 5 50 5 Q89 5 89 46 L89 52 L11 52Z" fill="#6c7686"/><rect x="17" y="41" width="66" height="13" rx="6.5" fill="#1b1f27"/><rect class="visor" x="25" y="45.5" width="50" height="4" rx="2" fill="#ff3b3b"/><g fill="#cfd6e0"><circle cx="22" cy="30" r="2.6"/><circle cx="78" cy="30" r="2.6"/><circle cx="34" cy="16" r="2.6"/><circle cx="66" cy="16" r="2.6"/><circle cx="50" cy="11" r="2.6"/></g>' },
  snack:   { body: '#d98a5f', belly: '#f6caa4', snout: '#f8dcc0', paw: '#f6c6b0',
    front: '<g><circle cx="50" cy="97" r="14" fill="#e6a35c"/><circle cx="50" cy="97" r="12" fill="#ff7ab6"/><circle cx="50" cy="97" r="4.5" fill="#f6caa4"/>' +
      '<g stroke-width="2.4" stroke-linecap="round"><line x1="42" y1="90" x2="45" y2="92" stroke="#fff59d"/><line x1="56" y1="89" x2="58" y2="92" stroke="#7cf3ff"/><line x1="58" y1="102" x2="55" y2="104" stroke="#fff"/><line x1="41" y1="103" x2="44" y2="101" stroke="#7cf3ff"/></g></g>' +
      '<path d="M40 76 Q50 82 60 76" stroke="#7a3d1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>' },
  thief:   { body: '#5d5a6e', belly: '#9f9bb3', snout: '#bdb9cf', paw: '#c9c4dc', whisker: '#1a1824',
    back: '<path d="M70 72 Q96 66 92 98 Q88 110 74 104Z" fill="#c7a26b"/><path d="M76 74 L84 66" stroke="#8a6a3a" stroke-width="3" stroke-linecap="round"/><text x="78" y="96" font-size="14" font-weight="900" fill="#6b4f22">$</text>',
    front: '<path d="M17 44 Q50 36 83 44 L82 56 Q50 51 18 56Z" fill="#15131c"/><circle cx="37" cy="50" r="3.4" fill="#fff"/><circle cx="63" cy="50" r="3.4" fill="#fff"/>' +
      '<path d="M83 46 l9 -5 M83 52 l10 2" stroke="#15131c" stroke-width="3" stroke-linecap="round"/>' },
  king:    { body: '#7d4fb0', belly: '#c6a6ec', snout: '#dcc6f5', paw: '#e7d5ff', whisker: '#2a1840',
    back: '<path d="M6 112 Q2 62 30 52 L70 52 Q98 62 94 112Z" fill="#c62828"/><path d="M10 112 Q8 70 30 58" stroke="#fff" stroke-width="4" fill="none" opacity=".4"/>',
    front: '<path d="M22 32 L20 8 L34 20 L50 1 L66 20 L80 8 L78 32Z" fill="#ffd23f" stroke="#c99700" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="16" r="4" fill="#ff3d7f"/><circle cx="34" cy="25" r="3" fill="#29e7ff"/><circle cx="66" cy="25" r="3" fill="#29e7ff"/><path d="M34 73 Q42 66 50 70 Q58 66 66 73 Q58 78 50 74 Q42 78 34 73Z" fill="#3b2357"/>' },
};

function moleSVG(type, extraClass = '') {
  if (type === 'bomb') return bombSVG(extraClass);
  const P = MOLE_ART[type] || MOLE_ART.common;
  const eye = P.eye || '#1a1010';
  const wh = P.whisker || '#3a2516';
  return `<svg viewBox="0 0 100 112" class="mole-svg ${extraClass}" xmlns="http://www.w3.org/2000/svg">
    ${P.back || ''}
    <ellipse cx="50" cy="74" rx="38" ry="46" fill="${P.body}"/>
    <ellipse cx="50" cy="85" rx="25" ry="30" fill="${P.belly}"/>
    <ellipse cx="35" cy="31" rx="13" ry="8" fill="#fff" opacity=".13" transform="rotate(-20 35 31)"/>
    <g class="eyes-open">
      <ellipse cx="37" cy="50" rx="5.5" ry="6.5" fill="${eye}"/><circle cx="38.8" cy="47.6" r="2" fill="#fff"/>
      <ellipse cx="63" cy="50" rx="5.5" ry="6.5" fill="${eye}"/><circle cx="64.8" cy="47.6" r="2" fill="#fff"/>
    </g>
    <g class="eyes-hurt" stroke="${eye}" stroke-width="3.2" stroke-linecap="round">
      <path d="M32 45 L42 55 M42 45 L32 55"/><path d="M58 45 L68 55 M68 45 L58 55"/>
    </g>
    <circle cx="27" cy="62" r="5" fill="#ff8fb1" opacity=".45"/><circle cx="73" cy="62" r="5" fill="#ff8fb1" opacity=".45"/>
    <ellipse cx="50" cy="65" rx="14" ry="10" fill="${P.snout}"/>
    <ellipse cx="50" cy="59" rx="6.5" ry="4.8" fill="#ff6f9c"/>
    <ellipse cx="48" cy="57.8" rx="2" ry="1.2" fill="#fff" opacity=".6"/>
    <rect x="45.5" y="70" width="9" height="7" rx="1.5" fill="#fff"/><line x1="50" y1="70" x2="50" y2="77" stroke="#bbb" stroke-width="1"/>
    <g stroke="${wh}" stroke-width="1.4" stroke-linecap="round" opacity=".7">
      <line x1="38" y1="64" x2="17" y2="60"/><line x1="38" y1="67" x2="17" y2="68"/>
      <line x1="62" y1="64" x2="83" y2="60"/><line x1="62" y1="67" x2="83" y2="68"/>
    </g>
    <ellipse cx="24" cy="100" rx="10" ry="7" fill="${P.paw}"/><ellipse cx="76" cy="100" rx="10" ry="7" fill="${P.paw}"/>
    ${P.front || ''}
  </svg>`;
}

function bombSVG(extraClass = '') {
  return `<svg viewBox="0 0 100 112" class="mole-svg ${extraClass}" xmlns="http://www.w3.org/2000/svg">
    <path d="M60 36 Q66 18 80 14" stroke="#a1887f" stroke-width="4" fill="none" stroke-linecap="round"/>
    <g class="spark"><circle cx="81" cy="13" r="7" fill="#ffeb3b"/><circle cx="81" cy="13" r="3.5" fill="#fff"/></g>
    <rect x="49" y="28" width="18" height="12" rx="3" fill="#555" transform="rotate(18 58 34)"/>
    <circle cx="50" cy="74" r="38" fill="#2b2b36"/>
    <ellipse cx="36" cy="56" rx="11" ry="6" fill="#fff" opacity=".16" transform="rotate(-35 36 56)"/>
    <g fill="none" stroke="#111" stroke-width="3"><circle cx="38" cy="64" r="8"/><circle cx="62" cy="64" r="8"/><line x1="46" y1="64" x2="54" y2="64"/></g>
    <circle cx="38" cy="64" r="3.5" fill="#ff5252"/><circle cx="62" cy="64" r="3.5" fill="#ff5252"/>
    <path d="M28 52 L46 57 M72 52 L54 57" stroke="#111" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="50" cy="76" rx="7" ry="5" fill="#ff6f9c"/>
    <path d="M34 82 Q42 78 50 81 Q58 78 66 82 Q58 86 50 84 Q42 86 34 82Z" fill="#111"/>
    <path d="M40 92 Q50 99 60 92" stroke="#ff5252" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function hammerSVG(id = 'classic', size = 92) {
  const h = HAMMERS[id] || HAMMERS.classic;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <rect x="44" y="34" width="12" height="62" rx="5" fill="#8d5a2b" stroke="#5d3a1a" stroke-width="2"/>
    <rect x="44" y="78" width="12" height="16" rx="4" fill="#3b2a20"/>
    <rect x="12" y="8" width="76" height="34" rx="11" fill="${h.head}" stroke="rgba(0,0,0,.4)" stroke-width="3"/>
    <rect x="12" y="20" width="76" height="8" fill="${h.band}" opacity=".9"/>
    <rect x="18" y="12" width="30" height="5" rx="2.5" fill="#fff" opacity=".4"/>
  </svg>`;
}

function miniMole(type, cls = '') {
  return `<span class="mini-mole ${cls}">${moleSVG(type)}</span>`;
}
