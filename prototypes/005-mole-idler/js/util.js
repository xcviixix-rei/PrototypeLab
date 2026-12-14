/* util.js - small shared helpers for Molehill Millionaire. Plain script, global `U`.
 *
 *   U.fmt(n)        money with a "$": "$1,234" up to $9,999, then "$12.3K", "$4.56M", "$7.89B", "$1.23T",
 *                   then Qa, Qi, Sx, Sp, Oc, No, Dc and finally "$1.23e45".
 *   U.num(n)        the same without the "$".
 *   U.fmtRate(n)    "$453/s" (one decimal under 10: "$3.5/s"), larger values use the compact form.
 *   U.fmtTime(sec)  "9:41" or "1:02:03".
 *   U.clamp(v,a,b)  U.lerp(a,b,t)  U.invLerp(a,b,v)  U.smoothstep(a,b,v)  U.mix(a,b,t) (alias of lerp)
 *   U.ease.*        linear, inQuad, outQuad, inOutQuad, inCubic, outCubic, inOutCubic, inBack, outBack,
 *                   outElastic, outBounce, pulse (0 -> 1 -> 0)
 *   U.rng(seed)     seeded generator, returns a function giving 0..1
 *   U.hash(n)       cheap deterministic 0..1 from a number
 */
(function (global) {
  'use strict';
  var U = {};

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.mix = U.lerp;
  U.invLerp = function (a, b, v) { return a === b ? 0 : (v - a) / (b - a); };
  U.smoothstep = function (a, b, v) {
    var t = U.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  var c1 = 1.70158, c3 = c1 + 1, c4 = (2 * Math.PI) / 3;
  U.ease = {
    linear: function (t) { return t; },
    inQuad: function (t) { return t * t; },
    outQuad: function (t) { return 1 - (1 - t) * (1 - t); },
    inOutQuad: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    inCubic: function (t) { return t * t * t; },
    outCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOutCubic: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    inBack: function (t) { return c3 * t * t * t - c1 * t * t; },
    outBack: function (t) { return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outElastic: function (t) {
      return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    outBounce: function (t) {
      var n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
    pulse: function (t) { return Math.sin(Math.PI * U.clamp(t, 0, 1)); }
  };

  U.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hash = function (n) {
    var s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  var SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function commas(n) {
    var s = String(n), out = '', i;
    for (i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += ',';
      out += s.charAt(i);
    }
    return out;
  }
  function compact(n) {
    if (!isFinite(n)) return n > 0 ? '∞' : '0';
    if (n < 10000) return commas(Math.floor(n));
    var e = 1, v = n / 1000;
    while (v >= 1000 && e < SUF.length - 1) { v /= 1000; e++; }
    if (v >= 1000) return n.toExponential(2).replace('e+', 'e');
    var s = v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0);
    if (parseFloat(s) >= 1000 && e < SUF.length - 1) { e++; v /= 1000; s = v.toFixed(2); }
    return s + SUF[e];
  }
  U.num = function (n) { return n < 0 ? '-' + compact(-n) : compact(n); };
  U.fmt = function (n) { return n < 0 ? '-$' + compact(-n) : '$' + compact(n); };
  U.fmtRate = function (n) {
    if (n > 0 && n < 10) return '$' + (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') + '/s';
    return '$' + compact(Math.max(0, n)) + '/s';
  };
  U.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (s < 10 ? '0' : '') + s;
  };

  global.U = U;
})(typeof window !== 'undefined' ? window : this);
