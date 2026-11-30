/* Museum progress (Moments you own, capsules, threads…) belongs to the signed-in player's account.
   Runs before the museum's own script: puts the account's saved museum into this phone's museum save
   (or starts a fresh one if this phone's save belongs to someone else). museum-app.js copies every
   museum save back into the account (team-sync.js then sends it to the server). */
(function () {
  try {
    var T = JSON.parse(localStorage.getItem('dugout12u-v3') || 'null');
    if (!T || !T.who || /^(coach|parent)$/.test(T.who)) return;
    var p = (T.players || []).filter(function (x) { return x.id === T.who; })[0]; if (!p) return;
    var own = localStorage.getItem('bp-moments-owner');
    if (p.mus) localStorage.setItem('bp-moments-v2', JSON.stringify(p.mus));
    else if (own && own !== String(p.id)) localStorage.removeItem('bp-moments-v2');
    localStorage.setItem('bp-moments-owner', String(p.id));
  } catch (e) {}
})();
