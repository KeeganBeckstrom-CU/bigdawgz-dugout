/* Test copy only (no team database): take out the made-up sample data the old app starts with,
   so the coach only sees what he put in himself. Runs once per device.
   Removes: sample homework, sample coach shouts, sample pitch logs and the sample history-lesson dates.
   Keeps: anything added on or after Nov 29, 2026 (when the coach started testing), the schedule copied
   from GameChanger, and the sample players themselves (the test team). */
(function () {
  try {
    if (window.NET || typeof S === 'undefined' || !S || !S.players || S.zClean1) return;
    var CUT = '2026-11-29', fresh = !!window._zFresh, mine = function (d) { return !fresh && d && d >= CUT; };
    S.players.forEach(function (p) {
      p.hw = (p.hw || []).filter(function (h) { return mine(h.at); });
      p.shouts = (p.shouts || []).filter(function (x) { return mine(x.at); });
      p.pitch = (p.pitch || []).filter(function (x) { return mine(x.d); });
    });
    if (S.hist && S.hist.sample) delete S.hist;
    S.zClean1 = 1; save(); render();
  } catch (e) {}
})();
