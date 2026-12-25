// fix_v13_chart_fix.cjs — фикс невидимого графика (синхронизация высоты) + закруглённые рамки полей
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

// FIX 1: синхронизация высоты графика с контейнером при инициализации
replaceOnce(
`        container.style.height = mainHeight + 'px';
        container.style.minHeight = mainHeight + 'px';   // ★ v1.2 FIX: синхронизация minHeight`,
`        container.style.height = mainHeight + 'px';
        container.style.minHeight = mainHeight + 'px';   // ★ v1.2 FIX: синхронизация minHeight
        // === v1.3 FIX: RO теперь только по ширине — синхронизируем высоту графика при init ===
        if(S.chart) S.chart.applyOptions({ height: mainHeight, width: container.clientWidth || 800 });`,
    'FIX: синхронизация высоты графика при init');

// FIX 2: updateChartLayout — расчётная mainHeight вместо clientHeight
replaceOnce(
`        if(S.chart) {
            // === v1.3 (п.12.4): единый источник высоты — фактическая высота контейнера ===
            S.chart.applyOptions({ height: container.clientHeight || mainHeight, width: width });
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: (indicatorContainer ? indicatorContainer.clientHeight : 0) || indicatorHeight, width: width });
            S.indicatorChart.timeScale().fitContent();
        }`,
`        if(S.chart) {
            // === v1.3 FIX: высота = расчётная mainHeight (контейнер уже ей равен) ===
            S.chart.applyOptions({ height: mainHeight, width: width });
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: indicatorHeight, width: width });
            S.indicatorChart.timeScale().fitContent();
        }`,
    'FIX: updateChartLayout mainHeight');

// FIX 3: forceRefresh — mainHeight
replaceOnce(
`        if(forceRefresh) {
            setTimeout(function() {
                // === v1.3 (п.12.4): идемпотентный повтор по фактической высоте контейнера ===
                if(S.chart) { S.chart.applyOptions({ height: container.clientHeight || mainHeight, width: width }); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: (indicatorContainer ? indicatorContainer.clientHeight : 0) || indicatorHeight, width: width }); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
`        if(forceRefresh) {
            setTimeout(function() {
                if(S.chart) { S.chart.applyOptions({ height: mainHeight, width: width }); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: indicatorHeight, width: width }); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
    'FIX: forceRefresh mainHeight');

// FIX 4: закруглённые рамки полей ML1/ML2, L, TF, Инструмент
replaceOnce(
'        .chart-big-btn{padding:8px 16px;font-size:0.8rem;min-height:40px}',
`        .chart-big-btn{padding:8px 16px;font-size:0.8rem;min-height:40px}
        /* === v1.3: закруглённые рамки полей ввода (ML1/ML2, L, TF, Инструмент) === */
        #manualLevel1,#manualLevel2,#fractalLInput,#instrumentTf,#instrumentInput{
            border:1px solid #cbd5e1;
            border-radius:10px;
            outline:none;
            background:#fff;
            transition:border-color 0.15s ease, box-shadow 0.15s ease;
        }
        #manualLevel1:focus,#manualLevel2:focus,#fractalLInput:focus,#instrumentTf:focus,#instrumentInput:focus{
            border-color:#6366f1;
            box-shadow:0 0 0 2px rgba(99,102,241,0.15);
        }`,
    'FIX: закруглённые рамки полей');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
console.log('=== ГОТОВО: фикс графика + рамки полей ===');