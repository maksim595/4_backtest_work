// fix_v12_mobile.js — пункт 1 + пункт 2 (мобильная адаптация) для fractal_bot_v1.2.html
// Принципы: UTF-8, проверка маркеров, без PowerShell-замен, минимум дублирования.
const fs = require('fs');
const FILE = 'fractal_bot_v1.2.html';
let c = fs.readFileSync(FILE, 'utf8');
const origLen = c.length;
let step = 0;
function ok(msg){ step++; console.log('✓ ['+step+'] '+msg); }
function fail(msg){ console.error('✗ ОШИБКА: '+msg); process.exit(1); }

function count(s, sub){ let n=0,i=0; while((i=s.indexOf(sub,i))!==-1){n++;i+=sub.length;} return n; }
function replaceOnce(oldStr, newStr, label){
    const i = c.indexOf(oldStr);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(oldStr, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+newStr+c.slice(i+oldStr.length);
    ok(label);
}
function replaceAll(oldStr, newStr, label, expected){
    const n = count(c, oldStr);
    if(n!==expected) fail(label+': ожидалось '+expected+' вхождений, найдено '+n);
    c = c.split(oldStr).join(newStr);
    ok(label+' ('+n+')');
}
function extract(startMarker, endMarker, label, includeEnd){
    const s = c.indexOf(startMarker);
    if(s===-1) fail('НЕ НАЙДЕН старт: '+label);
    const e = c.indexOf(endMarker, s);
    if(e===-1) fail('НЕ НАЙДЕН конец: '+label);
    const end = includeEnd ? e+endMarker.length : e;
    const block = c.slice(s, end);
    c = c.slice(0,s)+c.slice(end);
    ok('извлечён '+label+' ('+block.length+' симв.)');
    return block;
}

// ═══ ПУНКТ 1: profile.proAnalysis → p.proAnalysis ═══
replaceAll('profile.proAnalysis', 'p.proAnalysis', 'Пункт 1: profile.proAnalysis → p.proAnalysis', 11);

// ═══ ПУНКТ 2.6 + CSS: новые стили ═══
const newCSS = `        /* === v1.2 MOBILE: крупные адаптивные кнопки и сворачиваемые панели === */
        .profile-big-btn{padding:10px 18px;border-radius:20px;font-size:0.85rem;font-weight:700;min-height:44px;cursor:pointer}
        #saveProfileBtn{background:#8b5cf6;border-color:#8b5cf6;color:#fff}
        #loadProfileBtn{background:#f59e0b;border-color:#f59e0b;color:#fff}
        .big-preset-btn{padding:10px 16px;font-size:0.8rem;min-height:44px}
        .collapse-header{cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;user-select:none}
        .chart-big-btn{padding:8px 16px;font-size:0.8rem;min-height:40px}
        #chartHeightRange{width:140px!important;height:28px}
        @media (max-width: 768px){
            .profile-big-btn{padding:10px 14px!important;font-size:0.75rem!important;min-height:44px;flex:1 1 auto}
            .big-preset-btn{padding:10px 12px!important;font-size:0.72rem!important;min-height:44px;flex:1 1 40%}
            .chart-big-btn{padding:8px 14px!important;font-size:0.75rem!important;min-height:44px}
            #chartHeightRange{width:140px!important;height:36px!important}
            #fractalLInput{width:50px!important;font-size:0.8rem!important;padding:6px 4px!important}
        }

`;
replaceOnce('        /* === v1.1: ИНДИКАТОР БЛОКИРОВКИ ПАРАМЕТРОВ === */',
            newCSS+'        /* === v1.1: ИНДИКАТОР БЛОКИРОВКИ ПАРАМЕТРОВ === */',
            'CSS: новые стили мобильных кнопок/панелей');

// enlarge predictor preset-btn (base + mobile)
replaceOnce('.preset-btn{padding:8px 16px;border-radius:20px;border:none;font-weight:600;font-size:0.75rem;cursor:pointer;transition:0.2s}',
            '.preset-btn{padding:10px 18px;border-radius:20px;border:none;font-weight:600;font-size:0.85rem;min-height:44px;cursor:pointer;transition:0.2s}',
            'CSS: .preset-btn базовый крупнее');
replaceOnce(`            .preset-btn {
                padding: 4px 8px !important;
                font-size: 0.6rem !important;
            }`,
            `            .preset-btn {
                padding: 10px 12px !important;
                font-size: 0.72rem !important;
                min-height: 44px;
            }`,
            'CSS: .preset-btn мобильный крупнее');

// ═══ ПУНКТ 2.1: кнопки профиля в верхнюю панель ═══
replaceOnce(`    <div class="profile-panel">
        <div class="profile-row">
            <div class="profile-item">
                <label>🔧 Инструмент:</label>`,
            `    <div class="profile-panel">
        <div class="profile-row">
            <button id="saveProfileBtn" class="profile-big-btn">💾 Сохранить</button>
            <button id="loadProfileBtn" class="profile-big-btn">📂 Загрузить</button>
            <div class="profile-item">
                <label>🔧 Инструмент:</label>`,
            '2.1: кнопки Сохранить/Загрузить в верхнюю панель');

replaceOnce(`            <button id="applyDepositBtn" class="primary" style="padding:8px 16px;border-radius:20px;font-size:0.75rem">Применить</button>
            <button id="saveProfileBtn" class="success" style="padding:8px 16px;border-radius:20px;font-size:0.75rem;background:#8b5cf6;border-color:#8b5cf6;color:white">💾 Сохранить</button>
            <button id="loadProfileBtn" class="primary" style="padding:8px 16px;border-radius:20px;font-size:0.75rem;background:#f59e0b;border-color:#f59e0b;color:white">📂 Загрузить</button>`,
            `            <button id="applyDepositBtn" class="primary" style="padding:8px 16px;border-radius:20px;font-size:0.75rem">Применить</button>`,
            '2.1: удалены старые кнопки из deposit-row');

replaceOnce(`                <select id="instrumentTf" style="width:80px;font-size:0.7rem;padding:4px 6px">
                    <option value="1m">1м</option>
                    <option value="5m">5м</option>
                    <option value="15m">15м</option>`,
            `                <select id="instrumentTf" style="width:80px;font-size:0.7rem;padding:4px 6px">
                    <option value="1m">1м</option>
                    <option value="5m">5м</option>
                    <option value="15m" selected>15м</option>`,
            '2.1: instrumentTf по умолчанию 15m');

// ═══ ПУНКТ 2.2: крупные кнопки пресетов стратегии ═══
const stratPresets = [
    ['presetConservative','#22c55e','#dcfce7','#166534','🛡️ Консервативный'],
    ['presetBalanced','#3b82f6','#dbeafe','#1e40af','⚖️ Балансированный'],
    ['presetAggressive','#f59e0b','#fef3c7','#92400e','⚡ Агрессивный'],
    ['presetVolatile','#8b5cf6','#ede9fe','#6d28d9','🌊 Волатильный']
];
stratPresets.forEach(function(p){
    const old = '<button id="'+p[0]+'" style="padding:6px 12px;border-radius:20px;border:1px solid '+p[1]+';background:'+p[2]+';color:'+p[3]+';font-size:0.7rem;font-weight:700;cursor:pointer">'+p[4]+'</button>';
    const nw  = '<button id="'+p[0]+'" class="big-preset-btn" style="border-radius:20px;border:1px solid '+p[1]+';background:'+p[2]+';color:'+p[3]+';font-weight:700;cursor:pointer">'+p[4]+'</button>';
    replaceOnce(old, nw, '2.2: крупная кнопка '+p[0]);
});

// ═══ ПУНКТ 2.2: сворачиваемая панель настроек ═══
replaceOnce(`            <button id="stopBotBtn" class="control-btn danger" disabled>⏹️ СТОП</button>
        </div>

        <div class="deposit-row">`,
            `            <button id="stopBotBtn" class="control-btn danger" disabled>⏹️ СТОП</button>
        </div>

        <div id="settingsHeaderToggle" class="collapse-header" style="margin-top:10px;padding:10px 14px;background:#f8fafd;border-radius:16px;border:1px solid #e2e8f0">
            <span style="font-size:0.8rem;color:#2c3e50;font-weight:700">⚙️ НАСТРОЙКИ</span>
            <span id="settingsToggleArrow" style="font-size:0.8rem;color:#6366f1;font-weight:700">▼</span>
        </div>
        <div id="settingsPanelBody" style="display:none">
        <div class="deposit-row">`,
            '2.2: заголовок + открытие тела настроек');

replaceOnce(`        </div>

        <div class="fix-info">`,
            `        </div>
        </div>

        <div class="fix-info">`,
            '2.2: закрытие тела настроек перед fix-info');

// ═══ ПУНКТ 2.3: сворачиваемый бэктест ═══
replaceOnce(`        <h3 style="font-size:0.85rem;margin-bottom:6px">🧪 БЭКТЕСТ</h3>
        <div class="backtest-grid">
            <div class="backtest-item"><label>📂 JSON</label>
                <div style="display:flex;gap:4px;align-items:center;width:100%">
                    <input type="file" id="btFile" accept=".json" style="flex:1">
                    <span id="fileStatus" style="font-size:0.6rem;color:#6b7280;white-space:nowrap"></span>
                </div>
            </div>
            <div class="backtest-item"><label>⏱️ ТФ</label><select id="btTimeframe"><option value="1m">1м</option><option value="5m" selected>5м</option><option value="15m">15м</option><option value="1h">1ч</option><option value="4h">4ч</option><option value="1d">D1</option><option value="1w">1н</option></select></div>
            <div class="backtest-item speed-control-item"><label>⚡ Скорость: <span id="speedValue">50</span></label>
                <div style="display:flex;gap:6px;align-items:center;width:100%">
                    <input type="range" id="btSpeedRange" value="50" min="1" max="500" step="1" style="flex:1">
                    <input type="number" id="btSpeed" value="50" min="1" max="500" style="width:50px;font-size:0.7rem;padding:2px 4px">
                </div>
            </div>
        </div>`,
            `        <div id="btHeaderToggle" class="collapse-header" style="margin-bottom:6px">
            <h3 style="font-size:0.85rem;margin:0">🧪 БЭКТЕСТ</h3>
            <span id="btToggleArrow" style="font-size:0.8rem;color:#6b21a8;font-weight:700">▼</span>
        </div>
        <div class="backtest-item speed-control-item" style="margin-top:8px">
            <label>⚡ Скорость: <span id="speedValue">50</span></label>
            <div style="display:flex;gap:6px;align-items:center;width:100%">
                <input type="range" id="btSpeedRange" value="50" min="1" max="500" step="1" style="flex:1">
                <input type="number" id="btSpeed" value="50" min="1" max="500" style="width:50px;font-size:0.7rem;padding:2px 4px">
            </div>
        </div>
        <div id="btPanelBody" style="display:none">
        <div class="backtest-grid" style="grid-template-columns:repeat(2,1fr)">
            <div class="backtest-item"><label>📂 JSON</label>
                <div style="display:flex;gap:4px;align-items:center;width:100%">
                    <input type="file" id="btFile" accept=".json" style="flex:1">
                    <span id="fileStatus" style="font-size:0.6rem;color:#6b7280;white-space:nowrap"></span>
                </div>
            </div>
            <div class="backtest-item"><label>⏱️ ТФ</label><select id="btTimeframe"><option value="1m">1м</option><option value="5m" selected>5м</option><option value="15m">15м</option><option value="1h">1ч</option><option value="4h">4ч</option><option value="1d">D1</option><option value="1w">1н</option></select></div>
        </div>`,
            '2.3: заголовок бэктеста + скорость наружу + открытие тела');

replaceOnce(`            </div>
        </div>
    </div>

    <div class="card predictor-panel">`,
            `            </div>
        </div>
        </div>
    </div>

    <div class="card predictor-panel">`,
            '2.3: закрытие тела бэктеста');

// ═══ ПУНКТ 2.4: кнопка запуска прогноза крупнее ═══
replaceOnce('<button id="runPredictorBtn" class="primary" style="padding:8px 20px">🚀 Запустить прогноз</button>',
            '<button id="runPredictorBtn" class="primary chart-big-btn" style="padding:8px 20px">🚀 Запустить прогноз</button>',
            '2.4: кнопка Запустить прогноз крупнее');

// ═══ ПУНКТ 2.5: извлечение PRO-блока чекбоксов ═══
const proCheckBlock = extract(
    '        <!-- === v1.2 (PRO-LITE): ЧЕКБОКС И ЗАГРУЗКА ТФ ДЛЯ PRO-АНАЛИЗА === -->',
    '        <div style="margin-top:12px;padding:12px;background:#f8fafd;border-radius:16px;border:1px solid #e2e8f0">',
    'PRO-блок чекбоксов', false);

// ═══ ПУНКТ 2.4: заголовок настроек предиктора + тело ═══
replaceOnce(`        <div style="margin-top:12px;padding:12px;background:#f8fafd;border-radius:16px;border:1px solid #e2e8f0">
            <h4 style="font-size:0.8rem;color:#64748b;margin-bottom:10px">⚙️ Настройки предиктора</h4>`,
            `        <div id="predHeaderToggle" class="collapse-header" style="margin-top:12px;padding:10px 14px;background:#f8fafd;border-radius:16px;border:1px solid #e2e8f0">
            <span style="font-size:0.8rem;color:#64748b;font-weight:700">⚙️ Настройки предиктора</span>
            <span id="predToggleArrow" style="font-size:0.8rem;color:#6366f1;font-weight:700">▼</span>
        </div>
        <div id="predPanelBody" style="display:none">
        <div style="margin-top:8px;padding:12px;background:#f8fafd;border-radius:16px;border:1px solid #e2e8f0">`,
            '2.4: заголовок настроек предиктора + открытие тела');

// ═══ ПУНКТ 2.4: перенос подсказки из сетки + закрытие тела ═══
replaceOnce(`                <!-- === ПОДСКАЗКА ПРЕДИКТОРА (отдельный контейнер справа) === -->
                <div style="background:#f0fdf4;padding:8px 12px;border-radius:12px;border:1px solid #22c55e;grid-column:span 1;height:70px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden">
                    <div id="predictorHintBox" style="font-size:0.7rem;color:#166534;width:100%;text-align:center">
                        <span style="font-style:italic;color:#64748b">—</span>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="predictor-result-box" id="predictorResult" style="margin-top:12px">`,
            `            </div>
        </div>
        </div>

        <div id="predictorHintBox" style="margin-top:12px;background:#f0fdf4;padding:8px 12px;border-radius:12px;border:1px solid #22c55e;font-size:0.7rem;color:#166534;text-align:center;min-height:40px;display:flex;align-items:center;justify-content:center">
            <span style="font-style:italic;color:#64748b">—</span>
        </div>

        <div class="predictor-result-box" id="predictorResult" style="margin-top:12px">`,
            '2.4: подсказка вынесена в видимую зону + закрытие тела предиктора');

// ═══ ПУНКТ 2.5: извлечение proPanel ═══
const proPanelBlock = extract(
    '        <!-- === v1.2 (PRO-LITE): ПАНЕЛЬ PRO-АНАЛИЗА (сворачиваемая) === -->',
    '        </div>       <!-- закрытие proPanelWrapper -->',
    'proPanel', true);

// ═══ ПУНКТ 2.5: новая карточка PRO перед графиком ═══
replaceOnce('    <div class="tv-wrapper">',
            '    <div class="card" id="proCard" style="border:2px solid #6366f1;background:linear-gradient(135deg,#eef2ff,#e0e7ff)">\n'
            + proCheckBlock + '\n' + proPanelBlock + '\n    </div>\n\n    <div class="tv-wrapper">',
            '2.5: отдельная карточка PRO перед графиком');

// ═══ ПУНКТ 2.6: фрактал графика L=5 + кнопка ═══
replaceOnce(`            <input type="number" id="fractalLInput" value="2" min="1" max="5" style="width:40px;margin:0 5px">
            <button id="applyFractalBtn" class="primary" style="padding:4px 10px;font-size:0.7rem">Применить</button>`,
            `            <input type="number" id="fractalLInput" value="5" min="1" max="5" style="width:40px;margin:0 5px">
            <button id="applyFractalBtn" class="primary chart-big-btn" style="padding:4px 10px;font-size:0.7rem">Применить</button>`,
            '2.6: fractalLInput=5 + кнопка Применить крупнее');

replaceOnce('currentFractalL: 2,', 'currentFractalL: 5,', '2.6: S.currentFractalL=5');

// ═══ ПУНКТ 2: JS-обработчики сворачивания ═══
replaceOnce(`    // === LIVE-ОБРАБОТЧИКИ ===

    // 1. Кнопка OK — смена инструмента/ТФ live-графика`,
            `    // === v1.2 MOBILE: сворачиваемые панели (настройки / бэктест / предиктор) ===
    // Стартуют свёрнутыми всегда; состояние хранится в S на время сессии.
    function bindCollapseToggle(headerId, bodyId, arrowId, stateKey) {
        var header = $(headerId), body = $(bodyId), arrow = $(arrowId);
        if (!header || !body) return;
        S[stateKey] = false;
        body.style.display = 'none';
        if (arrow) arrow.textContent = '▼';
        header.addEventListener('click', function() {
            S[stateKey] = !S[stateKey];
            body.style.display = S[stateKey] ? 'block' : 'none';
            if (arrow) arrow.textContent = S[stateKey] ? '▲' : '▼';
        });
    }
    bindCollapseToggle('settingsHeaderToggle', 'settingsPanelBody', 'settingsToggleArrow', '_settingsPanelOpen');
    bindCollapseToggle('btHeaderToggle', 'btPanelBody', 'btToggleArrow', '_btPanelOpen');
    bindCollapseToggle('predHeaderToggle', 'predPanelBody', 'predToggleArrow', '_predPanelOpen');

    // === LIVE-ОБРАБОТЧИКИ ===

    // 1. Кнопка OK — смена инструмента/ТФ live-графика`,
            'JS: bindCollapseToggle + 3 привязки');

// ═══ ЗАПИСЬ ═══
fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8 (было '+origLen+' → стало '+c.length+' симв.)');

// ═══ ПРОВЕРКИ ═══
function assertOnce(sub, label){
    const n = count(c, sub);
    if(n!==1) fail('ПРОВЕРКА: '+label+' — найдено '+n+' (ожидалось 1)');
    console.log('  ✓ '+label+' = 1');
}
console.log('\n--- Проверки уникальности ID ---');
['settingsHeaderToggle','settingsPanelBody','settingsToggleArrow',
 'btHeaderToggle','btPanelBody','btToggleArrow',
 'predHeaderToggle','predPanelBody','predToggleArrow',
 'proCard','saveProfileBtn','loadProfileBtn','predictorHintBox',
 'proPanel','proHeaderToggle','proPanelBody','proAnalysisEnabled','proOverrideTrading',
 'btSpeedRange','btSpeed','fractalLInput','applyFractalBtn','chartHeightRange'
].forEach(function(id){ assertOnce('id="'+id+'"', id); });

if(count(c,'profile.proAnalysis')!==0) fail('Остались profile.proAnalysis');
console.log('  ✓ profile.proAnalysis = 0');
if(count(c,'p.proAnalysis')<11) fail('Мало p.proAnalysis');
console.log('  ✓ p.proAnalysis >= 11');
if(count(c,'bindCollapseToggle')!==4) fail('bindCollapseToggle: ожидалось 4 (1 def + 3 вызова)');
console.log('  ✓ bindCollapseToggle = 4');

console.log('\n=== ГОТОВО: все правки применены ===');