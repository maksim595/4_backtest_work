/* ============================================================================
 * 📊 ANALYZE-PACK v1.0 — Анализ результатов __OPT.run()
 * ----------------------------------------------------------------------------
 * Назначение:
 *   Парсит __OPT.result, выводит только осмысленные данные:
 *     - комбинации, прошедшие WF
 *     - распределение по группам
 *     - сводную статистику по модулям
 *     - автоматические выводы о наличии/отсутствии сигнала
 *
 * Быстрый старт:
 *   __AN.help()                       — справка
 *   __AN.all()                        — полный анализ
 *   __AN.passed()                     — только прошедшие WF
 *   __AN.groups()                     — распределение по группам
 *   __AN.summary()                    — сводка по модулям
 *   __AN.top('pnl', 20)               — топ-20 по P&L
 *   __AN.top('pnlDD', 20)             — топ-20 по P&L/DD
 *   __AN.top('scoreWF', 20)           — топ-20 по ScoreWF
 *   __AN.exportJSON()                 — скачать отчёт в JSON
 *   __AN.exportCSV()                  — скачать CSV со всеми комбинациями
 *
 * Требования:
 *   - Загружен optimus-pack.js
 *   - Выполнен __OPT.run(...) — есть __OPT.result
 * ========================================================================== */
