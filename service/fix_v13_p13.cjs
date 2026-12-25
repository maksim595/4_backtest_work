// fix_v13_p13.cjs — пункт 13: мобильные кнопки под графиком (ряд контролов + ряд ML)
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

// 13.1 Ряд 1 — контролы графика (замена панели индикаторов)
replaceOnce(
`    <div style="display:flex;flex-wrap:wrap;gap:12px;margin:12px 0;padding:8px 12px;background:#f8fafd;border-radius:12px;border:1px solid #e2e8f0;align-items:center">
        <label class="setting-item" style="border:none;background:transparent;padding:2px 6px">
            <input type="checkbox" id="showVolume" checked> 📊 Объём
        </label>
        <label class="setting-item" style="border:none;background:transparent;padding:2px 6px">
            <input type="checkbox" id="showAO" checked> 📈 AO
        </label>
        <label class="setting-item" style="border:none;background:transparent;padding:2px 6px">
            <input type="checkbox" id="showFractals" checked> 🔺 Фракталы
        </label>
        <label class="setting-item" style="border-color:#f59e0b;background:#fef3c7;padding:4px 10px">
            🔺 Фрактал L:
            <input type="number" id="fractalLInput" value="5" min="1" max="5" style="width:40px;margin:0 5px">
            <button id="applyFractalBtn" class="primary chart-big-btn" style="padding:4px 10px;font-size:0.7rem">Применить</button>
        </label>
        <label class="setting-item" style="border-color:#4caf50;background:#e8f5e9;padding:4px 10px">
            📐 Высота:
            <input type="range" id="chartHeightRange" value="600" min="200" max="800" step="50" style="width:100px">
            <span id="chartHeightValue" style="font-size:0.75rem;font-weight:700;min-width:40px">600px</span>
        </label>
    </div>`,
`    <!-- === v1.3 (п.13): ПАНЕЛЬ КОНТРОЛОВ ГРАФИКА (мобильные кнопки, слева направо) === -->
    <div id="chartControlsPanel" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;padding:10px 12px;background:#f8fafd;border-radius:12px;border:1px solid #e2e8f0;align-items:center">
        <label class="setting-item" style="border-color:#4caf50;background:#e8f5e9;padding:4px 10px">
            📐 Высота:
            <input type="range" id="chartHeightRange" value="600" min="200" max="800" step="50" style="width:110px">
            <span id="chartHeightValue" style="font-size:0.75rem;font-weight:700;min-width:40px">600px</span>
        </label>
        <button id="applyFractalBtn" class="chart-big-btn" style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-weight:700;cursor:pointer">🔺 Фрактал: Вкл</button>
        <label class="setting-item" style="border-color:#f59e0b;background:#fff;padding:4px 10px">
            L:
            <input type="number" id="fractalLInput" value="5" min="1" max="5" style="width:50px;margin:0 5px;font-size:0.85rem;min-height:40px">
        </label>
        <button id="toggleAOBtn" class="chart-big-btn" style="background:#dbeafe;border:1px solid #3b82f6;color:#1e40af;font-weight:700;cursor:pointer">📈 AO: Вкл</button>
        <button id="clearChartBtn" class="chart-big-btn" style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-weight:700;cursor:pointer">🧹 Очистить</button>
        <button id="refreshChartBtn" class="primary chart-big-btn" title="Масштабирование по осям X и Y">🔍 Обновить</button>
        <button id="toggleVolumeBtn" class="chart-big-btn" style="background:#dcfce7;border:1px solid #22c55e;color:#166534;font-weight:700;cursor:pointer">📊 Объём: Вкл</button>
        <!-- скрытые держатели состояния (логика .checked сохранена) -->
        <input type="checkbox" id="showVolume" checked style="display:none">
        <input type="checkbox" id="showAO" checked style="display:none">
        <input type="checkbox" id="showFractals" checked style="display:none">
    </div>`,
    '13.1: ряд 1 — контролы графика (кнопки)');

