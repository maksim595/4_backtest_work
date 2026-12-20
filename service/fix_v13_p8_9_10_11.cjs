// fix_v13_p8_9_10_11.cjs — пункты 8 (защита символа), 9 (14 ТФ), 10 (метки/шрифт), 11 (R/R)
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
function replaceAllN(o, n, label, expected){
    const parts = c.split(o); const cnt = parts.length-1;
    if(cnt!==expected) fail(label+': ожидалось '+expected+', найдено '+cnt);
    c = parts.join(n); ok(label+' ('+cnt+')');
}

// ═══ ПУНКТ 10.1: метки фракталов Фрактал → Ф ═══
replaceOnce("title:'Фрактал ▲'", "title:'Ф ▲'", '10.1: метка Ф ▲');
replaceOnce("title:'Фрактал ▼'", "title:'Ф ▼'", '10.1: метка Ф ▼');

// ═══ ПУНКТ 10.2: цены в подсказке не жирные ═══
replaceOnce('font-size:1.15rem;font-weight:800', 'font-size:1.15rem;font-weight:400', '10.2: текущая цена не жирная');
replaceOnce('font-size:1.05rem;font-weight:800', 'font-size:1.05rem;font-weight:400', '10.2: цена пробоя не жирная');

// ═══ ПУНКТ 11: R/R вынести из тела + фикс display ═══
replaceOnce(
`            </div>

        <!-- v1.2: R/R + invalidation + alternatives -->
        <div id="proRrBlock" style="background:#fef3c7;padding:10px 14px;border-radius:14px;border:1px solid #fcd34d;margin-top:8px">
            <div style="font-size:0.75rem;color:#92400e;font-weight:700;margin-bottom:6px">🎯 R/R + Сценарии</div>
            <div id="proRrContent" style="font-size:0.75rem;color:#1f2937;font-family:monospace;line-height:1.5">
                <span style="color:#94a3b8">Ожидание данных...</span>
            </div>
        </div>

        <!-- v1.2: режим + веса -->
        <div id="proRegimeInfo" style="margin-top:8px;font-size:0.7rem;color:#4338ca;text-align:center;padding:4px;background:#eef2ff;border-radius:8px"></div>

        <!-- === v1.2 (PRO-LITE): НАСТРОЙКИ МОДУЛЕЙ === -->`,
`            </div>

        <!-- === v1.2 (PRO-LITE): НАСТРОЙКИ МОДУЛЕЙ === -->`,
    '11: R/R + режим удалены из тела PRO');

replaceOnce(
`            </div>   <!-- закрытие proPanelBody -->
        </div>       <!-- закрытие proPanelWrapper -->`,
`            </div>   <!-- закрытие proPanelBody -->

        <!-- === v1.3 (п.11): R/R + режим вынесены из сворачиваемого тела — видны всегда при PRO === -->
        <div id="proRrBlock" style="background:#fef3c7;padding:10px 14px;border-radius:14px;border:1px solid #fcd34d;margin-top:8px">
            <div style="font-size:0.75rem;color:#92400e;font-weight:700;margin-bottom:6px">🎯 R/R + Сценарии</div>
            <div id="proRrContent" style="font-size:0.75rem;color:#1f2937;font-family:monospace;line-height:1.5">
                <span style="color:#94a3b8">Ожидание данных...</span>
            </div>
        </div>
        <div id="proRegimeInfo" style="margin-top:8px;font-size:0.7rem;color:#4338ca;text-align:center;padding:4px;background:#eef2ff;border-radius:8px"></div>
        </div>       <!-- закрытие proPanelWrapper -->`,
    '11: R/R + режим вставлены после тела PRO');

replaceOnce(
`        if (rrBlock && rrContent && v && v.rrData) {
            var rr = v.rrData;
            var html = '';`,
`        if (rrBlock && rrContent && v && v.rrData) {
            rrBlock.style.display = 'block';
            var rr = v.rrData;
            var html = '';`,
    '11: фикс display:block в renderProPanel');

// ═══ ПУНКТ 8: защита символа ═══
replaceOnce(
'    async function loadHistoryForChart(tf, limit) {',
`    // === v1.3 (п.8): НОРМАЛИЗАЦИЯ СИМВОЛА (кириллические двойники → латиница) ===
    function normalizeInstrument(raw){
        if(!raw) return '';
        var map = {'А':'A','В':'B','С':'C','Е':'E','У':'Y','К':'K','М':'M','Н':'H','О':'O','Р':'P','Х':'X','Т':'T','І':'I','Ј':'J','Ѕ':'S','Ү':'Y'};
        var s = String(raw).toUpperCase();
        var out = '';
        for(var i=0;i<s.length;i++){ var ch=s.charAt(i); out += (map[ch] || ch); }
        return out.replace(/[^A-Z0-9]/g,'');
    }
    function isValidInstrument(sym){ return /^[A-Z0-9]{5,20}$/.test(sym); }

    async function loadHistoryForChart(tf, limit) {`,
    '8: функции normalizeInstrument/isValidInstrument');