(function () {
    'use strict';

    const PREFIX = '[AN]';
    const VERSION = '1.0';

    // ─── УТИЛИТЫ ────────────────────────────────────────────────────────
    function getResult() {
        if (!window.__OPT || !window.__OPT.result) {
            console.error(PREFIX + ' ❌ Нет __OPT.result. Запусти __OPT.run(...) сначала.');
            return null;
        }
        return window.__OPT.result;
    }

    // Извлекает все комбинации из всех модулей
    function getAllCombos() {
        const r = getResult();
        if (!r) return [];

        const all = [];
        Object.keys(r.modules || {}).forEach(modName => {
            const mod = r.modules[modName];
            const combos = mod && mod.report && Array.isArray(mod.report.combos)
                ? mod.report.combos
                : [];
            combos.forEach(c => {
                all.push({
                    module: modName,
                    combo: c.combo,
                    trades: c.trades,
                    win: c.win,
                    loss: c.loss,
                    winRate: c.winRate,
                    pnl: c.pnl,
                    maxDD: c.maxDD,
                    pnlDD: c.pnlDD,
                    maxRiskReached: c.maxRiskReached,
                    inverted: c.inverted,
                    risk: c.risk,
                    _wf: c._wf || null,
                    _scoreWF: c._scoreWF || null
                });
            });
        });
        return all;
    }

    // Фильтр: прошли ли WF
    function isPassed(combo) {
        return combo._wf && combo._wf.passed === true;
    }

    // ─── API: SUMMARY ───────────────────────────────────────────────────
    function summary() {
        const r = getResult();
        if (!r) return;

        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  📊 СВОДКА ПО МОДУЛЯМ');
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  Файл: ' + (window.__S && window.__S.bt ? window.__S.bt.fileName || '—' : '—'));
        console.log(PREFIX + '  Баров: ' + (window.__S && window.__S.bt && window.__S.bt.fullData
            ? window.__S.bt.fullData.length : '—'));
        console.log(PREFIX + '  Депозит: $' + r.deposit + ' | Риск: ' + r.risk + '% | Комиссия: ' +
                    (r.commission * 100).toFixed(3) + '%');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Модуль                | Комбо | Валид | Приб. | WF passed | Лучший P&L | Лучший ScoreWF');
        console.log(PREFIX + '  ──────────────────────┼───────┼───────┼───────┼───────────┼────────────┼───────────────');

        Object.keys(r.modules).forEach(modName => {
            const mod = r.modules[modName];
            const rep = mod.report || {};
            const combos = rep.combos || [];
            const valid = rep.valid || [];
            const profitable = rep.profitable || [];
            const passed = combos.filter(isPassed);
            const bestPnl = combos.length > 0
                ? Math.max.apply(null, combos.map(c => c.pnl))
                : 0;
            const bestScoreWF = combos.filter(c => c._scoreWF !== null && c._scoreWF !== undefined).length > 0
                ? Math.max.apply(null, combos.map(c => c._scoreWF || -Infinity))
                : 0;
            const bestPnlStr = (bestPnl >= 0 ? '+' : '') + bestPnl.toFixed(2) + '$';
            const bestScoreWFStr = isFinite(bestScoreWF) ? bestScoreWF.toFixed(2) : '—';

            console.log(PREFIX + '  ' + modName.padEnd(22) +
                        '| ' + String(combos.length).padStart(5) +
                        ' | ' + String(valid.length).padStart(5) +
                        ' | ' + String(profitable.length).padStart(5) +
                        ' | ' + String(passed.length).padStart(9) +
                        ' | ' + bestPnlStr.padStart(10) +
                        ' | ' + bestScoreWFStr.padStart(13));
        });
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
    }

    // ─── API: PASSED ────────────────────────────────────────────────────
    function passed(filterMod) {
        const all = getAllCombos();
        let filtered = all.filter(isPassed);
        if (filterMod) {
            filtered = filtered.filter(c => c.module === filterMod);
        }

        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  ✅ КОМБИНАЦИИ, ПРОШЕДШИЕ WF: ' + filtered.length);
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');

        if (filtered.length === 0) {
            console.log(PREFIX + '  ⚠️ Ни одна комбинация не прошла WF.');
            console.log(PREFIX + '     Это означает: на данных нет устойчивой закономерности.');
            console.log(PREFIX + '     Рекомендация: расширить датасет или сменить стратегию.');
            return;
        }

        // Сортировка по _scoreWF
        filtered.sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0));

        filtered.forEach((c, i) => {
            const cmb = c.combo;
            const wf = c._wf;
            const inv = c.inverted ? ' [INV]' : '';
            console.log(PREFIX + '  ' + (i + 1) + '. [' + c.module + '] ' +
                        cmb.strategy + ' L' + cmb.fractalL + ' bs' + cmb.backstep + inv);
            console.log(PREFIX + '      P&L=' + c.pnl.toFixed(2) + '$ | DD=' + c.maxDD.toFixed(2) +
                        '$ | P&L/DD=' + c.pnlDD.toFixed(2) + ' | ' + c.trades + 'сд WR=' +
                        (c.winRate * 100).toFixed(1) + '%');
            console.log(PREFIX + '      WF: Pass=' + wf.passCount + '/' + wf.totalSplits +
                        ' | median=' + wf.medianTestPnl.toFixed(2) + '$' +
                        ' | mean=' + wf.meanTestPnl.toFixed(2) + '$' +
                        ' | worst=' + (wf.worstTestPnl === Infinity ? '—' : wf.worstTestPnl.toFixed(2) + '$') +
                        ' | stabScore=' + wf.stabilityScore.toFixed(2) +
                        ' | ScoreWF=' + c._scoreWF.toFixed(2));
            console.log(PREFIX + '      TP=' + cmb.tp + '% SL=' + cmb.sl + '% ' +
                        'timer=' + (cmb.holdBars || '—') +
                        ' MM=' + cmb.multiMode +
                        (cmb.steps !== 0 ? ' st=' + cmb.steps + ' ml=' + cmb.multiplier : ''));
        });
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
    }

    // ─── API: GROUPS ────────────────────────────────────────────────────
    function groups(criterion) {
        const all = getAllCombos();
        if (all.length === 0) {
            console.log(PREFIX + ' Нет комбинаций в __OPT.result');
            return;
        }

        const crit = criterion || 'pnl';   // 'pnl' | 'pnlDD' | 'scoreWF'

        // Группировка по strategy + L + bs
        const groups = {};
        all.forEach(c => {
            const cmb = c.combo;
            const key = cmb.strategy + ' L' + cmb.fractalL + ' bs' + cmb.backstep;
            if (!groups[key]) {
                groups[key] = {
                    total: 0,
                    profitable: 0,
                    passed: 0,
                    sumPnl: 0,
                    sumPnlDD: 0,
                    sumScoreWF: 0,
                    bestPnl: -Infinity,
                    bestCombo: null
                };
            }
            const g = groups[key];
            g.total++;
            if (c.pnl > 0 && c.trades >= 5) g.profitable++;
            if (isPassed(c)) g.passed++;
            g.sumPnl += c.pnl;
            g.sumPnlDD += c.pnlDD;
            g.sumScoreWF += (c._scoreWF || 0);
            if (c.pnl > g.bestPnl) {
                g.bestPnl = c.pnl;
                g.bestCombo = c;
            }
        });

        // Сортировка групп по критерию
        const sorted = Object.keys(groups).map(k => {
            const g = groups[k];
            return {
                key: k,
                total: g.total,
                profitable: g.profitable,
                passed: g.passed,
                avgPnl: g.sumPnl / g.total,
                avgPnlDD: g.sumPnlDD / g.total,
                avgScoreWF: g.sumScoreWF / g.total,
                bestPnl: g.bestPnl,
                passRatio: g.passed / g.total
            };
        });

        if (crit === 'pnl') sorted.sort((a, b) => b.avgPnl - a.avgPnl);
        else if (crit === 'pnlDD') sorted.sort((a, b) => b.avgPnlDD - a.avgPnlDD);
        else if (crit === 'scoreWF') sorted.sort((a, b) => b.avgScoreWF - a.avgScoreWF);
        else if (crit === 'passRatio') sorted.sort((a, b) => b.passRatio - a.passRatio);

        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  📊 РАСПРЕДЕЛЕНИЕ ПО ГРУППАМ (сортировка: ' + crit + ')');
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  Группа                  | Комбо | Приб. | WF | avgP&L | avgP&L/DD | bestP&L');
        console.log(PREFIX + '  ────────────────────────┼───────┼───────┼────┼────────┼───────────┼────────');

        sorted.forEach(g => {
            console.log(PREFIX + '  ' + g.key.padEnd(22) +
                        ' | ' + String(g.total).padStart(5) +
                        ' | ' + String(g.profitable).padStart(5) +
                        ' | ' + String(g.passed).padStart(2) +
                        ' | ' + (g.avgPnl >= 0 ? '+' : '') + g.avgPnl.toFixed(2).padStart(6) +
                        ' | ' + g.avgPnlDD.toFixed(2).padStart(9) +
                        ' | ' + (g.bestPnl >= 0 ? '+' : '') + g.bestPnl.toFixed(2).padStart(7));
        });
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
    }

    // ─── API: TOP ───────────────────────────────────────────────────────
    function top(criterion, n) {
        const all = getAllCombos();
        if (all.length === 0) {
            console.log(PREFIX + ' Нет комбинаций');
            return;
        }

        const topN = n || 20;
        const crit = criterion || 'pnl';
        let sorted;

        if (crit === 'pnl') {
            sorted = all.slice().sort((a, b) => b.pnl - a.pnl);
        } else if (crit === 'pnlDD') {
            sorted = all.slice().sort((a, b) => b.pnlDD - a.pnlDD);
        } else if (crit === 'scoreWF') {
            sorted = all.filter(c => c._scoreWF !== null).slice().sort((a, b) => b._scoreWF - a._scoreWF);
        } else if (crit === 'winRate') {
            sorted = all.filter(c => c.trades >= 10).slice().sort((a, b) => b.winRate - a.winRate);
        } else if (crit === 'passed') {
            sorted = all.filter(isPassed).slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0));
        } else {
            sorted = all.slice().sort((a, b) => b.pnl - a.pnl);
        }

        const top_list = sorted.slice(0, topN);
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
        console.log(PREFIX + '  🏆 ТОП-' + topN + ' ПО ' + crit.toUpperCase());
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');

        top_list.forEach((c, i) => {
            const cmb = c.combo;
            const inv = c.inverted ? ' [INV]' : '';
            const passed = c._wf && c._wf.passed ? '✅' : '  ';
            console.log(PREFIX + '  ' + (i + 1).toString().padStart(3) + '. ' + passed +
                        '[' + c.module.substring(0, 12).padEnd(12) + '] ' +
                        cmb.strategy + ' L' + cmb.fractalL + ' bs' + cmb.backstep + inv +
                        ' | P&L=' + (c.pnl >= 0 ? '+' : '') + c.pnl.toFixed(2) + '$' +
                        ' DD=' + c.maxDD.toFixed(2) + '$' +
                        ' P&L/DD=' + c.pnlDD.toFixed(2) +
                        ' | ' + c.trades + 'сд WR=' + (c.winRate * 100).toFixed(1) + '%' +
                        (c._scoreWF !== null ? ' | ScoreWF=' + c._scoreWF.toFixed(2) : ''));
        });
        console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
    }

    // ─── API: ALL — полный анализ ───────────────────────────────────────
    function all() {
        summary();
        console.log('');
        passed();
        console.log('');
        groups('passRatio');
        console.log('');
        top('scoreWF', 10);
    }

    // ─── ЭКСПОРТ JSON ───────────────────────────────────────────────────
    function exportJSON() {
        const r = getResult();
        if (!r) return;

        const all = getAllCombos();
        const passedCombos = all.filter(isPassed);

        const report = {
            meta: {
                exportedAt: new Date().toISOString(),
                version: VERSION,
                file: window.__S && window.__S.bt ? window.__S.bt.fileName : null,
                bars: window.__S && window.__S.bt && window.__S.bt.fullData
                    ? window.__S.bt.fullData.length : 0
            },
            config: {
                deposit: r.deposit,
                risk: r.risk,
                commission: r.commission
            },
            modules: {},
            passedCount: passedCombos.length,
            passedCombos: passedCombos
        };

        Object.keys(r.modules || {}).forEach(modName => {
            const mod = r.modules[modName];
            const rep = mod.report || {};
            report.modules[modName] = {
                combosCount: (rep.combos || []).length,
                validCount: (rep.valid || []).length,
                profitableCount: (rep.profitable || []).length,
                passedCount: (rep.combos || []).filter(isPassed).length,
                best: rep.best || null,
                durationMs: mod.durationMs || 0
            };
        });

        const json = JSON.stringify(report, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'opt-report-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log(PREFIX + ' 💾 Отчёт сохранён в JSON');
    }

    // ─── ЭКСПОРТ CSV ────────────────────────────────────────────────────
    function exportCSV() {
        const all = getAllCombos();
        if (all.length === 0) {
            console.log(PREFIX + ' Нет данных для экспорта');
            return;
        }

        const headers = [
            'module', 'strategy', 'fractalL', 'backstep', 'multiMode', 'steps',
            'multiplier', 'tp', 'sl', 'holdBars', 'inverted',
            'trades', 'win', 'loss', 'winRate', 'pnl', 'maxDD', 'pnlDD',
            'wfPassed', 'wfPassCount', 'wfTotalSplits', 'wfMedianTestPnl',
            'wfMeanTestPnl', 'wfStabilityScore', 'scoreWF'
        ];

        const rows = [headers.join(',')];

        all.forEach(c => {
            const cmb = c.combo;
            const wf = c._wf || {};
            const row = [
                c.module,
                cmb.strategy,
                cmb.fractalL,
                cmb.backstep,
                cmb.multiMode,
                cmb.steps,
                cmb.multiplier,
                cmb.tp,
                cmb.sl,
                cmb.holdBars !== null ? cmb.holdBars : '',
                c.inverted ? 1 : 0,
                c.trades,
                c.win,
                c.loss,
                (c.winRate * 100).toFixed(2),
                c.pnl.toFixed(2),
                c.maxDD.toFixed(2),
                c.pnlDD.toFixed(2),
                isPassed(c) ? 1 : 0,
                wf.passCount || '',
                wf.totalSplits || '',
                wf.medianTestPnl !== undefined ? wf.medianTestPnl.toFixed(2) : '',
                wf.meanTestPnl !== undefined ? wf.meanTestPnl.toFixed(2) : '',
                wf.stabilityScore !== undefined ? wf.stabilityScore.toFixed(2) : '',
                c._scoreWF !== null ? c._scoreWF.toFixed(2) : ''
            ];
            rows.push(row.join(','));
        });

        const csv = rows.join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'opt-report-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log(PREFIX + ' 💾 Экспортировано ' + all.length + ' комбинаций в CSV');
    }

    // ─── HELP ───────────────────────────────────────────────────────────
    function help() {
        console.log('\n[AN] ═══════════════════════════════════════════════════════');
        console.log('[AN]  📊 ANALYZE-PACK v' + VERSION);
        console.log('[AN] ═══════════════════════════════════════════════════════');
        console.log('[AN]  Основные команды:');
        console.log('[AN]    __AN.all()                    — полный анализ');
        console.log('[AN]    __AN.summary()                — сводка по модулям');
        console.log('[AN]    __AN.passed()                 — только прошедшие WF');
        console.log('[AN]    __AN.passed("full_onlywin_v3")— для конкретного модуля');
        console.log('[AN]    __AN.groups()                 — распределение по группам');
        console.log('[AN]    __AN.groups("scoreWF")        — сортировка по ScoreWF');
        console.log('[AN]    __AN.top("pnl", 20)           — топ-20 по P&L');
        console.log('[AN]    __AN.top("pnlDD", 20)         — топ-20 по P&L/DD');
        console.log('[AN]    __AN.top("scoreWF", 20)       — топ-20 по ScoreWF');
        console.log('[AN]    __AN.top("passed", 20)        — только прошедшие WF');
        console.log('[AN]');
        console.log('[AN]  Экспорт:');
        console.log('[AN]    __AN.exportJSON()             — скачать отчёт JSON');
        console.log('[AN]    __AN.exportCSV()              — скачать все комбинации в CSV');
        console.log('[AN] ═══════════════════════════════════════════════════════\n');
    }

    // ─── ЭКСПОРТ ────────────────────────────────────────────────────────
    window.__AN = {
        version: VERSION,
        all: all,
        summary: summary,
        passed: passed,
        groups: groups,
        top: top,
        exportJSON: exportJSON,
        exportCSV: exportCSV,
        help: help,
        _internal: {
            getResult: getResult,
            getAllCombos: getAllCombos,
            isPassed: isPassed
        }
    };

    console.log('[AN] 📊 ANALYZE-PACK v' + VERSION + ' готов. Введи __AN.help()');

    // ════════════════════════════════════════════════════════════════════
    // 🔄 AUTO-WRAP: автоматический __AN.all() после __OPT.run(...)
    // ────────────────────────────────────────────────────────────────────
    // Идея: оборачиваем __OPT.run так, чтобы после её выполнения
    // автоматически вызывалась __AN.all(). Оригинальная run() сохраняется
    // и вызывается изнутри обёртки — поведение не меняется.
    //
    // Управление:
    //   __AN.autoRun.enable()         — включить авто-анализ (по умолчанию ВКЛ)
    //   __AN.autoRun.disable()        — выключить
    //   __AN.autoRun.status()         — показать текущий статус
    //   __AN.autoRun.setMode(mode)    — режим анализа
    // ════════════════════════════════════════════════════════════════════

    const AUTO_RUN_KEY = '__AN_AUTO_RUN_SETTINGS__';

    function loadAutoRunSettings() {
        try {
            const raw = localStorage.getItem(AUTO_RUN_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* ignore */ }
        return { enabled: true, mode: 'all' };
    }

    function saveAutoRunSettings(s) {
        try {
            localStorage.setItem(AUTO_RUN_KEY, JSON.stringify(s));
        } catch (e) { /* ignore */ }
    }

    const autoRunSettings = loadAutoRunSettings();

    const AUTO_RUN_MODES = {
        all:      function() { all(); },
        passed:   function() { passed(); },
        summary:  function() { summary(); },
        groups:   function() { groups('passRatio'); },
        top:      function() { top('scoreWF', 10); },
        off:      function() { /* ничего */ }
    };

    function isOptReady() {
        return typeof window.__OPT === 'object'
            && typeof window.__OPT.run === 'function';
    }

    function installAutoRun() {
        if (!isOptReady()) return false;
        if (window.__OPT.__AN_WRAPPED__) {
            console.warn(PREFIX + ' ⚠️ __OPT.run уже обёрнут — пропускаю');
            return true;
        }

        const originalRun = window.__OPT.run;

        function wrappedRun(only) {
            let result;
            try {
                result = originalRun.call(window.__OPT, only);
            } catch (e) {
                console.error(PREFIX + ' ❌ Ошибка в оригинальной __OPT.run:', e);
                return;
            }

            const runOk = result && result.ok !== false && !result.error;

            if (autoRunSettings.enabled && runOk && result && result.modules) {
                const mode = autoRunSettings.mode || 'all';
                const fn = AUTO_RUN_MODES[mode];
                if (fn) {
                    console.log('');
                    console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
                    console.log(PREFIX + '  🔄 АВТО-АНАЛИЗ (режим: ' + mode + ')');
                    console.log(PREFIX + ' ═══════════════════════════════════════════════════════');
                    try {
                        fn();
                    } catch (e) {
                        console.error(PREFIX + ' ❌ Ошибка авто-анализа:', e);
                    }
                }
            } else if (!autoRunSettings.enabled) {
                console.log(PREFIX + ' ℹ️ Авто-анализ выключен. Введи __AN.all() вручную или __AN.autoRun.enable()');
            }

            return result;
        }

        wrappedRun.__original = originalRun;
        window.__OPT.__AN_WRAPPED__ = true;
        window.__OPT.__AN_WRAPPED_AT__ = new Date().toISOString();
        window.__OPT.run = wrappedRun;

        console.log(PREFIX + ' ✅ Авто-анализ активирован (режим: ' + autoRunSettings.mode + ')');
        console.log(PREFIX + '    Управление: __AN.autoRun.help()');
        return true;
    }

    const autoRunApi = {
        enable: function() {
            autoRunSettings.enabled = true;
            saveAutoRunSettings(autoRunSettings);
            console.log(PREFIX + ' ✅ Авто-анализ ВКЛЮЧЁН (режим: ' + autoRunSettings.mode + ')');
        },
        disable: function() {
            autoRunSettings.enabled = false;
            saveAutoRunSettings(autoRunSettings);
            console.log(PREFIX + ' ⏸️ Авто-анализ ВЫКЛЮЧЕН');
        },
        setMode: function(mode) {
            if (!AUTO_RUN_MODES[mode]) {
                console.warn(PREFIX + ' ⚠️ Неизвестный режим: ' + mode);
                console.warn(PREFIX + '    Доступно: ' + Object.keys(AUTO_RUN_MODES).join(', '));
                return;
            }
            autoRunSettings.mode = mode;
            if (mode === 'off') autoRunSettings.enabled = false;
            saveAutoRunSettings(autoRunSettings);
            console.log(PREFIX + ' ✅ Режим: ' + mode + ' (enabled: ' + autoRunSettings.enabled + ')');
        },
        status: function() {
            console.log(PREFIX + ' ─── Статус авто-анализа ───');
            console.log(PREFIX + '  Enabled: ' + autoRunSettings.enabled);
            console.log(PREFIX + '  Mode:    ' + autoRunSettings.mode);
            console.log(PREFIX + '  Wrapped: ' + (window.__OPT && window.__OPT.__AN_WRAPPED__ ? '✅' : '❌'));
            console.log(PREFIX + '  Wrapped at: ' + (window.__OPT && window.__OPT.__AN_WRAPPED_AT__ || '—'));
            console.log(PREFIX + '  Доступно режимов: ' + Object.keys(AUTO_RUN_MODES).join(', '));
        },
        help: function() {
            console.log('\n[AN] ═══════════════════════════════════════════════════════');
            console.log('[AN]  🔄 AUTO-RUN — управление авто-анализом');
            console.log('[AN] ═══════════════════════════════════════════════════════');
            console.log('[AN]    __AN.autoRun.enable()          — включить');
            console.log('[AN]    __AN.autoRun.disable()         — выключить');
            console.log('[AN]    __AN.autoRun.status()          — текущий статус');
            console.log('[AN]    __AN.autoRun.setMode(mode)     — режим анализа');
            console.log('[AN]');
            console.log('[AN]  Режимы:');
            console.log('[AN]    "all"      — полный __AN.all() (default)');
            console.log('[AN]    "passed"   — только прошедшие WF');
            console.log('[AN]    "summary"  — сводка по модулям');
            console.log('[AN]    "groups"   — распределение по группам');
            console.log('[AN]    "top"      — топ-10 по ScoreWF');
            console.log('[AN]    "off"      — ничего не запускать');
            console.log('[AN] ═══════════════════════════════════════════════════════\n');
        }
    };

    window.__AN.autoRun = autoRunApi;

    installAutoRun();
})();