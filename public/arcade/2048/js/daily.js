// Tabcade addition (not part of the original 2048): ?daily turns on the daily board.
// Everyone gets the same tile sequence for the local calendar day, a separate save slot,
// and a Share button at the end. Loaded before the game scripts.
(function () {
  if (!/[?&]daily\b/.test(location.search)) return;

  var d = new Date();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var day = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  window.tabcadeDaily = day;

  // mulberry32, seeded from the date string.
  var state;
  var reseed = function () {
    var h = 2166136261;
    for (var i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
    state = h >>> 0;
  };
  reseed();
  Math.random = function () {
    state = (state + 0x6D2B79F5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.tabcadeDailyReseed = reseed;

  document.addEventListener('DOMContentLoaded', function () {
    document.title = 'Daily 2048 · ' + day;
    document.querySelector('.title').textContent = 'Daily';
    document.querySelector('.game-intro').innerHTML = 'Same tiles for everyone today, <strong>' + day + '</strong>.';

    var share = document.createElement('a');
    share.className = 'share-button';
    share.textContent = 'Share';
    document.querySelector('.game-message .lower').appendChild(share);

    share.addEventListener('click', function () {
      var score = document.querySelector('.score-container').firstChild.textContent;
      var best = 0;
      document.querySelectorAll('.tile-inner').forEach(function (t) { best = Math.max(best, +t.textContent); });
      var text = 'Tabcade Daily 2048 · ' + day + '\n' + score + ' points · best tile ' + best + '\n' + location.origin + '/play/2048-daily';
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else navigator.clipboard.writeText(text).then(function () { share.textContent = 'Copied!'; });
    });
  });
})();