// 13.4 Ряд 2 — блок Manual Level (Очистить/Обновить перенесены в ряд 1)
replaceOnce(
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
    </div>`,
`    <!-- === v1.3 (п.13): БЛОК MANUAL LEVEL (мобильный, по образцу 030) === -->
    <div id="levelsPanel" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;padding:10px 12px;background:#f0fdf4;border-radius:12px;border:1px solid #22c55e;align-items:center">
        <label class="setting-item" style="border-color:#22c55e;background:#fff;padding:4px 10px">
            ML 1
            <input type="number" id="manualLevel1" value="0" min="0" step="0.01" style="width:80px;margin:0 5px;font-size:0.85rem;min-height:40px">
        </label>
        <label class="setting-item" style="border-color:#22c55e;background:#fff;padding:4px 10px">
            ML 2
            <input type="number" id="manualLevel2" value="0" min="0" step="0.01" style="width:80px;margin:0 5px;font-size:0.85rem;min-height:40px">
        </label>
        <button id="pasteLevelBtn" class="primary chart-big-btn" title="Вставить скопированную с ценовой шкалы цену в последнее активное поле Manual Level">📥 Вставить с графика</button>
        <button id="pinLevelsBtn" class="primary chart-big-btn">📌 Закрепить каналы</button>
        <button id="unpinLevelsBtn" class="chart-big-btn" style="background:#fee2e2;border:1px solid #fecaca;color:#b91c1c;font-weight:700;cursor:pointer">🗑 Сброс закреплённых</button>
        <span id="axisPickToast" style="font-size:0.7rem;color:#166534;font-weight:600"></span>
    </div>`,
    '13.4: ряд 2 — блок ML (мобильный)');

// 13.2/13.5 тумблеры + немедленное применение L (замена старого обработчика applyFractalBtn)
replaceOnce(
`    // === ФРАКТАЛ L ДЛЯ ГРАФИКА ===
    $('applyFractalBtn').addEventListener('click', function(){
        var fractalL = parseInt($('fractalLInput').value) || 2;
        if(fractalL < 1) fractalL = 1;
        if(fractalL > 5) fractalL = 5;
        $('fractalLInput').value = fractalL;
        S.currentFractalL = fractalL;

        var bars = [];
        if(S.bars && S.bars.length > 0) bars = S.bars;
        else if(S.bt && S.bt.fullData && S.bt.fullData.length > 0) bars = S.bt.fullData;
        else if(S.bt && S.bt.data && S.bt.data.length > 0) bars = S.bt.data;
        else if(S.bt && S.bt.liveData && S.bt.liveData.length > 0) bars = S.bt.liveData;

        if(bars.length === 0){
            addLog('⚠️ Нет данных для отображения фракталов', 'warning');
            return;
        }

        updateFractalsOnChart(bars);
        if(S.chart) S.chart.timeScale().fitContent();
        addLog('🔺 Фрактал L (график): ' + fractalL, 'info');
    });`,
`    // === v1.3 (п.13): ТУМБЛЕРЫ ИНДИКАТОРОВ (кнопки управляют скрытыми чекбоксами) ===
    function updateToggleButtons(){
        var vb=$('toggleVolumeBtn'); if(vb && $('showVolume')) vb.textContent = $('showVolume').checked ? '📊 Объём: Вкл' : '📊 Объём: Выкл';
        var ab=$('toggleAOBtn'); if(ab && $('showAO')) ab.textContent = $('showAO').checked ? '📈 AO: Вкл' : '📈 AO: Выкл';
        var fb=$('applyFractalBtn'); if(fb && $('showFractals')) fb.textContent = $('showFractals').checked ? '🔺 Фрактал: Вкл' : '🔺 Фрактал: Выкл';
    }
    function bindIndicatorToggle(btnId, checkboxId){
        var btn=$(btnId), cb=$(checkboxId);
        if(!btn || !cb) return;
        btn.addEventListener('click', function(){
            cb.checked = !cb.checked;
            cb.dispatchEvent(new Event('change'));
            updateToggleButtons();
        });
    }
    bindIndicatorToggle('toggleVolumeBtn','showVolume');
    bindIndicatorToggle('toggleAOBtn','showAO');
    bindIndicatorToggle('applyFractalBtn','showFractals');

    // === v1.3 (п.13): ФРАКТАЛ L — немедленное применение при смене значения 1-5 ===
    $('fractalLInput').addEventListener('change', function(){
        var L = parseInt(this.value) || 2;
        if(L < 1) L = 1; if(L > 5) L = 5;
        this.value = L;
        S.currentFractalL = L;
        var bars = (S.bars && S.bars.length) ? S.bars : ((S.bt && S.bt.fullData && S.bt.fullData.length) ? S.bt.fullData : []);
        if($('showFractals') && $('showFractals').checked && bars.length){
            updateFractalsOnChart(bars);
            if(S.chart) S.chart.timeScale().fitContent();
        }
        addLog('🔺 Фрактал L (график): ' + L, 'info');
    });
    updateToggleButtons();`,
    '13.2/13.5: тумблеры + немедленное применение L');

// синхронизация подписей тумблеров в renderUI
replaceOnce(
`    function renderUI() {
        // === ОСНОВНАЯ ПАНЕЛЬ СТАТИСТИКИ ===
        var balanceEl = $('balanceDisplay');`,
`    function renderUI() {
        if(typeof updateToggleButtons === 'function') updateToggleButtons();   // === v1.3 (п.13): синхронизация подписей тумблеров ===
        // === ОСНОВНАЯ ПАНЕЛЬ СТАТИСТИКИ ===
        var balanceEl = $('balanceDisplay');`,
    '13.5: updateToggleButtons в renderUI');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
['chartControlsPanel','toggleVolumeBtn','toggleAOBtn','applyFractalBtn','clearChartBtn','refreshChartBtn','levelsPanel','manualLevel1','manualLevel2','pasteLevelBtn','pinLevelsBtn','unpinLevelsBtn','showVolume','showAO','showFractals'].forEach(function(id){
    const n = c.split('id="'+id+'"').length-1;
    if(n!==1) fail('ID '+id+' встречается '+n+' раз (ожид. 1)');
});
console.log('  ✓ все ID уникальны');
if(c.indexOf('function updateToggleButtons')===-1) fail('updateToggleButtons не определена');
console.log('=== ГОТОВО: п.13 применён ===');