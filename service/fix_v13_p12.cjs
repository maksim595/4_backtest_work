// fix_v13_p12.cjs — пункт 12: фикс высоты графика и шкалы объёма на Android (по образцу 030)
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
let step = 0;
function ok(m){ step++; console.log('✓ ['+step+'] '+m); }
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
function replaceOnce(o, n, label){
    const i = c.indexOf(o);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(o, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+n+c.slice(i+o.length); ok(label);
}

// 12.1 полифилл RO + DPR после CDN-скрипта
replaceOnce(
'    <script src="https://unpkg.com/lightweight-charts@4.1.0/dist/lightweight-charts.standalone.production.js"></script>',
`    <script src="https://unpkg.com/lightweight-charts@4.1.0/dist/lightweight-charts.standalone.production.js"></script>
    <!-- === v1.3 (п.12.1): полифилл ResizeObserver + devicePixelRatio для file:// на Android (из multi_bot_030) === -->
    <script>
    (function(){
        if (typeof window.ResizeObserver === 'undefined') {
            window.ResizeObserver = function(callback) {
                this._callback = callback; this._elements = []; this._interval = null;
                var self = this;
                function _notify(target) {
                    try { self._callback([{ target: target, contentRect: { width: target.clientWidth, height: target.clientHeight, top:0, left:0, bottom: target.clientHeight, right: target.clientWidth } }], self); } catch(err) {}
                }
                this.observe = function(el) {
                    if (!el || self._elements.indexOf(el) !== -1) return;
                    self._elements.push(el);
                    setTimeout(function(){ _notify(el); }, 0);
                    if (self._interval) return;
                    self._interval = setInterval(function(){
                        self._elements.forEach(function(e){
                            if (e._lastW === e.clientWidth && e._lastH === e.clientHeight) return;
                            e._lastW = e.clientWidth; e._lastH = e.clientHeight; _notify(e);
                        });
                    }, 100);
                };
                this.unobserve = function(el) { var i = self._elements.indexOf(el); if (i !== -1) self._elements.splice(i, 1); if (self._elements.length === 0 && self._interval) { clearInterval(self._interval); self._interval = null; } };
                this.disconnect = function() { self._elements = []; if (self._interval) { clearInterval(self._interval); self._interval = null; } };
            };
        }
        if (typeof window.devicePixelRatio === 'undefined' || !window.devicePixelRatio) {
            try { Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true }); } catch(e) {}
        }
    })();
    </script>`,
    '12.1: полифилл RO + DPR');

// 12.2 RO только по ширине
replaceOnce(
`        var resizeObserver = new ResizeObserver(function(entries){
            var entry = entries[0];
            if(entry && entry.contentRect){
                var w = entry.contentRect.width;
                var totalH = parseInt($('chartHeightRange')?.value) || 600;
                var showAO = $('showAO')?.checked !== false;
                var mainH = showAO ? Math.max(150, Math.round(totalH * 0.7)) : totalH;
                var indicatorH = showAO ? Math.max(60, totalH - mainH) : 0;
                S.chart.applyOptions({ width: w, height: mainH });
                if(S.indicatorChart){
                    S.indicatorChart.applyOptions({ width: w, height: indicatorH });
                }
            }
        });
        resizeObserver.observe(container);`,
`        var resizeObserver = new ResizeObserver(function(entries){
            var entry = entries[0];
            if(entry && entry.contentRect){
                var w = entry.contentRect.width;
                // === v1.3 (п.12.2): RO меняет ТОЛЬКО ширину; высота — через updateChartLayout/ползунок (без гонки) ===
                S.chart.applyOptions({ width: w });
                if(S.indicatorChart){ S.indicatorChart.applyOptions({ width: w }); }
            }
        });
        resizeObserver.observe(container);`,
    '12.2: RO только по ширине');

// 12.3 min-width контейнера на мобильном (inline)
replaceOnce(
"        container.style.minWidth = '600px';",
"        container.style.minWidth = (window.innerWidth <= 768) ? '0' : '600px';   // === v1.3 (п.12.3): на мобильном без min-width:600px ===",
    '12.3: inline min-width адаптивный');

// 12.3 CSS mobile override
replaceOnce(
'            #chartHeightRange{width:140px!important;height:36px!important}',
'            #chartHeightRange{width:140px!important;height:36px!important}\n            #chartContainer{min-width:0!important}',
    '12.3: CSS #chartContainer min-width:0 на мобильном');

// 12.4 единый источник высоты (основной блок)
replaceOnce(
`        if(S.chart) {
            S.chart.applyOptions({ height: mainHeight, width: width });
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: indicatorHeight, width: width });
            S.indicatorChart.timeScale().fitContent();
        }`,
`        if(S.chart) {
            // === v1.3 (п.12.4): единый источник высоты — фактическая высота контейнера ===
            S.chart.applyOptions({ height: container.clientHeight || mainHeight, width: width });
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: (indicatorContainer ? indicatorContainer.clientHeight : 0) || indicatorHeight, width: width });
            S.indicatorChart.timeScale().fitContent();
        }`,
    '12.4: высота = clientHeight контейнера');

// 12.4 forceRefresh идемпотентный
replaceOnce(
`        if(forceRefresh) {
            setTimeout(function() {
                if(S.chart) { S.chart.applyOptions({ height: mainHeight, width: width }); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: indicatorHeight, width: width }); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
`        if(forceRefresh) {
            setTimeout(function() {
                // === v1.3 (п.12.4): идемпотентный повтор по фактической высоте контейнера ===
                if(S.chart) { S.chart.applyOptions({ height: container.clientHeight || mainHeight, width: width }); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: (indicatorContainer ? indicatorContainer.clientHeight : 0) || indicatorHeight, width: width }); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
    '12.4: forceRefresh по clientHeight');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
console.log('=== ГОТОВО: п.12 применён ===');