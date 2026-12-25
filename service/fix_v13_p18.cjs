// fix_v13_p18.cjs — пункт 18: мобильная высота графика (resize), корректный refresh, широкие ML, кнопка «Вставить»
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

// 18.1 явный resize в updateChartLayout (основной блок)
replaceOnce(
`        if(S.chart) {
            // === v1.3 FIX: высота = расчётная mainHeight (контейнер уже ей равен) ===
            S.chart.applyOptions({ height: mainHeight, width: width });
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: indicatorHeight, width: width });
            S.indicatorChart.timeScale().fitContent();
        }`,
`        if(S.chart) {
            // === v1.3 (п.18): явный resize — на мобильном applyOptions(height) может не менять окно ===
            S.chart.applyOptions({ height: mainHeight, width: width });
            if(S.chart.resize) S.chart.resize(width, mainHeight);
            S.chart.timeScale().fitContent();
        }
        if(S.indicatorChart && showAO) {
            S.indicatorChart.applyOptions({ height: indicatorHeight, width: width });
            if(S.indicatorChart.resize) S.indicatorChart.resize(width, indicatorHeight);
            S.indicatorChart.timeScale().fitContent();
        }`,
    '18.1: resize в updateChartLayout');

// 18.1 resize в forceRefresh
replaceOnce(
`        if(forceRefresh) {
            setTimeout(function() {
                if(S.chart) { S.chart.applyOptions({ height: mainHeight, width: width }); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: indicatorHeight, width: width }); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
`        if(forceRefresh) {
            setTimeout(function() {
                if(S.chart) { S.chart.applyOptions({ height: mainHeight, width: width }); if(S.chart.resize) S.chart.resize(width, mainHeight); S.chart.timeScale().fitContent(); }
                if(S.indicatorChart && showAO) { S.indicatorChart.applyOptions({ height: indicatorHeight, width: width }); if(S.indicatorChart.resize) S.indicatorChart.resize(width, indicatorHeight); S.indicatorChart.timeScale().fitContent(); }
            }, 50);
        }`,
    '18.1: resize в forceRefresh');

// 18.2 корректный автомасштаб refresh на мобильном
replaceOnce(
`        if(S.chart) S.chart.timeScale().fitContent();
        setTimeout(function(){ if(S.chart) S.chart.priceScale('right').applyOptions({ autoScale:true }); }, 300);
        addLog('🔍 График обновлён (масштаб X/Y)', 'info');`,
`        // === v1.3 (п.18): корректный автомасштаб на мобильном — layout + autoScale сразу и отложенно ===
        if(typeof updateChartLayout === 'function') updateChartLayout(true);
        if(S.chart){ S.chart.timeScale().fitContent(); S.chart.priceScale('right').applyOptions({ autoScale:true }); }
        setTimeout(function(){ if(S.chart){ S.chart.timeScale().fitContent(); S.chart.priceScale('right').applyOptions({ autoScale:true }); } }, 300);
        addLog('🔍 График обновлён (масштаб X/Y)', 'info');`,
    '18.2: robust refreshChartView');

// 18.4 кнопка «Вставить» (сокращённая надпись)
replaceOnce(
'<button id="pasteLevelBtn" class="primary chart-big-btn" title="Вставить скопированную с ценовой шкалы цену в последнее активное поле Manual Level">📥 Вставить с графика</button>',
'<button id="pasteLevelBtn" class="primary chart-big-btn" title="Вставить скопированную с ценовой шкалы цену в последнее активное поле Manual Level">📥 Вставить</button>',
    '18.4: надпись «Вставить»');

// 18.4 ширина кнопки «Вставить» как у выключателей
replaceOnce(
'        #levelsPanel button{flex:1 1 0;min-width:150px;text-align:center;white-space:nowrap}',
'        #levelsPanel button{flex:1 1 0;min-width:150px;text-align:center;white-space:nowrap}\n        #pasteLevelBtn{min-width:140px}',
    '18.4: ширина «Вставить» как у выключателей');

// 18.3 широкие ML-поля на мобильном (как 030)
replaceOnce(
'            #fractalLInput{width:50px!important;font-size:0.8rem!important;padding:6px 4px!important}',
`            #fractalLInput{width:50px!important;font-size:0.8rem!important;padding:6px 4px!important}
            #levelsPanel .setting-item{flex:1 1 auto}
            #levelsPanel input[type="number"]{flex:1;width:auto!important;min-width:80px}`,
    '18.3: широкие ML-поля на мобильном');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
console.log('=== ГОТОВО: п.18 применён ===');