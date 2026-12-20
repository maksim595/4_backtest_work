// fix_v12_p3_p4.js — пункт 3 (дисбаланс div) + пункт 4 (PRO-сворачивание, крупные кнопки)
const fs = require('fs');
const FILE = 'fractal_bot_v1.2.html';
let c = fs.readFileSync(FILE, 'utf8');
let step = 0;
function ok(m){ step++; console.log('✓ ['+step+'] '+m); }
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
function count(s, sub){ let n=0,i=0; while((i=s.indexOf(sub,i))!==-1){n++;i+=sub.length;} return n; }
function replaceOnce(oldStr, newStr, label){
    const i = c.indexOf(oldStr);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(oldStr, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+newStr+c.slice(i+oldStr.length);
    ok(label);
}

// ═══ ПУНКТ 3: удалить преждевременный </div> после proBtcBlock ═══
replaceOnce(
`                <div id="proBtcContent" style="font-size:0.75rem;color:#1f2937;font-family:monospace;line-height:1.5"></div>
            </div>
        </div>

        <!-- v1.2: R/R + invalidation + alternatives -->`,
`                <div id="proBtcContent" style="font-size:0.75rem;color:#1f2937;font-family:monospace;line-height:1.5"></div>
            </div>

        <!-- v1.2: R/R + invalidation + alternatives -->`,
    'Пункт 3: удалён лишний </div> после proBtcBlock');

// ═══ ПУНКТ 4.1: автосворачивание PRO при выключении ═══
replaceOnce(
`            if (this.checked) {
                // Если live-режим и не идёт бэктест — грузим ТФ с Binance
                if (!S.bt.running && (!S.proData.barsD1 || S.proData.barsD1.length === 0)) {
                    loadProTimeframesLive().then(function() {
                        S.proAnalysis.lastUpdate = 0;
                        updateProAnalysis();
                    });
                } else {
                    // В бэктесте — resample или файлы
                    detectAvailableTimeframes();
                    S.proAnalysis.lastUpdate = 0;
                    updateProAnalysis();
                }
            }

            updateProSourcesStatusUI();
            // Заблокировать/разблокировать второй чекбокс
            syncProOverrideCheckbox();
        });`,
`            if (this.checked) {
                // Если live-режим и не идёт бэктест — грузим ТФ с Binance
                if (!S.bt.running && (!S.proData.barsD1 || S.proData.barsD1.length === 0)) {
                    loadProTimeframesLive().then(function() {
                        S.proAnalysis.lastUpdate = 0;
                        updateProAnalysis();
                    });
                } else {
                    // В бэктесте — resample или файлы
                    detectAvailableTimeframes();
                    S.proAnalysis.lastUpdate = 0;
                    updateProAnalysis();
                }
            } else {
                // === v1.2: при выключении PRO — сворачиваем панель ===
                S.proAnalysis._panelOpen = false;
                var proBody = $('proPanelBody');
                if (proBody) proBody.style.display = 'none';
                var proArrow = $('proToggleArrow');
                if (proArrow) proArrow.textContent = '▼';
            }

            updateProSourcesStatusUI();
            // Заблокировать/разблокировать второй чекбокс
            syncProOverrideCheckbox();
            if (typeof renderProPanel === 'function') renderProPanel();
        });`,
    'Пункт 4.1: PRO автосворачивание при выключении');

// ═══ ПУНКТ 4.2: крупные кнопки ═══
replaceOnce('<button id="applyDepositBtn" class="primary" style="padding:8px 16px;border-radius:20px;font-size:0.75rem">Применить</button>',
            '<button id="applyDepositBtn" class="primary chart-big-btn" style="padding:8px 16px;border-radius:20px;font-size:0.75rem">Применить</button>',
            '4.2: applyDepositBtn крупная');
replaceOnce('<button id="loadDataBtn" class="success">📥 ЗАГРУЗИТЬ</button>',
            '<button id="loadDataBtn" class="success chart-big-btn">📥 ЗАГРУЗИТЬ</button>',
            '4.2: loadDataBtn крупная');
replaceOnce('<button id="applyRangeBtn" class="primary" disabled>🎯 ПРИМЕНИТЬ</button>',
            '<button id="applyRangeBtn" class="primary chart-big-btn" disabled>🎯 ПРИМЕНИТЬ</button>',
            '4.2: applyRangeBtn крупная');
replaceOnce('<button id="resetBacktestBtn">🔄 СБРОС</button>',
            '<button id="resetBacktestBtn" class="chart-big-btn">🔄 СБРОС</button>',
            '4.2: resetBacktestBtn крупная');

// ═══ ПУНКТ 4.2 CSS: мобильный override для крупных кнопок в контейнерах ═══
replaceOnce('            #fractalLInput{width:50px!important;font-size:0.8rem!important;padding:6px 4px!important}',
            '            #fractalLInput{width:50px!important;font-size:0.8rem!important;padding:6px 4px!important}\n            .bt-controls button.chart-big-btn,\n            .deposit-row button.chart-big-btn{padding:8px 14px!important;font-size:0.75rem!important;min-height:44px}',
            '4.2 CSS: мобильный override крупных кнопок');

// ═══ ЗАПИСЬ ═══
fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');

// ═══ ПРОВЕРКИ ═══
const openDiv = (c.match(/<div\b/g)||[]).length;
const closeDiv = (c.match(/<\/div>/g)||[]).length;
console.log('\ndiv: open='+openDiv+' close='+closeDiv+' -> '+(openDiv===closeDiv?'БАЛАНС OK':'РАСХОЖДЕНИЕ!'));
if(openDiv!==closeDiv) fail('Дисбаланс div сохраняется');
if(count(c,'class="chart-big-btn"')<1) fail('chart-big-btn не найден');
console.log('chart-big-btn вхождений: '+count(c,'chart-big-btn'));
if(count(c,'renderProPanel();')<1) fail('renderProPanel вызов не добавлен');
console.log('=== ГОТОВО: п.3 и п.4 применены ===');