replaceOnce(
`        var instrument = ($('instrumentInput')?.value || 'ETHUSDT').toUpperCase();
        S.instrument = instrument;`,
`        var instrument = normalizeInstrument($('instrumentInput')?.value || 'ETHUSDT');
        if(!isValidInstrument(instrument)){
            addLog('⚠️ Некорректный символ «' + ($('instrumentInput')?.value||'') + '». Ожидается латиница, напр. BTCUSDT', 'error');
            setLiveStatus('⚠️ Некорректный символ', '#b91c1c');
            S._loadHistoryInProgress = false;
            return;
        }
        if($('instrumentInput')) $('instrumentInput').value = instrument;
        S.instrument = instrument;`,
    '8: нормализация+валидация в loadHistoryForChart');

replaceOnce(
`        var newInstrument = ($('instrumentInput')?.value || 'ETHUSDT').toUpperCase();
        var newTf = $('instrumentTf')?.value || '1m';`,
`        var newInstrument = normalizeInstrument($('instrumentInput')?.value || 'ETHUSDT');
        if(!isValidInstrument(newInstrument)){
            addLog('⚠️ Некорректный символ «' + ($('instrumentInput')?.value||'') + '». Ожидается латиница, напр. BTCUSDT', 'error');
            return;
        }
        if($('instrumentInput')) $('instrumentInput').value = newInstrument;
        var newTf = $('instrumentTf')?.value || '1m';`,
    '8: нормализация в changeInstrumentBtn');

replaceOnce(
"        S.activeStrategy=s.activeStrategy||'with_fix'; S.instrument=s.instrument||'ETHUSDT'; S.predictorMode=s.predictorMode||'with_fractal';",
"        S.activeStrategy=s.activeStrategy||'with_fix'; S.instrument=normalizeInstrument(s.instrument||'ETHUSDT'); S.predictorMode=s.predictorMode||'with_fractal';",
    '8: нормализация в applyStateSnapshot');

replaceOnce(
`    // 3. Enter в поле instrumentInput — срабатывает как OK
    $('instrumentInput')?.addEventListener('keydown', function(e){`,
`    // === v1.3 (п.8): нормализация символа при изменении поля ===
    $('instrumentInput')?.addEventListener('change', function(){
        var norm = normalizeInstrument(this.value);
        if(norm !== this.value) this.value = norm;
    });

    // 3. Enter в поле instrumentInput — срабатывает как OK
    $('instrumentInput')?.addEventListener('keydown', function(e){`,
    '8: нормализация поля instrumentInput при change');

// ═══ ПУНКТ 9: селекты ТФ ═══
replaceOnce(
`                    <option value="1m">1м</option>
                    <option value="5m">5м</option>
                    <option value="15m" selected>15м</option>
                    <option value="1h">1ч</option>
                    <option value="4h">4ч</option>
                    <option value="1d">D1</option>
                    <option value="1w">1н</option>`,
`                    <option value="1m">1м</option>
                    <option value="3m">3м</option>
                    <option value="5m">5м</option>
                    <option value="15m" selected>15м</option>
                    <option value="30m">30м</option>
                    <option value="1h">1ч</option>
                    <option value="2h">2ч</option>
                    <option value="4h">4ч</option>
                    <option value="6h">6ч</option>
                    <option value="12h">12ч</option>
                    <option value="1d">D1</option>
                    <option value="3d">3d</option>
                    <option value="1w">1н</option>
                    <option value="1M">1M</option>`,
    '9: instrumentTf select → 14 ТФ');

replaceOnce(
'<select id="btTimeframe"><option value="1m">1м</option><option value="5m" selected>5м</option><option value="15m">15м</option><option value="1h">1ч</option><option value="4h">4ч</option><option value="1d">D1</option><option value="1w">1н</option></select>',
'<select id="btTimeframe"><option value="1m">1м</option><option value="3m">3м</option><option value="5m" selected>5м</option><option value="15m">15м</option><option value="30m">30м</option><option value="1h">1ч</option><option value="2h">2ч</option><option value="4h">4ч</option><option value="6h">6ч</option><option value="12h">12ч</option><option value="1d">D1</option><option value="3d">3d</option><option value="1w">1н</option><option value="1M">1M</option></select>',
    '9: btTimeframe select → 14 ТФ');

// ═══ ПУНКТ 9: TF-карты ═══
replaceOnce(
`            var htfMap = {
                '1m':  'M15',
                '5m':  'H1',
                '15m': 'H1',
                '1h':  'H4',
                '4h':  'D1',
                '1d':  null,
                '1w':  null
            };`,
`            var htfMap = {
                '1m':  'M15',
                '3m':  'M15',
                '5m':  'H1',
                '15m': 'H1',
                '30m': 'H1',
                '1h':  'H4',
                '2h':  'H4',
                '4h':  'D1',
                '6h':  'D1',
                '12h': 'D1',
                '1d':  null,
                '3d':  null,
                '1w':  null,
                '1M':  null
            };`,
    '9: htfMap');

