// LY-04 finding-panel, copied from the design library. Edit freely.
(function () {
  function bind() {
    var flip = document.getElementById('flip'), c = document.getElementById('as-chart'), t = document.getElementById('as-table');
    if (flip && !flip._on) {
      flip._on = true;
      flip.addEventListener('click', function () { var toTable = t.hidden; t.hidden = !toTable; c.hidden = toTable; flip.textContent = toTable ? 'Show chart' : 'Show table'; if (!toTable && window.itemRedraw) window.itemRedraw(); });
    }
    document.querySelectorAll('button[data-csv]').forEach(function (b) {
      if (b._csv) return; b._csv = true;
      b.onclick = function () {
        var rows = Array.from(b.closest('.lib-panel').querySelector('table').rows, function (r) { return Array.from(r.cells, function (x) { return '"' + x.textContent.trim().replace(/"/g, '""') + '"'; }).join(','); });
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'panel.csv'; a.click();
      };
    });
  }
  bind(); window.addEventListener('item:draw', bind);
})();
