// fix_v13_p17.cjs — пункт 17: скрыть PRO-бейдж при full; синхронизация AO/volume/фракталов после restore; очистка F-линий при выключении фракталов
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

// 17.1 PRO-бейдж: только beta при partial, скрыт при full
replaceOnce(
`        var partialBadge = $('proPartialBadge');
        if (partialBadge && v) {
            partialBadge.textContent = v.partial ? 'beta' : 'full';
            partialBadge.style.background = v.partial ? '#fef3c7' : '#d1fae5';
            partialBadge.style.color = v.partial ? '#92400e' : '#065f46';
        }`,
`        var partialBadge = $('proPartialBadge');
        if (partialBadge) {
            // === v1.3 (п.17): бейдж только при partial (beta); при полном вердикте скрыт ===
            if (v && v.partial) {
                partialBadge.textContent = 'beta';
                partialBadge.style.background = '#fef3c7';
                partialBadge.style.color = '#92400e';
                partialBadge.style.display = 'inline-block';
            } else {
                partialBadge.style.display = 'none';
            }
        }`,
    '17.1: PRO-бейдж скрыт при full');

// 17.2 синхронизация индикаторов после восстановления состояния
replaceOnce(
"        if(typeof drawManualLevels==='function') drawManualLevels();\n        if(st.pinnedPrices",
`        if(typeof drawManualLevels==='function') drawManualLevels();
        // === v1.3 (п.17): синхронизация графика с восстановленным состоянием (AO-область, объём, фракталы) ===
        if(typeof updateChartLayout==='function') updateChartLayout(true);
        if(S.volumeMainSeries && $('showVolume')) S.volumeMainSeries.applyOptions({ visible: $('showVolume').checked });
        if($('showFractals') && !$('showFractals').checked){
            if(typeof clearFractalLines==='function') clearFractalLines();
            if(S.candleSeries){ try{ S.candleSeries.setMarkers([]); }catch(e){} }
        }
        if(st.pinnedPrices`,
    '17.2: синхронизация AO/volume/фракталов после restore');

// 17.3 выключение фракталов: убрать F-линии уровней
replaceOnce(
`        } else {
            if(S.candleSeries){
                try { S.candleSeries.setMarkers([]); } catch(e) {}
            }
            addLog('🔺 Фракталы: ВЫКЛ', 'info');
        }`,
`        } else {
            if(S.candleSeries){
                try { S.candleSeries.setMarkers([]); } catch(e) {}
            }
            if(typeof clearFractalLines === 'function') clearFractalLines();   // === v1.3 (п.17): убрать F-маркеры уровней ===
            addLog('🔺 Фракталы: ВЫКЛ', 'info');
        }`,
    '17.3: очистка F-линий при выключении фракталов');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
console.log('=== ГОТОВО: п.17 применён ===');