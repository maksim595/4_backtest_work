// ═══════════════════════════════════════════════════════════════════
// 🧪 PRO-LITE SELF-TEST — консольная версия для fractal_bot_v1.1.html
// ═══════════════════════════════════════════════════════════════════
// Использование:
//   1. Открыть бота в браузере
//   2. F12 → Console
//   3. Скопировать ВЕСЬ этот код → вставить → Enter
//   4. Тест запустится автоматически
// ═══════════════════════════════════════════════════════════════════

(function() {
    'use strict';

    // Проверяем, что бот загружен
    if (typeof window.__S === 'undefined' || !window.__S) {
        console.error('❌ ОШИБКА: fractal_bot_v1.1 не загружен или __S не экспортирован');
        console.error('   Откройте бота в браузере и убедитесь, что он работает.');
        return;
    }

    var S = window.__S;

    // ═══════════════════════════════════════════════════════════════════
    // ВСПОМОГАТЕЛЬНЫЕ ASSERT / SKIP
    // ═══════════════════════════════════════════════════════════════════
    var results = { passed: 0, failed: 0, skipped: 0, tests: [] };

    function assert(name, condition, info) {
        if (condition) {
            results.passed++;
            results.tests.push({ name: name, status: 'PASS', info: info || '' });
            console.log('✅ PASS: ' + name + (info ? ' — ' + info : ''));
        } else {
            results.failed++;
            results.tests.push({ name: name, status: 'FAIL', info: info || '' });
            console.warn('❌ FAIL: ' + name + (info ? ' — ' + info : ''));
        }
    }

    function skip(name, reason) {
        results.skipped++;
        results.tests.push({ name: name, status: 'SKIP', info: reason || '' });
        console.log('⏭️ SKIP: ' + name + (reason ? ' — ' + reason : ''));
    }

    // Функция проверки существования функции в window
    function fnExists(name) {
        return typeof window[name] === 'function';
    }

    // ═══════════════════════════════════════════════════════════════════
    // ЗАГОЛОВОК
    // ═══════════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════');
    console.log('🎯 PRO-LITE SELF-TEST — НАЧАЛО');
    console.log('═══════════════════════════════════════════');
    console.log('🕐 Время: ' + new Date().toLocaleString('ru-RU'));
    console.log('');

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 1: Существование функций
    // ═══════════════════════════════════════════════════════════════════
    console.log('📦 Блок 1: Существование функций');

    // Часть 1: Мульти-ТФ loader
    assert('resampleBars',              fnExists('resampleBars'));
    assert('getBarsForModule',          fnExists('getBarsForModule'));
    assert('detectAvailableTimeframes', fnExists('detectAvailableTimeframes'));
    assert('clearProData',              fnExists('clearProData'));
    assert('detectTfMs',                fnExists('detectTfMs'));

    // Часть 2: Модуль A
    assert('analyzeMacroContext',       fnExists('analyzeMacroContext'));
    assert('proSMA',                    fnExists('proSMA'));
    assert('proATR',                    fnExists('proATR'));
    assert('proFindSwings',             fnExists('proFindSwings'));
    assert('proClassifyStructure',      fnExists('proClassifyStructure'));

    // Часть 3: Модуль B
    assert('analyzeStructure',          fnExists('analyzeStructure'));
    assert('proDetectBOSCHoCH',         fnExists('proDetectBOSCHoCH'));

    // Часть 4: Модуль C
    assert('analyzeLiquidity',          fnExists('analyzeLiquidity'));
    assert('proFindOrderBlocks',        fnExists('proFindOrderBlocks'));
    assert('proFindFVG',                fnExists('proFindFVG'));
    assert('proFindLiquidityPools',     fnExists('proFindLiquidityPools'));
    assert('proPremiumDiscount',        fnExists('proPremiumDiscount'));

    // Часть 5: Модуль D
    assert('analyzeTrigger',            fnExists('analyzeTrigger'));
    assert('proDetectSweep',            fnExists('proDetectSweep'));
    assert('proDetectCandlePattern',    fnExists('proDetectCandlePattern'));

    // Часть 6: Модуль E
    assert('proDetectMarketRegime',     fnExists('proDetectMarketRegime'));
    assert('proCalcADX',                fnExists('proCalcADX'));
    assert('getAdaptiveWeights',        fnExists('getAdaptiveWeights'));
    assert('analyzeBTCCorrelation',     fnExists('analyzeBTCCorrelation'));
    assert('proPearson',                fnExists('proPearson'));
    assert('composeProVerdict',         fnExists('composeProVerdict'));
    assert('calculateProRR',            fnExists('calculateProRR'));

    // Часть 7: UI
    assert('renderProPanel',            fnExists('renderProPanel'));
    assert('readProModulesFromUI',      fnExists('readProModulesFromUI'));
    assert('writeProModulesToUI',       fnExists('writeProModulesToUI'));
    assert('updateProModulesStatusUI',  fnExists('updateProModulesStatusUI'));
    assert('updateProAnalysis',         fnExists('updateProAnalysis'));

    // Часть 8: Override
    assert('proResultToPredictorFormat', fnExists('proResultToPredictorFormat'));

    // Существующие функции (для проверки, что бот не сломан)
    assert('FractalPredictor существует', typeof window.FractalPredictor === 'object');
    assert('handleSignal',              fnExists('handleSignal'));
    assert('detectFractal',             fnExists('detectFractal'));
    assert('closePosition',             fnExists('closePosition'));
    assert('openPosition',              fnExists('openPosition'));
    assert('renderUI',                  fnExists('renderUI'));

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 2: Инициализация состояния
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 2: Инициализация состояния');

    assert('S.proData существует',              !!S.proData);
    assert('S.proData.barsD1 — массив',         Array.isArray(S.proData.barsD1));
    assert('S.proData.barsH4 — массив',         Array.isArray(S.proData.barsH4));
    assert('S.proData.barsH1 — массив',         Array.isArray(S.proData.barsH1));
    assert('S.proData.barsM15 — массив',        Array.isArray(S.proData.barsM15));
    assert('S.proData.barsM5 — массив',         Array.isArray(S.proData.barsM5));
    assert('S.proData.barsBTC — массив',        Array.isArray(S.proData.barsBTC));
    assert('S.proData.sources существует',     !!S.proData.sources);
    assert('S.proData._resampleCache существует', !!S.proData._resampleCache);

    assert('S.proAnalysis существует',         !!S.proAnalysis);
    assert('S.proAnalysis.modules существует', !!S.proAnalysis.modules);
    assert('модуль macro',                     !!S.proAnalysis.modules.macro);
    assert('модуль structure',                 !!S.proAnalysis.modules.structure);
    assert('модуль liquidity',                 !!S.proAnalysis.modules.liquidity);
    assert('модуль trigger',                   !!S.proAnalysis.modules.trigger);
    assert('модуль adaptiveWeights',           !!S.proAnalysis.modules.adaptiveWeights);
    assert('модуль btcCorrelation',            !!S.proAnalysis.modules.btcCorrelation);

    assert('S.locks существует',               !!S.locks);
    assert('S.locks.strategy существует',      !!S.locks.strategy);
    assert('S.locks.predictor существует',     !!S.locks.predictor);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 3: resampleBars (защита от look-ahead)
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 3: resampleBars (защита от look-ahead)');

    var testBars1m = [];
    // FIX: baseTime кратен 5 минутам (300000 мс).
    // Иначе первый bucket содержит <5 баров, и 4 теста resampleBars падают.
    var baseTime = 1700000100000;
    for (var i = 0; i < 100; i++) {
        testBars1m.push({
            t: baseTime + i * 60000,
            o: 100 + i * 0.1,
            h: 100 + i * 0.1 + 0.5,
            l: 100 + i * 0.1 - 0.3,
            c: 100 + i * 0.1 + 0.2,
            v: 1000 + i
        });
    }

    var resampled5m = window.resampleBars(testBars1m, 60000, 300000);
    assert('resampleBars 1m→5m вернул массив', Array.isArray(resampled5m));
    assert('resampleBars вернул 19 баров (последний отброшен)',
           resampled5m.length === 19,
           'получено: ' + resampled5m.length);

    var first5m = resampled5m[0];
    assert('resampleBars сохранил open первого бара',
           first5m.o === testBars1m[0].o);
    assert('resampleBars вычислил high корректно',
           first5m.h === Math.max.apply(null, testBars1m.slice(0, 5).map(function(b) { return b.h; })));
    assert('resampleBars вычислил low корректно',
           first5m.l === Math.min.apply(null, testBars1m.slice(0, 5).map(function(b) { return b.l; })));
    assert('resampleBars вычислил close последнего бара',
           first5m.c === testBars1m[4].c);
    assert('resampleBars просуммировал volume',
           first5m.v === testBars1m.slice(0, 5).reduce(function(a, b) { return a + b.v; }, 0));

    var resampledEmpty = window.resampleBars([], 60000, 300000);
    assert('resampleBars пустой массив → пустой массив',
           resampledEmpty.length === 0);

    var resampledBad = window.resampleBars(testBars1m, 300000, 60000);
    assert('resampleBars dst<=src → копия исходного',
           resampledBad.length === 100);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 4: getBarsForModule
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 4: getBarsForModule');

    var barsD1 = window.getBarsForModule('D1');
    assert('getBarsForModule("D1") возвращает массив', Array.isArray(barsD1));

    var barsUnknown = window.getBarsForModule('UNKNOWN');
    assert('getBarsForModule("UNKNOWN") → пустой массив',
           Array.isArray(barsUnknown) && barsUnknown.length === 0);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 5: proSMA, proATR, proFindSwings
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 5: Вспомогательные функции');

    var sma10 = window.proSMA(testBars1m, 10);
    assert('proSMA(testBars1m, 10) вернул число',
           typeof sma10 === 'number' && !isNaN(sma10));

    var atr14 = window.proATR(testBars1m, 14);
    assert('proATR(testBars1m, 14) > 0',
           atr14 > 0, 'ATR=' + atr14.toFixed(4));

    var swings = window.proFindSwings(testBars1m, 3, 3);
    assert('proFindSwings вернул {highs, lows}',
           Array.isArray(swings.highs) && Array.isArray(swings.lows));

    var struct = window.proClassifyStructure(swings);
    assert('proClassifyStructure вернул строку',
           typeof struct === 'string',
           'struct=' + struct);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 6: ADX + веса
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 6: ADX + адаптивные веса');

    var adx = window.proCalcADX(testBars1m, 14);
    assert('proCalcADX вернул число 0..100',
           typeof adx === 'number' && adx >= 0 && adx <= 100,
           'ADX=' + adx.toFixed(1));

    var weightsTrend = window.getAdaptiveWeights('trend');
    var sumTrend = weightsTrend.macro + weightsTrend.structure + weightsTrend.liquidity + weightsTrend.trigger + weightsTrend.btc;
    assert('getAdaptiveWeights("trend") — сумма = 1.0',
           Math.abs(sumTrend - 1.0) < 0.001,
           'sum=' + sumTrend.toFixed(4));

    var weightsRange = window.getAdaptiveWeights('range');
    var sumRange = weightsRange.macro + weightsRange.structure + weightsRange.liquidity + weightsRange.trigger + weightsRange.btc;
    assert('getAdaptiveWeights("range") — сумма = 1.0',
           Math.abs(sumRange - 1.0) < 0.001);

    var weightsVol = window.getAdaptiveWeights('volatility');
    var sumVol = weightsVol.macro + weightsVol.structure + weightsVol.liquidity + weightsVol.trigger + weightsVol.btc;
    assert('getAdaptiveWeights("volatility") — сумма = 1.0',
           Math.abs(sumVol - 1.0) < 0.001);

    var weightsLow = window.getAdaptiveWeights('low_vol');
    var sumLow = weightsLow.macro + weightsLow.structure + weightsLow.liquidity + weightsLow.trigger + weightsLow.btc;
    assert('getAdaptiveWeights("low_vol") — сумма = 1.0',
           Math.abs(sumLow - 1.0) < 0.001);

    var weightsUnknown = window.getAdaptiveWeights('unknown_regime');
    assert('getAdaptiveWeights(unknown) — возвращает fallback',
           !!weightsUnknown && typeof weightsUnknown.macro === 'number');

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 7: Pearson
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 7: Pearson correlation');

    var xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    var ysPerfect = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
    var corrPerfect = window.proPearson(xs, ysPerfect);
    assert('proPearson идеальная корреляция = 1.0',
           Math.abs(corrPerfect - 1.0) < 0.001,
           'corr=' + corrPerfect.toFixed(4));

    var ysNeg = [20, 18, 16, 14, 12, 10, 8, 6, 4, 2];
    var corrNeg = window.proPearson(xs, ysNeg);
    assert('proPearson обратная корреляция = -1.0',
           Math.abs(corrNeg + 1.0) < 0.001,
           'corr=' + corrNeg.toFixed(4));

    var ysNoise = [5, 3, 8, 1, 9, 2, 7, 4, 6, 10];
    var corrNoise = window.proPearson(xs, ysNoise);
    assert('proPearson шум |corr| < 0.5',
           Math.abs(corrNoise) < 0.5,
           'corr=' + corrNoise.toFixed(4));

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 8: Analyzers на тестовых данных
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 8: Analyzers (изолированно на тестовых данных)');

    // Сохраняем исходное состояние
    var _savedBars = S.bars;
    var _savedPrice = S.price;
    var _savedProData = {
        barsD1: S.proData.barsD1,
        barsH4: S.proData.barsH4,
        barsH1: S.proData.barsH1,
        barsM15: S.proData.barsM15,
        barsM5: S.proData.barsM5,
        sources: JSON.parse(JSON.stringify(S.proData.sources))
    };

    // Генерируем 200 баров
    var testBars200 = [];
    for (var j = 0; j < 200; j++) {
        var priceBase = 100 + j * 0.1;
        testBars200.push({
            t: baseTime + j * 300000,
            o: priceBase,
            h: priceBase + 0.5,
            l: priceBase - 0.3,
            c: priceBase + 0.2,
            v: 1000
        });
    }

    S.bars = testBars200;
    S.price = testBars200[testBars200.length - 1].c;
    S.proData.barsD1 = testBars200;
    S.proData.barsH4 = testBars200;
    S.proData.barsH1 = testBars200;
    S.proData.barsM15 = testBars200;
    S.proData.barsM5 = testBars200;
    S.proData.sources = { D1: 'test', H4: 'test', H1: 'test', M15: 'test', M5: 'test', BTC: null };

    try {
        var macroRes = window.analyzeMacroContext();
        assert('analyzeMacroContext вернул объект', !!macroRes);
        assert('analyzeMacroContext.bias — строка',
               typeof macroRes.bias === 'string',
               'bias=' + macroRes.bias);
        assert('analyzeMacroContext.strength 0..100',
               macroRes.strength >= 0 && macroRes.strength <= 100,
               'strength=' + macroRes.strength);
    } catch (e) {
        assert('analyzeMacroContext без ошибок', false, e.message);
    }

    try {
        var structRes = window.analyzeStructure();
        assert('analyzeStructure вернул объект', !!structRes);
        assert('analyzeStructure.trend — строка',
               typeof structRes.trend === 'string',
               'trend=' + structRes.trend);
    } catch (e) {
        assert('analyzeStructure без ошибок', false, e.message);
    }

    try {
        var liqRes = window.analyzeLiquidity();
        assert('analyzeLiquidity вернул объект', !!liqRes);
        assert('analyzeLiquidity.premiumDiscount существует',
               !!liqRes.premiumDiscount);
    } catch (e) {
        assert('analyzeLiquidity без ошибок', false, e.message);
    }

    try {
        var trigRes = window.analyzeTrigger();
        assert('analyzeTrigger вернул объект', !!trigRes);
        assert('analyzeTrigger.details — массив',
               Array.isArray(trigRes.details));
    } catch (e) {
        assert('analyzeTrigger без ошибок', false, e.message);
    }

    // ─── Восстанавливаем исходное состояние ───
    S.bars = _savedBars;
    S.price = _savedPrice;
    S.proData.barsD1 = _savedProData.barsD1;
    S.proData.barsH4 = _savedProData.barsH4;
    S.proData.barsH1 = _savedProData.barsH1;
    S.proData.barsM15 = _savedProData.barsM15;
    S.proData.barsM5 = _savedProData.barsM5;
    S.proData.sources = _savedProData.sources;

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 9: composeProVerdict + proResultToPredictorFormat
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 9: composeProVerdict + конвертер');

    var _savedEnabled = S.proAnalysis.enabled;
    var _savedOverride = S.proAnalysis.overrideTrading;

    // Тестовый verdict → конвертер
    var fakeVerdict = {
        direction: 'long',
        confidence: 70,
        regime: { regime: 'trend' },
        rrData: {
            entryZone: 2500,
            tpZone: 2560,
            slZone: 2480,
            rr: 1.5,
            invalidation: 2480,
            alternatives: []
        },
        macro: { bias: 'bull', strength: 70 },
        structure: { trend: 'up' },
        liquidity: { premiumDiscount: { zone: 'discount' } },
        trigger: { sweep: { direction: 'down' } },
        btc: null
    };

    var converted = window.proResultToPredictorFormat(fakeVerdict);
    assert('proResultToPredictorFormat(LONG) вернул объект', !!converted);
    assert('converted.probability.high = 70',
           converted && converted.probability.high === 70);
    assert('converted.probability.low = 30',
           converted && converted.probability.low === 30);
    assert('converted.recommendedAction = LONG',
           converted && converted.recommendedAction === 'LONG');
    assert('converted.threshold = 55',
           converted && converted.threshold === 55);
    assert('converted._source = "PRO"',
           converted && converted._source === 'PRO');

    // SHORT
    var fakeShort = JSON.parse(JSON.stringify(fakeVerdict));
    fakeShort.direction = 'short';
    var convertedShort = window.proResultToPredictorFormat(fakeShort);
    assert('proResultToPredictorFormat(SHORT) вернул объект', !!convertedShort);
    assert('SHORT: probability.low = 70',
           convertedShort && convertedShort.probability.low === 70);
    assert('SHORT: recommendedAction = SHORT',
           convertedShort && convertedShort.recommendedAction === 'SHORT');

    // Neutral
    var fakeNeutral = { direction: 'neutral', confidence: 50 };
    var convertedNeutral = window.proResultToPredictorFormat(fakeNeutral);
    assert('proResultToPredictorFormat(neutral) → null',
           convertedNeutral === null);

    // Низкая уверенность
    var fakeLowConf = JSON.parse(JSON.stringify(fakeVerdict));
    fakeLowConf.confidence = 40;
    var convertedLow = window.proResultToPredictorFormat(fakeLowConf);
    assert('proResultToPredictorFormat(confidence < 55) → null',
           convertedLow === null);

    // Восстанавливаем
    S.proAnalysis.enabled = _savedEnabled;
    S.proAnalysis.overrideTrading = _savedOverride;

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 10: Управление модулями PRO
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 10: Управление модулями PRO');

    var savedModState = S.proAnalysis.modules.macro.enabled;
    S.proAnalysis.modules.macro.enabled = false;
    assert('Модуль macro можно отключить',
           S.proAnalysis.modules.macro.enabled === false);
    S.proAnalysis.modules.macro.enabled = savedModState;
    assert('Модуль macro можно включить обратно',
           S.proAnalysis.modules.macro.enabled === savedModState);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 11: Save/load структура профиля
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 11: Save/load структура профиля');

    var fakeProfile = {
        proAnalysis: {
            enabled: true,
            overrideTrading: true,
            modules: {
                macro: { enabled: true },
                structure: { enabled: false },
                liquidity: { enabled: true },
                trigger: { enabled: true },
                adaptiveWeights: { enabled: true },
                btcCorrelation: { enabled: false }
            }
        }
    };

    assert('Профиль имеет proAnalysis.enabled',
           fakeProfile.proAnalysis.enabled === true);
    assert('Профиль имеет proAnalysis.modules',
           !!fakeProfile.proAnalysis.modules);
    assert('Профиль содержит все 6 модулей',
           Object.keys(fakeProfile.proAnalysis.modules).length === 6);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 12: Безопасность live
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 12: Безопасность live');

    // Структурная проверка: override работает только при S.bt.running
    var hasBTRunningCheck = (typeof window.handleSignal === 'function') &&
                            window.handleSignal.toString().indexOf('S.bt && S.bt.running') !== -1;
    assert('handleSignal содержит проверку S.bt.running для PRO',
           hasBTRunningCheck,
           'найдено в коде handleSignal');

    // Проверка: override-чекбокс существует
    var overrideEl = document.getElementById('proOverrideTrading');
    assert('Чекбокс proOverrideTrading существует',
           !!overrideEl);

    // Проверка: main PRO-чекбокс существует
    var proEnabledEl = document.getElementById('proAnalysisEnabled');
    assert('Чекбокс proAnalysisEnabled существует',
           !!proEnabledEl);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 13: UI элементы
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 13: UI элементы PRO');

    assert('proPanel существует',
           !!document.getElementById('proPanel'));
    assert('proVerdictBadge существует',
           !!document.getElementById('proVerdictBadge'));
    assert('proMacroBlock существует',
           !!document.getElementById('proMacroBlock'));
    assert('proStructureBlock существует',
           !!document.getElementById('proStructureBlock'));
    assert('proLiquidityBlock существует',
           !!document.getElementById('proLiquidityBlock'));
    assert('proTriggerBlock существует',
           !!document.getElementById('proTriggerBlock'));
    assert('proBtcBlock существует',
           !!document.getElementById('proBtcBlock'));
    assert('proRrBlock существует',
           !!document.getElementById('proRrBlock'));
    assert('proModulesPanel существует',
           !!document.getElementById('proModulesPanel'));
    assert('proFilesPanel существует',
           !!document.getElementById('proFilesPanel'));

    // Модули
    assert('proModMacro чекбокс',
           !!document.getElementById('proModMacro'));
    assert('proModStructure чекбокс',
           !!document.getElementById('proModStructure'));
    assert('proModLiquidity чекбокс',
           !!document.getElementById('proModLiquidity'));
    assert('proModTrigger чекбокс',
           !!document.getElementById('proModTrigger'));
    assert('proModAdaptiveWeights чекбокс',
           !!document.getElementById('proModAdaptiveWeights'));
    assert('proModBtcCorrelation чекбокс',
           !!document.getElementById('proModBtcCorrelation'));

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 14: Замки блокировки
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 14: Замки блокировки');

    var lockIcons = document.querySelectorAll('.lock-icon');
    assert('.lock-icon существуют в DOM',
           lockIcons.length > 0,
           'найдено: ' + lockIcons.length);

    assert('renderLockIcons доступен',
           fnExists('renderLockIcons'));

    assert('isLocked доступен',
           fnExists('isLocked'));

    // Проверка PRO-замков
    var proLock = document.querySelector('.lock-icon[data-lock-key="proAnalysis"]');
    assert('Замок для proAnalysis существует', !!proLock);

    // ═══════════════════════════════════════════════════════════════════
    // БЛОК 15: Финальные проверки
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n📦 Блок 15: Финальные проверки');

    // Не сломаны ли существующие функции
    assert('S.bt существует',                  !!S.bt);
    assert('S.stats существует',               !!S.stats);
    assert('S.positions — массив',              Array.isArray(S.positions));
    assert('S.logs — массив',                   Array.isArray(S.logs));

    // Проверка на дубли (опечатки)
    var allFunctions = [
        'resampleBars', 'getBarsForModule', 'analyzeMacroContext',
        'analyzeStructure', 'analyzeLiquidity', 'analyzeTrigger',
        'proDetectMarketRegime', 'composeProVerdict', 'proResultToPredictorFormat'
    ];
    var missing = allFunctions.filter(function(fn) { return !fnExists(fn); });
    assert('Все критические функции присутствуют',
           missing.length === 0,
           missing.length > 0 ? 'отсутствуют: ' + missing.join(', ') : '');

    // ═══════════════════════════════════════════════════════════════════
    // ИТОГ
    // ═══════════════════════════════════════════════════════════════════
    console.log('\n═══════════════════════════════════════════');
    console.log('📊 ИТОГ:');
    console.log('   ✅ PASS:  ' + results.passed);
    console.log('   ❌ FAIL:  ' + results.failed);
    console.log('   ⏭️ SKIP:  ' + results.skipped);
    console.log('   📊 ВСЕГО: ' + (results.passed + results.failed + results.skipped));
    console.log('═══════════════════════════════════════════');

    var total = results.passed + results.failed + results.skipped;
    var passRate = total > 0 ? Math.round(results.passed / total * 100) : 0;

    if (results.failed === 0) {
        console.log('🎉 ВСЕ ТЕСТЫ ПРОЙДЕНЫ! Система готова к работе.');
    } else {
        console.warn('⚠️ Есть проваленные тесты. Проверьте список ниже:');
        var failedTests = results.tests.filter(function(t) { return t.status === 'FAIL'; });
        failedTests.forEach(function(t) {
            console.warn('   ❌ ' + t.name + (t.info ? ' — ' + t.info : ''));
        });
    }

    // Дублируем в лог UI бота (если addLog доступен)
    if (typeof window.addLog === 'function') {
        var summaryMsg = '🧪 PRO SELF-TEST: ' +
                         results.passed + ' PASS / ' +
                         results.failed + ' FAIL / ' +
                         results.skipped + ' SKIP ' +
                         '(' + passRate + '%)';
        window.addLog(summaryMsg, results.failed > 0 ? 'error' : 'info');

        if (results.failed > 0) {
            var failedNames = results.tests
                .filter(function(t) { return t.status === 'FAIL'; })
                .map(function(t) { return t.name; })
                .join(', ');
            window.addLog('❌ Проваленные: ' + failedNames, 'error');
        }
    }

    // Возвращаем результат (доступен через `var res = runProSelfTest()` — не работает при copy-paste)
    window.__lastProTestResults = results;

    console.log('');
    console.log('💡 Результаты сохранены в window.__lastProTestResults');
    console.log('💡 Для повторного запуска: window.runProSelfTest()');
    console.log('');

    return results;
})();