// fix_v13_p5.js — пункт 5 (нативные UI-функции из донора multi_bot_029) для fractal_bot_v1.3.html
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
let step = 0;
function ok(m){ step++; console.log('✓ ['+step+'] '+m); }
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
function replaceOnce(oldStr, newStr, label){
    const i = c.indexOf(oldStr);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(oldStr, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+newStr+c.slice(i+oldStr.length);
    ok(label);
}

// ═══ 5.1 HTML: панель уровней под графиком ═══
replaceOnce('    <!-- ДУБЛИРУЮЩАЯ ПАНЕЛЬ УПРАВЛЕНИЯ (под графиком) -->',
`    <!-- === v1.3 (п.5): ПАНЕЛЬ УРОВНЕЙ ПОД ГРАФИКОМ === -->
    <div id="levelsPanel" style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;padding:10px 12px;background:#f0fdf4;border-radius:12px;border:1px solid #22c55e;align-items:center">
        <label class="setting-item" style="border-color:#22c55e;background:#fff;padding:4px 10px">
            Manual Level 1:
            <input type="number" id="manualLevel1" value="0" min="0" step="0.01" style="width:90px;margin:0 5px;font-size:0.8rem">
        </label>
        <label class="setting-item" style="border-color:#22c55e;background:#fff;padding:4px 10px">
            Manual Level 2:
            <input type="number" id="manualLevel2" value="0" min="0" step="0.01" style="width:90px;margin:0 5px;font-size:0.8rem">
        </label>
        <button id="pasteLevelBtn" class="primary chart-big-btn" title="Вставить скопированную с ценовой шкалы цену в последнее активное поле Manual Level">📥 Вставить с графика</button>
        <button id="clearChartBtn" class="chart-big-btn" style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-weight:700;cursor:pointer">🧹 Очистить график</button>
        <button id="refreshChartBtn" class="primary chart-big-btn" title="Масштабирование по осям X и Y">🔍 Обновить график</button>
        <button id="pinLevelsBtn" class="primary chart-big-btn">📌 Закрепить каналы</button>
        <button id="unpinLevelsBtn" class="chart-big-btn" style="background:#fee2e2;border:1px solid #fecaca;color:#b91c1c;font-weight:700;cursor:pointer">🗑 Сброс закреплённых</button>
        <span id="axisPickToast" style="font-size:0.7rem;color:#166534;font-weight:600"></span>
    </div>

    <!-- ДУБЛИРУЮЩАЯ ПАНЕЛЬ УПРАВЛЕНИЯ (под графиком) -->`,
    '5.1 HTML: панель уровней под графиком');

// ═══ 5.4 подсказка: общий helper + замена в updatePredictorUI ═══
replaceOnce(
`        var hintBox = $('predictorHintBox');
        if(hintBox && r.tradeHint && r.recommendedAction) {
            var actionColor = r.recommendedAction === 'LONG' ? '#166534' : '#991b1b';
            var tpPctText = r.tpPercent ? '('+r.tpPercent+'%)' : '';
            var slPctText = r.slPercent ? '('+r.slPercent+'%)' : '';
            hintBox.innerHTML = '<div style="font-weight:700;margin-bottom:4px">💡 '+r.tradeHint+' → <span style="color:'+actionColor+'">'+r.recommendedAction+'</span></div>'+
                '<div style="font-size:0.65rem"><strong>Пробой:</strong> '+r.entryZone.toFixed(2)+' | '+
                '<strong>ТП:</strong> <span style="color:#166534">'+r.tpZone.toFixed(2)+tpPctText+'</span> | '+
                '<strong>SL:</strong> <span style="color:#991b1b">'+r.slZone.toFixed(2)+slPctText+'</span></div>';
        } else if(hintBox) {
            hintBox.innerHTML = '<span style="font-style:italic;color:#64748b">—</span>';
        }`,
`        var hintBox = $('predictorHintBox');
        if(hintBox) hintBox.innerHTML = buildHintHTML(r);
        if(typeof drawPredictorLevels === 'function') drawPredictorLevels(r);`,
    '5.4: подсказка updatePredictorUI → buildHintHTML + drawPredictorLevels');

// ═══ 5.4 подсказка: замена в runPredictorBtn ═══
replaceOnce(
`        var hintBox2 = $('predictorHintBox');
        if(hintBox2 && r.tradeHint && r.recommendedAction) {
            var actionColor = r.recommendedAction === 'LONG' ? '#166534' : '#991b1b';
            var tpPctText = r.tpPercent ? '('+r.tpPercent+'%)' : '';
            var slPctText = r.slPercent ? '('+r.slPercent+'%)' : '';
            hintBox2.innerHTML = '<div style="font-weight:700;margin-bottom:4px">💡 '+r.tradeHint+' → <span style="color:'+actionColor+'">'+r.recommendedAction+'</span></div>'+
                '<div style="font-size:0.65rem"><strong>Пробой:</strong> '+r.entryZone.toFixed(2)+' | '+
                '<strong>ТП:</strong> <span style="color:#166534">'+r.tpZone.toFixed(2)+tpPctText+'</span> | '+
                '<strong>SL:</strong> <span style="color:#991b1b">'+r.slZone.toFixed(2)+slPctText+'</span></div>';
        } else if(hintBox2) {
            hintBox2.innerHTML = '<span style="font-style:italic;color:#64748b">—</span>';
        }`,
`        var hintBox2 = $('predictorHintBox');
        if(hintBox2) hintBox2.innerHTML = buildHintHTML(r);
        if(typeof drawPredictorLevels === 'function') drawPredictorLevels(r);`,
    '5.4: подсказка runPredictorBtn → buildHintHTML + drawPredictorLevels');

// ═══ 5.5 HTF-лог: только по событию ═══
replaceOnce(
`            // ─── 6. Логирование источника (throttled, раз в 30 сек) ───
            var now = Date.now();
            if (!S._lastHtfLogTime || (now - S._lastHtfLogTime) > 30000) {
                S._lastHtfLogTime = now;
                var srcIcon = htfSource.indexOf('HTF:') === 0 ? '✅' : '⚠️';
                if (typeof addLog === 'function') {
                    addLog('📊 HTF-контекст: ' + srcIcon + ' ' + htfSource +
                           ' | ТФ: ' + currentTf + ' → ' + (htfKey || currentTf) +
                           ' | баров: ' + htfBars.length, 'info');
                }
            }`,
`            // ─── 6. v1.3 (п.5.5): лог только по событию (смена источника/ТФ) ───
            var htfLogKey = htfSource + '|' + currentTf + '|' + (htfKey || currentTf);
            if (S._lastHtfLogKey !== htfLogKey) {
                S._lastHtfLogKey = htfLogKey;
                var srcIcon = htfSource.indexOf('HTF:') === 0 ? '✅' : '⚠️';
                if (typeof addLog === 'function') {
                    addLog('📊 HTF-контекст: ' + srcIcon + ' ' + htfSource +
                           ' | ТФ: ' + currentTf + ' → ' + (htfKey || currentTf) +
                           ' | баров: ' + htfBars.length, 'info');
                }
            }`,
    '5.5: HTF-лог только по событию');

// ═══ 5.6 автомасштаб Y после загрузки live ═══
replaceOnce(
`                if(S.chart) S.chart.timeScale().fitContent();

                setLiveStatus('🟢 ' + instrument + ' ' + tf + ' (' + bars.length + ' баров)', '#166534');`,
`                if(S.chart) S.chart.timeScale().fitContent();
                // === v1.3 (п.5.6): автомасштаб Y после смены ТФ/инструмента ===
                setTimeout(function(){ if(S.chart) S.chart.priceScale('right').applyOptions({ autoScale: true }); }, 300);

                setLiveStatus('🟢 ' + instrument + ' ' + tf + ' (' + bars.length + ' баров)', '#166534');`,
    '5.6: автомасштаб Y в loadHistoryForChart');

// ═══ 5.3 смена инструмента: сброс пина + manual levels ═══
replaceOnce(
`        if (newInstrument !== S.instrument) {
            clearProData();
            addLog('🔄 PRO: данные ТФ сброшены (смена инструмента)', 'info');
        }`,
`        if (newInstrument !== S.instrument) {
            clearProData();
            addLog('🔄 PRO: данные ТФ сброшены (смена инструмента)', 'info');
            // === v1.3 (п.5.3): закрепление сбрасывается при смене инструмента (как в доноре) ===
            if(typeof unpinOverlays === 'function') unpinOverlays(true);
            if($('manualLevel1')) $('manualLevel1').value = '0';
            if($('manualLevel2')) $('manualLevel2').value = '0';
            if(typeof drawManualLevels === 'function') drawManualLevels();
        }`,
    '5.3: сброс пина/manual при смене инструмента');

// ═══ 5.3 wiring фракталов: скрытие + отрисовка уровней ═══
replaceOnce(
`        if(!showFractals){
            try { S.candleSeries.setMarkers([]); } catch(e) {}
            return;
        }`,
`        if(!showFractals){
            try { S.candleSeries.setMarkers([]); } catch(e) {}
            if(typeof clearFractalLines === 'function') clearFractalLines();
            return;
        }`,
    '5.3: очистка фрактальных линий при скрытии');

replaceOnce(
`        try {
            S.candleSeries.setMarkers(markers);
        } catch(e) {}
    }

    function updateChartLayout(forceRefresh) {`,
`        try {
            S.candleSeries.setMarkers(markers);
        } catch(e) {}
        if(typeof drawFractalLevels === 'function') drawFractalLevels(fractals);
    }

    function updateChartLayout(forceRefresh) {`,
    '5.3: отрисовка фрактальных уровней');

// ═══ 5.1-5.4 JS-МОДУЛЬ оверлеев ═══
const overlayModule = `    // === v1.3 (п.5): НАТИВНЫЕ УРОВНИ / ПИН / КОПИРОВАНИЕ ЦЕНЫ / ОЧИСТКА ===
    // Адаптация концепций multi_bot_029 без pine-движка (чистый lightweight-charts).

    // --- 5.4: единый HTML подсказки предиктора (крупные цены + стрелка + пробелы) ---
    function buildHintHTML(r){
        if(!r || !r.tradeHint || !r.recommendedAction || r.entryZone===undefined || r.currentPrice===undefined){
            return '<span style="font-style:italic;color:#64748b">—</span>';
        }
        var actionColor = r.recommendedAction === 'LONG' ? '#166534' : '#991b1b';
        var cur = r.currentPrice, entry = r.entryZone;
        var arrow = entry > cur ? '↗' : (entry < cur ? '↘' : '→');
        var arrowColor = entry > cur ? '#166534' : '#991b1b';
        var tpPct = r.tpPercent ? '('+r.tpPercent+'%)' : '';
        var slPct = r.slPercent ? '('+r.slPercent+'%)' : '';
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center">'+
            '<span style="font-size:1.15rem;font-weight:800;color:#1a2634" title="Текущая цена">'+cur.toFixed(2)+'</span>'+
            '<span style="font-weight:700">'+r.tradeHint+' → <span style="color:'+actionColor+'">'+r.recommendedAction+'</span></span>'+
            '<span style="font-size:1.2rem;font-weight:800;color:'+arrowColor+'" title="Направление к цене пробоя">'+arrow+'</span>'+
            '<span style="font-size:0.7rem">Пробой: <span style="font-size:1.05rem;font-weight:800;color:#1a2634">'+entry.toFixed(2)+'</span></span>'+
            '<span style="font-size:0.7rem">| ТП: <span style="color:#166534;font-weight:700">'+r.tpZone.toFixed(2)+tpPct+'</span></span>'+
            '<span style="font-size:0.7rem">| SL: <span style="color:#991b1b;font-weight:700">'+r.slZone.toFixed(2)+slPct+'</span></span>'+
            '</div>';
    }

    // --- оверлеи: состояние ---
    S.manualLevels = { l1:null, l2:null };
    S.manualLevelValues = { l1:0, l2:0 };
    S.pinnedOverlays = [];
    S.predictorLines = [];
    S.fractalLines = [];
    S._axisPick = null;
    S._lastManualFocus = 'l1';

    function removeOverlayLine(ref){ try{ if(ref && S.candleSeries) S.candleSeries.removePriceLine(ref); }catch(e){} }

    function drawManualLevels(){
        if(!S.chartReady || !S.candleSeries) return;
        ['l1','l2'].forEach(function(k){ if(S.manualLevels[k]){ removeOverlayLine(S.manualLevels[k]); S.manualLevels[k]=null; } });
        var v1 = parseFloat($('manualLevel1') ? $('manualLevel1').value : 0) || 0;
        var v2 = parseFloat($('manualLevel2') ? $('manualLevel2').value : 0) || 0;
        S.manualLevelValues = { l1:v1, l2:v2 };
        if(v1 > 0) S.manualLevels.l1 = S.candleSeries.createPriceLine({ price:v1, color:'#2962FF', lineWidth:2, lineStyle:0, axisLabelVisible:true, title:'ML1' });
        if(v2 > 0) S.manualLevels.l2 = S.candleSeries.createPriceLine({ price:v2, color:'#9c27b0', lineWidth:2, lineStyle:0, axisLabelVisible:true, title:'ML2' });
    }

    function drawPredictorLevels(r){
        if(!S.chartReady || !S.candleSeries) return;
        S.predictorLines.forEach(removeOverlayLine); S.predictorLines = [];
        if(!r || !r.entryZone || !r.tpZone || !r.slZone) return;
        var mk = function(price,color,title){ return S.candleSeries.createPriceLine({ price:price, color:color, lineWidth:1, lineStyle:2, axisLabelVisible:true, title:title }); };
        S.predictorLines.push(mk(r.entryZone,'#f59e0b','Пробой'));
        S.predictorLines.push(mk(r.tpZone,'#166534','ТП'));
        S.predictorLines.push(mk(r.slZone,'#991b1b','SL'));
    }

    function drawFractalLevels(fractals){
        if(!S.chartReady || !S.candleSeries) return;
        S.fractalLines.forEach(removeOverlayLine); S.fractalLines = [];
        if(!fractals) return;
        if(fractals.up && fractals.up.length){ var u=fractals.up[fractals.up.length-1]; S.fractalLines.push(S.candleSeries.createPriceLine({ price:u.value, color:'#2962FF', lineWidth:1, lineStyle:1, axisLabelVisible:true, title:'Фрактал ▲' })); }
        if(fractals.down && fractals.down.length){ var d=fractals.down[fractals.down.length-1]; S.fractalLines.push(S.candleSeries.createPriceLine({ price:d.value, color:'#ef5350', lineWidth:1, lineStyle:1, axisLabelVisible:true, title:'Фрактал ▼' })); }
    }
    function clearFractalLines(){ S.fractalLines.forEach(removeOverlayLine); S.fractalLines = []; }

    function pinOverlays(){
        var refs = [];
        ['l1','l2'].forEach(function(k){ if(S.manualLevels[k]){ refs.push(S.manualLevels[k]); S.manualLevels[k]=null; } });
        S.predictorLines.forEach(function(r){ refs.push(r); }); S.predictorLines = [];
        S.fractalLines.forEach(function(r){ refs.push(r); }); S.fractalLines = [];
        refs.forEach(function(r){ S.pinnedOverlays.push({ ref:r }); });
        addLog('📌 Закреплено уровней: ' + refs.length, 'info');
    }
    function unpinOverlays(silent){
        var n = S.pinnedOverlays.length;
        S.pinnedOverlays.forEach(function(p){ removeOverlayLine(p.ref); });
        S.pinnedOverlays = [];
        if(!silent) addLog('🗑 Сброшено закреплённых: ' + n, 'info');
    }
    function clearChartOverlays(){
        ['l1','l2'].forEach(function(k){ if(S.manualLevels[k]){ removeOverlayLine(S.manualLevels[k]); S.manualLevels[k]=null; } });
        S.predictorLines.forEach(removeOverlayLine); S.predictorLines = [];
        clearFractalLines();
        addLog('🧹 График очищен от уровней (закреплённые сохранены)', 'info');
    }
    function refreshChartView(){
        if(S.chart) S.chart.timeScale().fitContent();
        setTimeout(function(){ if(S.chart) S.chart.priceScale('right').applyOptions({ autoScale:true }); }, 300);
        addLog('🔍 График обновлён (масштаб X/Y)', 'info');
    }

    // --- 5.2: копирование цены с ценовой шкалы + вставка ---
    function initAxisPick(){
        var cont = $('chartContainer'); if(!cont) return;
        cont.addEventListener('click', function(ev){
            if(!S.chart || !S.candleSeries) return;
            var rect = cont.getBoundingClientRect();
            var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
            if(x < rect.width - 80) return; // только правая ценовая шкала
            var price = null, exact = false;
            try{
                if(S.bars && S.bars.length){
                    var lastClose = S.bars[S.bars.length-1].c;
                    var yc = S.candleSeries.priceToCoordinate(lastClose);
                    if(yc !== null && Math.abs(yc - y) <= 12){ price = lastClose; exact = true; }
                }
                if(price === null) price = S.candleSeries.coordinateToPrice(y);
            }catch(e){ price = null; }
            if(price === null || !isFinite(price)) return;
            price = Math.round(price * 100) / 100;
            S._axisPick = { price:price, exact:exact, at:Date.now() };
            try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(price)).catch(function(){}); }catch(e){}
            var toast = $('axisPickToast');
            if(toast){ toast.textContent = '📋 Цена ' + price.toFixed(2) + ' скопирована' + (exact ? ' (точно)' : ''); setTimeout(function(){ if(toast) toast.textContent=''; }, 2500); }
        });
    }
    function pasteToManualLevel(){
        if(!S._axisPick){ addLog('⚠️ Сначала кликните по ценовой шкале графика (правый край)', 'warning'); return; }
        var key = S._lastManualFocus || 'l1';
        var el = $(key === 'l2' ? 'manualLevel2' : 'manualLevel1');
        if(el){ el.value = S._axisPick.price; drawManualLevels(); addLog('📥 Вставлено ' + S._axisPick.price.toFixed(2) + ' в ' + (key === 'l2' ? 'Manual Level 2' : 'Manual Level 1'), 'info'); }
    }

    // --- wiring ---
    ['manualLevel1','manualLevel2'].forEach(function(id){
        var el = $(id); if(!el) return;
        el.addEventListener('focus', function(){ S._lastManualFocus = (id === 'manualLevel2') ? 'l2' : 'l1'; });
        el.addEventListener('change', function(){ drawManualLevels(); if(typeof scheduleStateSave==='function') scheduleStateSave(); });
    });
    $('pasteLevelBtn')?.addEventListener('click', pasteToManualLevel);
    $('clearChartBtn')?.addEventListener('click', clearChartOverlays);
    $('refreshChartBtn')?.addEventListener('click', refreshChartView);
    $('pinLevelsBtn')?.addEventListener('click', function(){ pinOverlays(); if(typeof scheduleStateSave==='function') scheduleStateSave(); });
    $('unpinLevelsBtn')?.addEventListener('click', function(){ unpinOverlays(false); if(typeof scheduleStateSave==='function') scheduleStateSave(); });
    initAxisPick();

`;
replaceOnce(
`    bindCollapseToggle('predHeaderToggle', 'predPanelBody', 'predToggleArrow', '_predPanelOpen');

    // === LIVE-ОБРАБОТЧИКИ ===`,
`    bindCollapseToggle('predHeaderToggle', 'predPanelBody', 'predToggleArrow', '_predPanelOpen');

` + overlayModule + `    // === LIVE-ОБРАБОТЧИКИ ===`,
    '5.1-5.4: JS-модуль оверлеев + wiring');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');

// проверки уникальности новых ID
['levelsPanel','manualLevel1','manualLevel2','pasteLevelBtn','clearChartBtn','refreshChartBtn','pinLevelsBtn','unpinLevelsBtn','axisPickToast'].forEach(function(id){
    const n = c.split('id="'+id+'"').length - 1;
    if(n!==1) fail('ID '+id+' встречается '+n+' раз');
    console.log('  ✓ ID '+id+' = 1');
});
['buildHintHTML','drawManualLevels','drawPredictorLevels','drawFractalLevels','pinOverlays','unpinOverlays','clearChartOverlays','refreshChartView','initAxisPick','pasteToManualLevel'].forEach(function(fn){
    if(c.indexOf('function '+fn)===-1) fail('Функция '+fn+' не определена');
});
console.log('=== ГОТОВО: п.5 применён ===');