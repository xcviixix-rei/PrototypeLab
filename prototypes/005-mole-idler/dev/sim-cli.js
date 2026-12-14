// Balance sim runner for the command line. macOS ships JavaScriptCore, so Node is not needed.
//
// Run from the dev/ folder (paths below are relative to it):
//   cd prototypes/005-mole-idler/dev
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc sim-cli.js
//
// Options go after "--":
//   .../jsc sim-cli.js -- active 3          one profile (active | casual | idle) on 3 seeds, full tables + scorecard
//   .../jsc sim-cli.js -- all 3             all three profiles on 3 seeds (the default); tables show seed 1 only
//   .../jsc sim-cli.js -- active 1 quick    skip the active/idle probes (about 3x faster, no ratio column)
// With Node the same file works:  node sim-cli.js active 3
var __args = (typeof arguments !== 'undefined' && arguments) ? Array.prototype.slice.call(arguments) : [];
if (typeof process !== 'undefined' && process.argv) __args = process.argv.slice(2);
if (typeof load === 'function') {
  load('../js/data.js');
  load('../js/rules.js');
  load('../js/sim.js');
} else {
  var __vm = require('vm'), __fs = require('fs'), __p = require('path');
  ['data.js', 'rules.js', 'sim.js'].forEach(function (f) { __vm.runInThisContext(__fs.readFileSync(__p.join(__dirname, '..', 'js', f), 'utf8'), { filename: f }); });
}
(function () {
  var which = __args[0] || 'all';
  var seeds = parseInt(__args[1] || '3', 10);
  var quick = __args[2] === 'quick';
  var profiles = which === 'all' ? ['active', 'casual', 'idle'] : [which];
  var t0 = Date.now();
  var sc = runScorecard({ seeds: seeds, profiles: profiles, run: { probes: !quick } });
  for (var p = 0; p < profiles.length; p++) {
    var reps = sc.reports[profiles[p]];
    for (var i = 0; i < reps.length && i < (which === 'all' ? 1 : seeds); i++) { printReport(reps[i]); print(''); }
  }
  printScorecard(sc);
  print('total ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s for ' + seeds * profiles.length + ' full runs');
})();
