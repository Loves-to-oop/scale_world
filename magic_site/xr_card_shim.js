// Added to the copy of the site hosted beside mechanics.html (not to the original). Only when the page is inside mechanics.html's card: the page's
// animation frames are run by the card (which redraws the card from them), because the browser pauses animation frames for a page it is not showing.
(function () {
  var P; try { P = window.parent; if (P === window || !P.__XRCARD) return; } catch (e) { return; }
  var q = [], id = 0;
  window.requestAnimationFrame = function (cb) { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = function (h) { q = q.filter(function (e) { return e[0] !== h; }); };
  window.__xrPump = function (t) { var list = q; q = []; for (var i = 0; i < list.length; i++) { try { list[i][1](t); } catch (e) { console.error(e); } } return list.length; };
})();