// tfMap секунды: FractalPredictor (16 пробелов, уникально)
replaceOnce(
`                '1d':  86400,      // ★ 24 часа
                '1w':  604800      // ★ 7 дней
            };`,
`                '1d':  86400,      // ★ 24 часа
                '1w':  604800,     // ★ 7 дней
                '3m':  180,
                '30m': 1800,
                '2h':  7200,
                '6h':  21600,
                '12h': 43200,
                '3d':  259200,
                '1M':  2592000     // ★ месяц (прибл. 30 дней)
            };`,
    '9: tfMap FractalPredictor');

// tfMap секунды: checkExit + proResult (12 пробелов, 2 копии)
replaceAllN(
`            '1d':  86400,      // ★ 24 часа
            '1w':  604800      // ★ 7 дней
        };`,
`            '1d':  86400,      // ★ 24 часа
            '1w':  604800,     // ★ 7 дней
            '3m':  180,
            '30m': 1800,
            '2h':  7200,
            '6h':  21600,
            '12h': 43200,
            '3d':  259200,
            '1M':  2592000     // ★ месяц (прибл. 30 дней)
        };`,
    '9: tfMap checkExit+proResult', 2);

replaceOnce(
`                '1d':  1.5,    // ★ дневки медленнее
                '1w':  1       // ★ недельки самые медленные
            }[tfSource] || 5;`,
`                '1d':  1.5,    // ★ дневки медленнее
                '1w':  1,      // ★ недельки самые медленные
                '3m':  8,
                '30m': 3,
                '2h':  2.5,
                '6h':  1.8,
                '12h': 1.5,
                '3d':  1.2,
                '1M':  0.8
            }[tfSource] || 5;`,
    '9: kPerPercent FractalPredictor');

replaceOnce(
`            '1d':  1.5,       // ★ дневки медленнее
            '1w':  1          // ★ недельки самые медленные
        }[tfSource] || 5;`,
`            '1d':  1.5,       // ★ дневки медленнее
            '1w':  1,         // ★ недельки самые медленные
            '3m':  8,
            '30m': 3,
            '2h':  2.5,
            '6h':  1.8,
            '12h': 1.5,
            '3d':  1.2,
            '1M':  0.8
        }[tfSource] || 5;`,
    '9: kPerPercent proResult');

replaceOnce(
`                '1d':  4,      // ★ 4 дня
                '1w':  4       // ★ 4 недели
            };`,
`                '1d':  4,      // ★ 4 дня
                '1w':  4,      // ★ 4 недели
                '3m':  10,
                '30m': 10,
                '2h':  8,
                '6h':  6,
                '12h': 4,
                '3d':  4,
                '1M':  3
            };`,
    '9: maxBarsAheadMap FractalPredictor');

replaceOnce(
`            '1d':  4,
            '1w':  4
        };`,
`            '1d':  4,
            '1w':  4,
            '3m':  10,
            '30m': 10,
            '2h':  8,
            '6h':  6,
            '12h': 4,
            '3d':  4,
            '1M':  3
        };`,
    '9: maxBarsAheadMap proResult');

replaceOnce(
`            '1d': 600000,              // 10 мин
            '1w': 1800000              // 30 мин
        },`,
`            '1d': 600000,              // 10 мин
            '1w': 1800000,             // 30 мин
            '3m': 20000,
            '30m': 90000,
            '2h': 180000,
            '6h': 420000,
            '12h': 600000,
            '3d': 900000,
            '1M': 3600000
        },`,
    '9: liveRefreshMap');

replaceOnce(
`        '1d': 86400000,
        '1w': 604800000
    };`,
`        '1d': 86400000,
        '3d': 259200000,
        '1w': 604800000,
        '1M': 2592000000
    };`,
    '9: TF_MS (3d/1M)');

replaceOnce(
`            '1m':  '1м',
            '5m':  '5м',
            '15m': '15м',
            '1h':  '1ч',
            '4h':  '4ч',
            '1d':  'D1',
            '1w':  '1н',`,
`            '1m':  '1м',
            '3m':  '3м',
            '5m':  '5м',
            '15m': '15м',
            '30m': '30м',
            '1h':  '1ч',
            '2h':  '2ч',
            '4h':  '4ч',
            '6h':  '6ч',
            '12h': '12ч',
            '1d':  'D1',
            '3d':  '3d',
            '1w':  '1н',
            '1M':  '1M',`,
    '9: formatTfRu метки');

replaceOnce(
`            '1d': 86400000,
            '1w': 604800000
        }[tf] || 60000;`,
`            '1d': 86400000,
            '3d': 259200000,
            '1w': 604800000,
            '1M': 2592000000,
            '3m': 180000,
            '30m': 1800000,
            '2h': 7200000,
            '6h': 21600000,
            '12h': 43200000
        }[tf] || 60000;`,
    '9: startBarTimer tfMs');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
['normalizeInstrument','isValidInstrument'].forEach(function(fn){ if(c.indexOf('function '+fn)===-1) fail(fn+' не определена'); });
console.log('=== ГОТОВО: п.8/9/10/11 применены ===');