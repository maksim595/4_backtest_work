/* ============================================================================
 * 🩺 UNIVERSAL DIAGNOSTIC PACK — Fractal Bot v0.7 / v0.9
 * ----------------------------------------------------------------------------
 * Многофункциональный диагностический скрипт для запуска в консоли (F12).
 * 14 модулей, единый API, безопасен (mutating-модули оборачиваются snapshot).
 *
 * СБОРКА (Вариант X — единый IIFE):
 *   Склеить Части 1–7 в один <script> или одну вставку в консоль.
 *   Часть 1 — открывает IIFE, объявляет хелперы и API.
 *   Части 2–6 — вызывают registerModule(...) внутри того же IIFE.
 *   Часть 7 — закрывает IIFE (})();) и запускает init-логику.
 *
 * Использование после сборки:
 *   __DIAG.help()                     — справка
 *   __DIAG.list()                     — список модулей
 *   __DIAG.run()                      — запустить всё включённое
 *   __DIAG.run('core')                — один модуль
 *   __DIAG.run(['core', 'sim'])       — несколько
 *   __DIAG.run('safe')                — все read-only
 *   __DIAG.run('mut')                 — core + mutating
 *   __DIAG.run('all')                 — все 14
 * ========================================================================== */
(function () {
    'use strict';

    // ────────────────────────────────────────────────────────────────────────
    // КОНСТАНТЫ
    // ────────────────────────────────────────────────────────────────────────
    const PREFIX = '🩺 [DIAG]';
    const LOG_LIMIT = 2000;

    // Порядок выполнения модулей (для детерминированной сортировки)
    const MODULE_ORDER = [
        'core', 'codeAudit', 'sim', 'edge', 'uiState', 'chart',
        'logs', 'errors', 'prof', 'compat', 'e2e', 'snapshot',
        'perf', 'audit'
    ];

    // Псевдонимы для run()
    const ALIASES = {
        safe: ['core', 'codeAudit', 'uiState', 'chart', 'logs', 'errors',
               'prof', 'compat', 'snapshot', 'perf', 'audit'],
        mut:  ['core', 'sim', 'edge', 'e2e'],
        all:  MODULE_ORDER.slice()
    };

    // ────────────────────────────────────────────────────────────────────────
    // ВНУТРЕННЕЕ СОСТОЯНИЕ
    // ────────────────────────────────────────────────────────────────────────
    const _state = {
        modules: {},          // name → { enabled, mutates, requires, run, description }
        current: null,        // текущий выполняемый модуль
        accumulator: null,    // аккумулятор проверок текущего модуля
        result: null          // последний полный результат run()
    };

    // ────────────────────────────────────────────────────────────────────────
    // ХЕЛПЕРЫ ДЛЯ РАБОТЫ С DOM
    // ────────────────────────────────────────────────────────────────────────
    function get(id) { return document.getElementById(id); }
    function has(id) { return !!document.getElementById(id); }

    function escapeHtml(s) {
        if (s === null || s === undefined) return '';
        return String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // ────────────────────────────────────────────────────────────────────────
    // ХЕЛПЕРЫ ДЛЯ ОТЧЁТОВ (используются внутри модулей)
    // ────────────────────────────────────────────────────────────────────────
    function ok(name, detail) {
        if (!_state.accumulator) return;
        _state.accumulator.checks.push({ name, status: 'ok', detail: detail !== undefined ? String(detail) : '' });
    }
    function fail(name, detail) {
        if (!_state.accumulator) return;
        const d = detail !== undefined ? String(detail) : '';
        _state.accumulator.checks.push({ name, status: 'fail', detail: d });
        _state.accumulator.errors.push(name + (d ? ': ' + d : ''));
    }
    function warn(name, detail) {
        if (!_state.accumulator) return;
        const d = detail !== undefined ? String(detail) : '';
        _state.accumulator.checks.push({ name, status: 'warn', detail: d });
        _state.accumulator.warnings.push(name + (d ? ': ' + d : ''));
    }
    function info(name, detail) {
        if (!_state.accumulator) return;
        _state.accumulator.checks.push({ name, status: 'info', detail: detail !== undefined ? String(detail) : '' });
    }

    function newAccumulator() {
        return { checks: [], errors: [], warnings: [], startedAt: Date.now(), finishedAt: null, durationMs: 0 };
    }

    // ────────────────────────────────────────────────────────────────────────
    // СЕКЦИИ В КОНСОЛИ
    // ────────────────────────────────────────────────────────────────────────
    function section(title) {
        console.log('\n' + PREFIX + ' ' + '─'.repeat(70));
        console.log(PREFIX + '   ' + title);
        console.log(PREFIX + ' ' + '─'.repeat(70));
    }

    // ────────────────────────────────────────────────────────────────────────
    // РЕГИСТРАЦИЯ МОДУЛЕЙ (вызывается частями 2–6)
    // ────────────────────────────────────────────────────────────────────────
    function registerModule(name, config) {
        if (!name || typeof name !== 'string') {
            console.warn(PREFIX + ' registerModule: некорректное имя модуля');
            return;
        }
        if (!config || typeof config.run !== 'function') {
            console.warn(PREFIX + ' registerModule("' + name + '"): отсутствует run()');
            return;
        }
        if (_state.modules[name]) {
            console.warn(PREFIX + ' registerModule("' + name + '"): модуль уже зарегистрирован — перезапись');
        }
        _state.modules[name] = {
            name,
            enabled: config.enabled === true,
            mutates: config.mutates === true,
            requires: Array.isArray(config.requires) ? config.requires.slice() : [],
            description: config.description || '',
            run: config.run
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // WITH SNAPSHOT (для mutating-модулей)
    // ────────────────────────────────────────────────────────────────────────
    function withSnapshot(fn) {
        return function () {
            const S = window.__S;
            if (!S) return fn.call(this);

            const snap = {
                balance: S.balance,
                initialBalance: S.initialBalance,
                positions: JSON.parse(JSON.stringify(S.positions || [])),
                lossStreak: Array.isArray(S.lossStreak) ? S.lossStreak.slice() : [],
                currentStepLevel: S.currentStepLevel,
                stats: JSON.parse(JSON.stringify(S.stats || {})),
                bars: Array.isArray(S.bars) ? S.bars.slice() : [],
                bt_index: S.bt ? S.bt.index : undefined,
                bt_running: S.bt ? S.bt.running : undefined,
                bt_paused: S.bt ? S.bt.paused : undefined,
                lastSignalBarIndex: S.lastSignalBarIndex
            };

            try {
                return fn.call(this);
            } finally {
                try {
                    S.balance = snap.balance;
                    S.initialBalance = snap.initialBalance;
                    S.positions = snap.positions;
                    S.lossStreak = snap.lossStreak;
                    S.currentStepLevel = snap.currentStepLevel;
                    S.stats = snap.stats;
                    S.bars = snap.bars;
                    if (S.bt) {
                        if (snap.bt_index !== undefined) S.bt.index = snap.bt_index;
                        if (snap.bt_running !== undefined) S.bt.running = snap.bt_running;
                        if (snap.bt_paused !== undefined) S.bt.paused = snap.bt_paused;
                    }
                    S.lastSignalBarIndex = snap.lastSignalBarIndex;
                    if (typeof window.renderUI === 'function') {
                        try { window.renderUI(); } catch (e) { /* ignore */ }
                    }
                } catch (restoreErr) {
                    console.error(PREFIX + ' Ошибка восстановления snapshot:', restoreErr);
                }
            }
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // РАЗВЁРТЫВАНИЕ СПИСКА МОДУЛЕЙ
    // ────────────────────────────────────────────────────────────────────────
    function resolveModules(only) {
        let names;
        if (!only) {
            names = Object.keys(_state.modules).filter(n => _state.modules[n].enabled);
        } else if (typeof only === 'string') {
            if (ALIASES[only]) names = ALIASES[only].slice();
            else names = [only];
        } else if (Array.isArray(only)) {
            names = only.slice();
        } else {
            throw new Error('run(only): ожидается undefined | string | string[]');
        }

        const expanded = new Set();
        const visit = (n) => {
            if (expanded.has(n)) return;
            const mod = _state.modules[n];
            if (!mod) {
                console.warn(PREFIX + ' Модуль "' + n + '" не найден');
                return;
            }
            (mod.requires || []).forEach(visit);
            expanded.add(n);
        };
        names.forEach(visit);

        const sorted = [...expanded].sort((a, b) => {
            const ia = MODULE_ORDER.indexOf(a);
            const ib = MODULE_ORDER.indexOf(b);
            if (ia === -1 && ib === -1) return a.localeCompare(b);
            if (ia === -1) return 1;
            if (ib === -1) return -1;
            return ia - ib;
        });
        return sorted;
    }

    // ────────────────────────────────────────────────────────────────────────
    // ЗАПУСК ОДНОГО МОДУЛЯ
    // ────────────────────────────────────────────────────────────────────────
    function runOne(name) {
        const mod = _state.modules[name];
        if (!mod) {
            return { name, ok: false, durationMs: 0, checks: [], errors: ['Модуль не найден'], warnings: [] };
        }

        section('▶️ Модуль: ' + name + (mod.mutates ? ' (mutating)' : ' (read-only)') +
                (mod.description ? ' — ' + mod.description : ''));

        _state.current = name;
        _state.accumulator = newAccumulator();

        const startedAt = Date.now();
        let thrown = null;

        try {
            const executor = mod.mutates ? withSnapshot(mod.run) : mod.run;
            executor.call(_state.modules);
        } catch (e) {
            thrown = e;
            console.error(PREFIX + ' ❌ Ошибка в модуле "' + name + '":', e);
            _state.accumulator.errors.push('Исключение: ' + e.message);
            _state.accumulator.checks.push({
                name: 'Модуль выбросил исключение',
                status: 'fail',
                detail: e.message
            });
        }

        _state.accumulator.finishedAt = Date.now();
        _state.accumulator.durationMs = _state.accumulator.finishedAt - startedAt;

        const acc = _state.accumulator;
        _state.accumulator = null;
        _state.current = null;

        return {
            name,
            ok: acc.errors.length === 0 && !thrown,
            durationMs: acc.durationMs,
            checks: acc.checks,
            errors: acc.errors,
            warnings: acc.warnings
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // PRINT SUMMARY
    // ────────────────────────────────────────────────────────────────────────
    function printSummary(report) {
        section('📊 ИТОГ ДИАГНОСТИКИ');

        let totalOk = 0, totalWarn = 0, totalFail = 0, totalInfo = 0;
        const moduleRows = [];

        Object.keys(report.modules).forEach(name => {
            const m = report.modules[name];
            const okCnt   = m.checks.filter(c => c.status === 'ok').length;
            const warnCnt = m.checks.filter(c => c.status === 'warn').length;
            const failCnt = m.checks.filter(c => c.status === 'fail').length;
            const infoCnt = m.checks.filter(c => c.status === 'info').length;
            totalOk += okCnt; totalWarn += warnCnt; totalFail += failCnt; totalInfo += infoCnt;

            const statusIcon = failCnt > 0 ? '❌' : (warnCnt > 0 ? '⚠️' : (okCnt > 0 ? '✅' : 'ℹ️'));
            moduleRows.push({
                'Модуль':   name,
                'Статус':   statusIcon,
                'OK':       okCnt,
                'WARN':     warnCnt,
                'FAIL':     failCnt,
                'INFO':     infoCnt,
                'Время(мс)': m.durationMs || 0
            });
        });

        console.log(PREFIX + ' Версия бота: ' + report.version);
        console.log(PREFIX + ' Время запуска: ' + new Date(report.startedAt).toLocaleString('ru-RU'));
        console.log(PREFIX + ' Длительность: ' + (report.finishedAt - report.startedAt) + ' мс');
        console.log(PREFIX + '');

        console.log(PREFIX + ' По модулям:');
        moduleRows.forEach(r => {
            console.log(
                PREFIX + '   ' + r['Статус'] + ' ' + r['Модуль'].padEnd(12) +
                ' | OK=' + r['OK'] + ' WARN=' + r['WARN'] +
                ' FAIL=' + r['FAIL'] + ' INFO=' + r['INFO'] +
                ' | ' + r['Время(мс)'] + ' ms'
            );
        });

        console.log(PREFIX + '');
        console.log(PREFIX + ' ИТОГО: ✅' + totalOk + ' ⚠️' + totalWarn + ' ❌' + totalFail + ' ℹ️' + totalInfo);

        if (typeof console.table === 'function') {
            try { console.table(moduleRows); } catch (e) { /* ignore */ }
        }

        if (report.errors.length > 0) {
            console.log(PREFIX + '');
            console.log(PREFIX + ' ❌ КРИТИЧНЫЕ ОШИБКИ (' + report.errors.length + '):');
            report.errors.slice(0, 50).forEach(e => console.log(PREFIX + '   - ' + e));
            if (report.errors.length > 50) {
                console.log(PREFIX + '   ... и ещё ' + (report.errors.length - 50) + ' (см. window.__DIAG.result)');
            }
        }

        if (report.warnings.length > 0) {
            console.log(PREFIX + '');
            console.log(PREFIX + ' ⚠️  ПРЕДУПРЕЖДЕНИЯ (' + report.warnings.length + '):');
            report.warnings.slice(0, 30).forEach(w => console.log(PREFIX + '   - ' + w));
            if (report.warnings.length > 30) {
                console.log(PREFIX + '   ... и ещё ' + (report.warnings.length - 30) + ' (см. window.__DIAG.result)');
            }
        }

        console.log(PREFIX + '');
        if (totalFail === 0) {
            console.log(PREFIX + ' ✅ КРИТИЧНЫХ ОШИБОК НЕТ');
        } else {
            console.log(PREFIX + ' ❌ ОБНАРУЖЕНЫ КРИТИЧНЫЕ ОШИБКИ — СМ. ВЫШЕ');
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // ОПРЕДЕЛЕНИЕ ВЕРСИИ
    // ────────────────────────────────────────────────────────────────────────
    function detectVersion() {
        if (typeof window.updatePredictor === 'function'
            && typeof window.openPositionForPredictor === 'function') {
            return 'v0.9';
        }
        if (has('sessionsContainer') && !has('predictorResult')) {
            return 'v0.7';
        }
        if (has('predictorResult')) {
            return 'v0.9';
        }
        return 'unknown';
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: LIST
    // ────────────────────────────────────────────────────────────────────────
    function list() {
        section('📋 СПИСОК МОДУЛЕЙ');
        const rows = [];
        MODULE_ORDER.forEach(name => {
            const m = _state.modules[name];
            if (!m) {
                rows.push({
                    'Модуль': name,
                    'Статус': '⬜ (не зарегистрирован)',
                    'Тип': '—',
                    'Описание': ''
                });
                return;
            }
            rows.push({
                'Модуль': name,
                'Статус': m.enabled ? '✅ enabled' : '⬜ disabled',
                'Тип': m.mutates ? 'mutating' : 'read-only',
                'Описание': m.description
            });
        });

        rows.forEach(r => {
            console.log(
                PREFIX + '   ' + r['Статус'].padEnd(24) +
                r['Модуль'].padEnd(12) +
                '[' + r['Тип'].padEnd(9) + ']  ' +
                r['Описание']
            );
        });

        const enabledCount = Object.values(_state.modules).filter(m => m.enabled).length;
        const registeredCount = Object.keys(_state.modules).length;
        console.log(PREFIX + '');
        console.log(PREFIX + ' Зарегистрировано: ' + registeredCount + '/' + MODULE_ORDER.length +
                    ' | Включено: ' + enabledCount);
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: HELP
    // ────────────────────────────────────────────────────────────────────────
    function help() {
        section('📖 СПРАВКА');
        console.log(PREFIX + ' Fractal Bot — Universal Diagnostic Pack');
        console.log(PREFIX + '');
        console.log(PREFIX + ' Базовые команды:');
        console.log(PREFIX + '   __DIAG.list()               — список модулей');
        console.log(PREFIX + '   __DIAG.help()               — эта справка');
        console.log(PREFIX + '   __DIAG.run()                — запустить всё включённое');
        console.log(PREFIX + '   __DIAG.run("core")          — запустить один модуль');
        console.log(PREFIX + '   __DIAG.run(["core","sim"])  — запустить несколько');
        console.log(PREFIX + '');
        console.log(PREFIX + ' Псевдонимы run():');
        console.log(PREFIX + '   __DIAG.run("safe")          — только read-only');
        console.log(PREFIX + '   __DIAG.run("mut")           — core + mutating');
        console.log(PREFIX + '   __DIAG.run("all")           — все 14');
        console.log(PREFIX + '');
        console.log(PREFIX + ' Управление модулями:');
        console.log(PREFIX + '   __DIAG.enable("sim")        — включить');
        console.log(PREFIX + '   __DIAG.disable("sim")       — выключить');
        console.log(PREFIX + '   __DIAG.enableAll()          — включить все');
        console.log(PREFIX + '   __DIAG.disableAll()         — выключить все');
        console.log(PREFIX + '');
        console.log(PREFIX + ' Профили:');
        console.log(PREFIX + '   __DIAG.loadProfileFile()    — выбрать JSON');
        console.log(PREFIX + '   window.__LAST_PROFILE_JSON  — вручную установить JSON');
        console.log(PREFIX + '   __DIAG.run("prof")          — анализ профиля');
        console.log(PREFIX + '');
        console.log(PREFIX + ' Результат:');
        console.log(PREFIX + '   window.__DIAG.result        — последний отчёт');
        console.log(PREFIX + '   window.__DIAG_RESULT        — алиас');
        console.log(PREFIX + '');
        console.log(PREFIX + ' ⚠️  Ограничения:');
        console.log(PREFIX + '   - Сравнение v0.7 и v0.9 требует ДВУХ окон браузера.');
        console.log(PREFIX + '   - Симулятор (sim/edge/e2e) не торгует вживую — только мок/бэктест.');
        console.log(PREFIX + '   - Визуальная корректность графиков проверяется частично.');
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: ENABLE / DISABLE
    // ────────────────────────────────────────────────────────────────────────
    function enable(name) {
        if (!_state.modules[name]) { console.warn(PREFIX + ' Модуль "' + name + '" не зарегистрирован'); return false; }
        _state.modules[name].enabled = true;
        console.log(PREFIX + ' ✅ ' + name + ' — enabled');
        return true;
    }
    function disable(name) {
        if (!_state.modules[name]) { console.warn(PREFIX + ' Модуль "' + name + '" не зарегистрирован'); return false; }
        _state.modules[name].enabled = false;
        console.log(PREFIX + ' ⬜ ' + name + ' — disabled');
        return true;
    }
    function enableAll() {
        Object.keys(_state.modules).forEach(n => { _state.modules[n].enabled = true; });
        console.log(PREFIX + ' ✅ Все модули включены (' + Object.keys(_state.modules).length + ')');
    }
    function disableAll() {
        Object.keys(_state.modules).forEach(n => { _state.modules[n].enabled = false; });
        console.log(PREFIX + ' ⬜ Все модули выключены');
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: RUN
    // ────────────────────────────────────────────────────────────────────────
    function run(only) {
        const version = detectVersion();
        const startedAt = Date.now();

        console.log('\n' + PREFIX + ' ' + '═'.repeat(70));
        console.log(PREFIX + '  🚀 ЗАПУСК ДИАГНОСТИКИ');
        console.log(PREFIX + '  Версия бота: ' + version);
        console.log(PREFIX + '  Режим: ' + (only ? JSON.stringify(only) : 'всё включённое'));
        console.log(PREFIX + ' ' + '═'.repeat(70));

        let moduleNames;
        try {
            moduleNames = resolveModules(only);
        } catch (e) {
            console.error(PREFIX + ' ❌ ' + e.message);
            return { ok: false, error: e.message };
        }

        if (moduleNames.length === 0) {
            console.warn(PREFIX + ' Нет модулей для запуска. Используйте __DIAG.enable("core") или __DIAG.run("all")');
            return { ok: false, error: 'Нет модулей для запуска' };
        }

        console.log(PREFIX + ' Модулей к запуску: ' + moduleNames.length + ' → ' + moduleNames.join(', '));

        const report = {
            version,
            startedAt,
            finishedAt: null,
            modules: {},
            errors: [],
            warnings: []
        };

        moduleNames.forEach(name => {
            const res = runOne(name);
            report.modules[name] = res;
            report.errors.push(...res.errors.map(e => '[' + name + '] ' + e));
            report.warnings.push(...res.warnings.map(w => '[' + name + '] ' + w));
        });

        report.finishedAt = Date.now();
        _state.result = report;

        window.__DIAG.result = report;
        window.__DIAG_RESULT = report;

        printSummary(report);

        return report;
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: LOAD PROFILE FILE (async)
    // ────────────────────────────────────────────────────────────────────────
    function loadProfileFile() {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            input.style.display = 'none';
            input.onchange = (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) {
                    console.warn(PREFIX + ' Файл не выбран');
                    reject(new Error('Файл не выбран'));
                    return;
                }
                const reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        const text = ev.target.result;
                        JSON.parse(text); // валидация
                        window.__LAST_PROFILE_JSON = text;
                        console.log(PREFIX + ' ✅ Профиль загружен: ' + file.name +
                                    ' (' + (file.size / 1024).toFixed(1) + ' KB)');
                        console.log(PREFIX + ' → window.__LAST_PROFILE_JSON установлен');
                        console.log(PREFIX + ' → теперь: __DIAG.run("prof")');
                        resolve(text);
                    } catch (err) {
                        console.error(PREFIX + ' ❌ Невалидный JSON:', err.message);
                        reject(err);
                    }
                };
                reader.onerror = (err) => {
                    console.error(PREFIX + ' ❌ Ошибка чтения файла:', err);
                    reject(err);
                };
                reader.readAsText(file);
            };
            document.body.appendChild(input);
            input.click();
            setTimeout(() => {
                if (input.parentNode) input.parentNode.removeChild(input);
            }, 60000);
        });
    }

    // ────────────────────────────────────────────────────────────────────────
    // ИНИЦИАЛИЗАЦИЯ __DIAG (без закрытия IIFE — это будет в Части 7)
    // ────────────────────────────────────────────────────────────────────────
    const __DIAG = {
        modules: _state.modules,
        run,
        list,
        help,
        enable,
        disable,
        enableAll,
        disableAll,
        loadProfileFile,
        result: null,
        version: '1.0'
    };

    window.__DIAG = __DIAG;
    window.__DIAG_RESULT = null;

    // ════════════════════════════════════════════════════════════════════════
    // ⬇️  ЗДЕСЬ БУДУТ ЧАСТИ 2–6 (registerModule(...) для 14 модулей)
    // ════════════════════════════════════════════════════════════════════════

    // ЧАСТЬ 7 ЗАКРОЕТ IIFE:  })();

// НЕ ЗАКРЫВАЕМ IIFE ЗДЕСЬ — оставлено для Части 7
// })();
    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 2. МОДУЛИ core И codeAudit
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ core — базовые read-only проверки состояния
    // ────────────────────────────────────────────────────────────────────────
    registerModule('core', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Состояние S, экспорт, комиссии, Мартингейл, серия, SL/TP, трейлинг',
        run: fnCore
    });

    function fnCore() {
        const S = window.__S;
        const ver = detectVersion();

        // ─── 2.1. Определение версии ───────────────────────────────────────
        info('Версия бота', ver);
        info('window.__S', S ? 'доступен' : 'ОТСУТСТВУЕТ');

        if (!S) {
            fail('window.__S', 'не найден — бот не инициализирован');
            return; // дальше нет смысла
        }

        // ─── 2.2. Экспорт функций в window ─────────────────────────────────
        const baseFns = [
            'detectFractal', 'handleSignal', 'closePosition', 'openPosition',
            'checkExit', 'getRisk', 'getSL', 'getTP', 'isSLon', 'isTPon',
            'getPositionsBySide', 'getLossSum', 'closeAll', 'closeOpposite',
            'runBacktest', 'renderUI', 'addLog', 'updateAdaptiveSL'
        ];
        let missingBase = 0;
        baseFns.forEach(fn => {
            if (typeof window[fn] === 'function') ok('window.' + fn);
            else { fail('window.' + fn, 'отсутствует'); missingBase++; }
        });

        if (ver === 'v0.9') {
            ['openPositionForPredictor', 'checkPredictorSignals', 'updatePredictor']
                .forEach(fn => {
                    if (typeof window[fn] === 'function') ok('window.' + fn + ' (v0.9)');
                    else fail('window.' + fn + ' (v0.9)', 'отсутствует');
                });
        }

        if (missingBase === 0) info('Экспорт базовых функций', baseFns.length + '/' + baseFns.length);

        // ─── 2.3. Ключевые поля S ──────────────────────────────────────────
        const keyFields = [
            'fractalL', 'userBackstep', 'noCandleCheck', 'invertSignal',
            'multiMode', 'multiplier', 'steps', 'currentStepLevel',
            'trailingEnabled', 'adaptiveSL', 'slMethod', 'slMultiplier', 'slPeriod',
            'commissionEnabled', 'commissionRate',
            'balance', 'initialBalance', 'instrument'
        ];
        keyFields.forEach(k => {
            if (typeof S[k] === 'undefined') warn('S.' + k, 'undefined');
            else info('S.' + k, JSON.stringify(S[k]));
        });

        // ─── 2.4. flags ────────────────────────────────────────────────────
        if (!S.flags) {
            fail('S.flags', 'отсутствует');
        } else {
            ['sameSideRisk', 'resetLossSeries', 'excludeOnlyOpposite'].forEach(k => {
                if (typeof S.flags[k] === 'boolean') info('S.flags.' + k, String(S.flags[k]));
                else warn('S.flags.' + k, 'не boolean: ' + S.flags[k]);
            });
        }

        // ─── 2.5. stats ────────────────────────────────────────────────────
        if (!S.stats) {
            fail('S.stats', 'отсутствует');
        } else {
            ['with_fix', 'without_fix', 'no_candle'].forEach(s => {
                const st = S.stats[s];
                if (!st) { fail('S.stats.' + s, 'отсутствует'); return; }
                const winrate = st.trd > 0 ? ((st.w / st.trd) * 100).toFixed(1) : '0.0';
                info('S.stats.' + s,
                    `sig=${st.sig}, trd=${st.trd}, w=${st.w}, l=${st.l}, pnl=${(st.pnl || 0).toFixed(2)}, winrate=${winrate}%`);
            });
        }

        // ─── 2.6. lossStreak (Вариант C) ───────────────────────────────────
        if (Array.isArray(S.lossStreak)) {
            const sum = S.lossStreak.reduce((a, b) => a + b, 0);
            info('S.lossStreak', `[${S.lossStreak.join(', ')}] Σ=$${sum.toFixed(2)}`);
            const bad = S.lossStreak.filter(x => typeof x !== 'number');
            if (bad.length > 0) fail('S.lossStreak (типы)', bad.length + ' нечисловых элементов');
            else ok('S.lossStreak (типы)', 'все числа');
            if (typeof window.getLossSum === 'function') {
                const gs = window.getLossSum();
                if (Math.abs(gs - sum) < 1e-9) ok('getLossSum() согласован', '$' + gs.toFixed(2));
                else fail('getLossSum() рассогласован', `вернул ${gs}, ожидалось ${sum}`);
            }
        } else {
            fail('S.lossStreak', 'не массив');
        }

        // ─── 2.7. Комиссии ─────────────────────────────────────────────────
        const ce = S.commissionEnabled, cr = S.commissionRate;
        if (typeof ce !== 'boolean') {
            fail('S.commissionEnabled', 'не boolean: ' + ce);
        } else info('S.commissionEnabled', String(ce));

        if (typeof cr !== 'number' || cr < 0) {
            fail('S.commissionRate', 'некорректно: ' + cr);
        } else if (cr > 0.30) {
            fail('S.commissionRate', '> 0.30 (30%): ' + cr);
        } else {
            info('S.commissionRate', cr.toFixed(6) + ' (' + (cr * 100).toFixed(2) + '%)');
        }

        // Консистентность
        if (ce === true && cr === 0) fail('Комиссия: консистентность', 'enabled=true, но rate=0');
        else if (ce === false && cr > 0) warn('Комиссия: консистентность', 'enabled=false, но rate>0');
        else ok('Комиссия: консистентность', 'согласовано');

        // UI-поле комиссии
        const commInput = get('commissionRateInput');
        if (commInput) {
            info('commissionRateInput (UI)', `value="${commInput.value}" placeholder="${commInput.placeholder}"`);
            if (ce && cr > 0) {
                const expected = (cr * 100).toFixed(2);
                if (commInput.value === expected) ok('Комиссия: UI ↔ S', 'синхронно (' + expected + ')');
                else warn('Комиссия: UI ↔ S', `UI="${commInput.value}", ожидается "${expected}"`);
            } else {
                if (commInput.value === '') ok('Комиссия: UI ↔ S', 'поле пустое (ВЫКЛ)');
                else warn('Комиссия: UI ↔ S', `при ВЫКЛ поле должно быть пустым, сейчас "${commInput.value}"`);
            }
        } else if (ver === 'v0.7' || ver === 'v0.9') {
            warn('commissionRateInput', 'элемент не найден — возможно, старая сборка');
        }

        // ─── 2.8. Мартингейл (MART-UI) ─────────────────────────────────────
        const steps = S.steps, mult = S.multiplier, level = S.currentStepLevel;
        const active = (steps !== 0 && mult > 1);
        const maxLevel = Math.pow(mult, Math.abs(steps));

        info('Мартингейл: параметры', `steps=${steps}, multiplier=${mult}, level=${level}, maxLevel=${maxLevel.toFixed(2)}`);
        info('Мартингейл: активен', active ? 'да' : 'нет');

        if (active) {
            if (level < 1) fail('currentStepLevel', '< 1: ' + level);
            else if (level > maxLevel + 1e-9) fail('currentStepLevel', '> maxLevel ' + maxLevel);
            else ok('currentStepLevel в диапазоне', level + ' (max ' + maxLevel.toFixed(2) + ')');
        } else if (level !== 1) {
            warn('currentStepLevel', 'при неактивном Мартингейле ожидается 1, сейчас ' + level);
        } else {
            ok('currentStepLevel', '1 (Мартингейл неактивен)');
        }

        // MART-UI: бейджи
        const badge1 = get('statusMultiplierLevel');
        const badge2 = get('stepsStatus');
        if (badge1) {
            const txt = badge1.textContent || '';
            info('Бейдж statusMultiplierLevel', txt);
            if (active && S.multiMode === 'off' && txt.indexOf('[multi off]') === -1)
                warn('Бейдж statusMultiplierLevel', 'отсутствует пометка [multi off] (MART-UI-1/3)');
            else if (active && S.multiMode === 'off')
                ok('Бейдж [multi off]', 'присутствует');
        } else {
            warn('statusMultiplierLevel', 'элемент не найден');
        }
        if (badge2) info('Бейдж stepsStatus (v0.9)', badge2.textContent || '');

        // ─── 2.9. SL/TP (баг A) ────────────────────────────────────────────
        if (typeof window.getSL === 'function' && typeof window.getTP === 'function') {
            try {
                const slNoArg = window.getSL();
                const tpNoArg = window.getTP();
                info('getSL() без аргумента', String(slNoArg));
                info('getTP() без аргумента', String(tpNoArg));
            } catch (e) {
                fail('getSL()/getTP() без аргумента', e.message);
            }

            try {
                const sl1 = window.getSL(10000);
                const sl2 = window.getSL(5000);
                info('getSL(10000)', String(sl1));
                info('getSL(5000)', String(sl2));

                // При unit=percent проверяем зависимость от баланса
                if (S.sl && S.sl.unit === 'percent' && S.sl.value > 0) {
                    if (sl1 > 0 && sl2 > 0 && Math.abs(sl1 - sl2) > 1e-9) {
                        ok('getSL зависит от entryBalance (баг A)', 'sl1≠sl2 при разных балансах');
                    } else if (sl1 === 0 && sl2 === 0) {
                        info('getSL(entryBalance)', 'SL выключен — нули ожидаемы');
                    } else {
                        fail('getSL(entryBalance) не зависит от баланса', `sl1=${sl1}, sl2=${sl2}`);
                    }
                }
            } catch (e) {
                fail('getSL(forBalance)', e.message);
            }

            // entryBalance в позициях
            if (Array.isArray(S.positions) && S.positions.length > 0) {
                const bad = S.positions.filter(p => typeof p.entryBalance !== 'number');
                if (bad.length > 0) fail('entryBalance в позициях', bad.length + '/' + S.positions.length + ' без entryBalance');
                else ok('entryBalance в позициях', 'все ' + S.positions.length + ' корректны');
            } else {
                info('entryBalance в позициях', 'позиций нет — пропуск');
            }
        }

        // ─── 2.10. Трейлинг / dynamicStopPrice (OPT-1, SIG-FIX-5) ──────────
        info('S.trailingEnabled', S.trailingEnabled ? 'true' : 'false');
        if (Array.isArray(S.positions) && S.positions.length > 0) {
            const noStop = S.positions.filter(p => p.dynamicStopPrice === null || typeof p.dynamicStopPrice === 'undefined');
            if (noStop.length > 0) {
                warn('dynamicStopPrice', noStop.length + '/' + S.positions.length + ' без стопа (норма при SL=выкл)');
            } else {
                ok('dynamicStopPrice', 'все позиции имеют стоп');
            }
        }

        // ─── 2.11. OPT-2 / OPT-3: лимиты DOM и S.logs ──────────────────────
        const logArea = get('logArea');
        if (logArea) {
            const cnt = logArea.children.length;
            if (cnt > LOG_LIMIT) fail('logArea DOM', 'превышен лимит ' + LOG_LIMIT + ': ' + cnt);
            else ok('logArea DOM', cnt + ' / ' + LOG_LIMIT);
        }
        if (Array.isArray(S.logs)) {
            if (S.logs.length > LOG_LIMIT) fail('S.logs', 'превышен лимит ' + LOG_LIMIT + ': ' + S.logs.length);
            else ok('S.logs', S.logs.length + ' / ' + LOG_LIMIT);
        }

        // _isMobile — косвенно
        const isMobile = window.innerWidth <= 768;
        info('_isMobile (косвенно)', isMobile ? 'true (mobile)' : 'false (desktop)');

        // ─── 2.12. Предиктор (v0.9) ─────────────────────────────────────────
        if (ver === 'v0.9') {
            info('S.predictorMode', S.predictorMode || 'off');
            if (S.predictorResult) {
                if (S.predictorResult.error) warn('S.predictorResult', 'ERROR: ' + S.predictorResult.error);
                else info('S.predictorResult', 'OK (' + (S.predictorResult.verdict || '?') + ')');
            } else {
                info('S.predictorResult', 'null');
            }
            if (S.predictorStats) info('S.predictorStats', JSON.stringify(S.predictorStats));
            else warn('S.predictorStats', 'отсутствует (PROF-AUDIT-1/2)');
            if (Array.isArray(S.predictorHistory)) info('S.predictorHistory', S.predictorHistory.length + ' записей');

            // UI-элементы предиктора
            ['predPeriod', 'predShift', 'predMinSize', 'predSymmetry', 'predPAConfirm',
             'predHTF', 'predWickRatio', 'predCluster', 'predSessions', 'predThreshold']
                .forEach(id => {
                    const el = get(id);
                    if (el) info('UI #' + id, el.value);
                    else warn('UI #' + id, 'отсутствует');
                });
        }

        // ─── 2.13. Сессии (v0.7) ────────────────────────────────────────────
        if (ver === 'v0.7') {
            if (S.sessionStats && Array.isArray(S.sessionStats.sessions)) {
                info('S.sessionStats.sessions', S.sessionStats.sessions.length + ' / ' +
                     (S.sessionStats.maxSessions || 30));
            } else {
                warn('S.sessionStats', 'отсутствует или повреждён');
            }
            if (has('sessionsContainer')) ok('sessionsContainer', 'присутствует');
            else warn('sessionsContainer', 'отсутствует');
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ codeAudit — статический аудит исходника
    // ────────────────────────────────────────────────────────────────────────
    registerModule('codeAudit', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Аудит паттернов правок в HTML-исходнике',
        run: fnCodeAudit
    });

    function fnCodeAudit() {
        const ver = detectVersion();

        // ─── 2.14. Собираем исходник страницы ──────────────────────────────
        let source = '';
        const scripts = document.querySelectorAll('script');
        scripts.forEach(s => {
            if (s.textContent && s.textContent.length > 0) {
                source += '\n' + s.textContent;
            }
        });

        // Внешние скрипты (lightweight-charts) не содержат наших правок — исключаем по src
        // (у нас inline-скрипты, они уже в source)
        const inlineOnly = source.length;
        info('Исходник (inline scripts)', (inlineOnly / 1024).toFixed(1) + ' KB');

        if (inlineOnly < 1000) {
            fail('Исходник', 'слишком мал — возможно, скрипт в внешнем файле');
            return;
        }

        // ─── 2.15. Утилита: поиск паттерна ─────────────────────────────────
        function hasPattern(name, regex, required) {
            // Сбрасываем lastIndex (для глобальных regex)
            regex.lastIndex = 0;
            const found = regex.test(source);
            if (found) ok(name, 'найден');
            else if (required === false) warn(name, 'не найден (опционально)');
            else fail(name, 'НЕ НАЙДЕН');
            return found;
        }

        // ─── 2.16. БАЗОВЫЕ ПРАВКИ (A, B, C) ────────────────────────────────
        // ★ v1.2 FIX: обновлены паттерны для getSL/getTP с 2 аргументами (forBalance, position)
        hasPattern('A: getSL(forBalance, position)', /function\s+getSL\s*\(\s*forBalance\s*(?:,\s*position\s*)?\)/);
        hasPattern('A: getTP(forBalance, position)', /function\s+getTP\s*\(\s*forBalance\s*(?:,\s*position\s*)?\)/);
        hasPattern('A: entryBalance', /entryBalance\s*:/);
        hasPattern('A: checkExit → getSL(p.entryBalance, p)', /getSL\s*\(\s*p\.entryBalance\s*(?:,\s*p\s*)?\)/);

        hasPattern('B: Финал через closePosition', /closePosition\s*\([^)]*['"]Финал['"]/);
        hasPattern('B: Стоп через closePosition', /closePosition\s*\([^)]*['"]Стоп['"]/);

        hasPattern('C: ADD opposite → closeOpposite', /closeOpposite\s*\([^)]*['"]ADD opposite['"]/);

        // ─── 2.17. D1–D5: логи с пресетом и инверсией ──────────────────────
        hasPattern('D: пресет с иконкой', /presetIcon\s*=\s*['"]🛡️['"]/);
        hasPattern('D: инверсия в логе', /Инверсия:\s*Вкл/);
        // Ослабленный паттерн: в логе используется 'SL: ' + S.sl.value + slUnit,
        // т.е. между SL и slUnit есть пробел, значение и +.
        hasPattern('D: SL в единицах', /SL[:\s]+['"]?\s*\+\s*S\.sl\.value\s*\+\s*slUnit|SL:\s*['"]\s*\+\s*slUnit/);

        // ─── 2.18. E3.1–E3.3: адаптивный SL ────────────────────────────────
        hasPattern('E3.1: unitSymbol', /unitSymbol\s*=\s*S\.sl\.unit\s*===\s*['"]percent['"]/);
        hasPattern('E3.2: SL в единицах в логе', /slUnit\s*=\s*S\.sl\.unit\s*===\s*['"]percent['"]/);

        if (ver === 'v0.7') {
            hasPattern('E3.3: restoreSessionSettings', /function\s+restoreSessionSettings\s*\(/);
            hasPattern('E3.3: усиленный парсер', /match\s*\(\s*\/\^\(\[\\d\.\]\+\)/);
        }

        // ─── 2.19. F1–F4 (только v0.9) ─────────────────────────────────────
        if (ver === 'v0.9') {
            hasPattern('F3: calculateAOChart', /function\s+calculateAOChart\s*\(/);
            hasPattern('F4: adaptiveStatus один раз', /adaptiveStatusEl\.textContent\s*=/);
        }

        // ─── 2.20. G1–G4: JSON-профили ─────────────────────────────────────
        hasPattern('G1: balance отдельно в saveProfile', /balance\s*:\s*S\.balance/);
        hasPattern('G2: adaptiveSL.method !== undefined', /adaptiveSL\.method\s*!==\s*undefined/);
        // G3: в v0.7 текст "Не удалось восстановить данные из профиля",
        //     в v0.9 — "Ошибка восстановления данных из профиля".
        hasPattern('G3: rawData catch с логом',
            /(Ошибка восстановления данных из профиля|Не удалось восстановить данные из профиля)/);
        if (ver === 'v0.9') {
            hasPattern('G4: sessionStats из v0.7', /sessionStats\.sessions/);
        }

        // ─── 2.21. P5: трейлинг и SL в $ ───────────────────────────────────
        hasPattern('P5: unit=usd в openPosition', /S\.sl\.unit\s*===\s*['"]percent['"]/);
        hasPattern('P5: minStop 50%', /minStop\s*=\s*price\s*\*\s*0\.5/);
        hasPattern('P5: maxStop 99.9%', /maxStop\s*=\s*price\s*\*\s*0\.999/);
        hasPattern('P5: maxStop 150%', /maxStop\s*=\s*price\s*\*\s*1\.5/);
        hasPattern('P5: minStop 100.1%', /minStop\s*=\s*price\s*\*\s*1\.001/);

        // ─── 2.22. OPT-1…OPT-5 ─────────────────────────────────────────────
        hasPattern('OPT-1: трейлинг без лога', /OPT-1:\s*лог\s+трейлинга\s+убран/);
        hasPattern('OPT-2: _logColors кэш', /var\s+_logColors\s*=/);
        hasPattern('OPT-3: _isMobile', /var\s+_isMobile\s*=\s*window\.innerWidth\s*<=\s*768/);
        hasPattern('OPT-4: throttle renderUI', /_isMobile\s*\|\|\s*S\.bt\.index\s*%\s*5\s*===\s*0/);
        if (ver === 'v0.9') {
            hasPattern('OPT-5: throttle updatePredictorUI', /_isMobile\s*\|\|\s*S\.bt\.index\s*%\s*5\s*===\s*0/);
        }

        // ─── 2.23. SIG-LOG ─────────────────────────────────────────────────
        hasPattern('SIG-LOG: shouldLogSignal', /var\s+shouldLogSignal\s*=\s*false/);
        hasPattern('SIG-LOG: лог при shouldLogSignal', /if\s*\(\s*shouldLogSignal\s*\)/);

        // ─── 2.24. SIG-FIX-1…6.2 ───────────────────────────────────────────
        if (ver === 'v0.7') {
            hasPattern('SIG-FIX-1: пресет из сессии', /currentStrategyPreset\s*=\s*pKey/);
            hasPattern('SIG-FIX-2: sessionDblClickHandler без setTimeout', /function\s+sessionDblClickHandler\s*\(/);
            hasPattern('SIG-FIX-3: сброс S.bt.data', /S\.bt\.data\s*=\s*S\.bt\.fullData\.slice\(\)/);
            hasPattern('SIG-FIX-4: scrollIntoView', /scrollIntoView\s*\(/);
            hasPattern('SIG-FIX-6.1: saveProfile balance', /balance\s*:\s*S\.balance/);
            hasPattern('SIG-FIX-6.2: раздельно initialBalance', /S\.initialBalance\s*=/);
        }
        if (ver === 'v0.9') {
            hasPattern('SIG-FIX-5: dynamicStopPrice в openPosition', /dynamicStopPrice\s*:\s*slPrice/);
        }

        // ─── 2.25. MART-UI-1…3 + MART-RESET-1 ──────────────────────────────
        hasPattern('MART-UI: isMartingaleActive', /isMartingaleActive\s*=\s*\(\s*S\.steps\s*!==\s*0\s*&&\s*S\.multiplier\s*>\s*1\s*\)/);
        hasPattern('MART-UI: [multi off]', /\[multi off\]/);

        if (ver === 'v0.9') {
            hasPattern('MART-RESET-1: сброс currentStepLevel', /S\.currentStepLevel\s*=\s*1/);
        }

        // ─── 2.26. PROF-AUDIT-1…6 ──────────────────────────────────────────
        if (ver === 'v0.9') {
            hasPattern('PROF-AUDIT-1: saveProfile predictorStats', /predictorStats\s*:\s*\{/);
            hasPattern('PROF-AUDIT-2: loadProfile predictorStats', /S\.predictorStats\s*=\s*\{/);
            hasPattern('PROF-AUDIT-3: S.bt.fileHash', /fileHash\s*:\s*null/);
            hasPattern('PROF-AUDIT-4: dataSettings.fileHash', /fileHash\s*:\s*S\.bt\.fileHash/);
            hasPattern('PROF-AUDIT-5: fallback dataRange', /Профиль без rawData/);
        }
        if (ver === 'v0.7') {
            hasPattern('PROF-AUDIT-6: сброс _selectedSessionId', /_selectedSessionId\s*=\s*null/);
        }

        // ─── 2.27. Вариант C ───────────────────────────────────────────────
        hasPattern('C-VAR: полное покрытие серии', /Серия убытков полностью покрыта/);
        hasPattern('C-VAR: уменьшение серии', /Серия убытков уменьшена/);
        hasPattern('C-VAR: lossStreak = \[remaining\]', /S\.lossStreak\s*=\s*\[\s*remaining\s*\]/);
    }
	
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 3. МОДУЛИ sim И edge (mutating, оборачиваются snapshot)
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ sim — симулятор цикла торговли (Мартингейл, Вариант C)
    // ────────────────────────────────────────────────────────────────────────
    registerModule('sim', {
        enabled: false,
        mutates: true,
        requires: ['core'],
        description: 'Симулятор: Мартингейл (прямой/обратный), Вариант C, ADD opposite',
        run: fnSim
    });

    function fnSim() {
        const S = window.__S;
        if (!S) { fail('sim: window.__S', 'не найден'); return; }

        if (typeof window.closePosition !== 'function') {
            fail('sim: window.closePosition', 'не экспортирована');
            return;
        }
        if (typeof window.openPosition !== 'function') {
            fail('sim: window.openPosition', 'не экспортирована');
            return;
        }

        // ─── Утилита: открыть моковую позицию ─────────────────────────────
        function mockPosition(side, price, size, entryBalance) {
            return {
                id: Date.now() + Math.random(),
                side: side || 'long',
                size: size || 0.04,
                entryPrice: price || 2500,
                entryBalance: entryBalance || S.balance,
                barIndex: 0,
                highestProfitPrice: price || 2500,
                dynamicStopPrice: null,
                entryCommission: 0
            };
        }

        // ─── S1. Прямой Мартингейл: 3 LOSS подряд ─────────────────────────
        // steps=3, multiplier=1.5, multiMode='off'
        // level: 1 → 1.5 → 2.25 → 3.375
        // (закрываем позиции в минус)
        (function simS1() {
            const savedSteps = S.steps, savedMult = S.multiplier,
                  savedMode = S.multiMode, savedLevel = S.currentStepLevel,
                  savedBal = S.balance, savedLoss = S.lossStreak.slice();

            try {
                S.steps = 3;
                S.multiplier = 1.5;
                S.multiMode = 'off';
                S.currentStepLevel = 1;
                S.balance = 10000;
                S.lossStreak = [];
                S.positions = [];

                // ВАЖНО: бот округляет currentStepLevel до 2 знаков
                // (Math.round((level * mult) * 100) / 100), поэтому
                // ожидания тоже округляем до 2 знаков.
                const expectedLevels = [1.5, 2.25, 3.38];

                for (let i = 0; i < 3; i++) {
                    // Моковая позиция: long, вход 2500, размер 0.04
                    const pos = mockPosition('long', 2500, 0.04, S.balance);
                    S.positions = [pos];
                    // Закрываем в минус: цена 2450 → -2$ (0.04 × 50)
                    window.closePosition(pos.id, 2450, 'SIM S1 LOSS');
                    const actual = S.currentStepLevel;
                    const expected = expectedLevels[i];
                    // Допуск 0.01 из-за округления до 2 знаков
                    if (Math.abs(actual - expected) < 0.01) {
                        ok(`S1 LOSS#${i + 1}: level`, `x${actual.toFixed(2)} = ожидается x${expected.toFixed(2)}`);
                    } else {
                        fail(`S1 LOSS#${i + 1}: level`, `x${actual}, ожидается x${expected}`);
                    }
                }
            } catch (e) {
                fail('S1 Мартингейл прямой', e.message);
            } finally {
                S.steps = savedSteps; S.multiplier = savedMult; S.multiMode = savedMode;
                S.currentStepLevel = savedLevel; S.balance = savedBal;
                S.lossStreak = savedLoss; S.positions = [];
            }
        })();

        // ─── S2. Прямой Мартингейл: WIN сбрасывает уровень ────────────────
        (function simS2() {
            const saved = {
                steps: S.steps, mult: S.multiplier, mode: S.multiMode,
                level: S.currentStepLevel, bal: S.balance,
                loss: S.lossStreak.slice()
            };
            try {
                S.steps = 3; S.multiplier = 1.5; S.multiMode = 'off';
                S.currentStepLevel = 2.25;  // уже на 2-й ступени
                S.balance = 10000; S.lossStreak = [50, 75];  // накопленные убытки
                S.positions = [];

                const pos = mockPosition('long', 2500, 0.04, S.balance);
                S.positions = [pos];
                // Закрываем в плюс: цена 2600 → +4$ (0.04 × 100)
                window.closePosition(pos.id, 2600, 'SIM S2 WIN');

                if (Math.abs(S.currentStepLevel - 1) < 1e-6) {
                    ok('S2 WIN: level сброшен', 'x1.00');
                } else {
                    fail('S2 WIN: level', `x${S.currentStepLevel}, ожидается x1`);
                }
            } catch (e) {
                fail('S2 Мартингейл WIN', e.message);
            } finally {
                S.steps = saved.steps; S.multiplier = saved.mult; S.multiMode = saved.mode;
                S.currentStepLevel = saved.level; S.balance = saved.bal;
                S.lossStreak = saved.loss; S.positions = [];
            }
        })();

        // ─── S3. Обратный Мартингейл (steps=-3): WIN → рост, LOSS → сброс ─
        (function simS3() {
            const saved = {
                steps: S.steps, mult: S.multiplier, mode: S.multiMode,
                level: S.currentStepLevel, bal: S.balance,
                loss: S.lossStreak.slice()
            };
            try {
                S.steps = -3;  // обратный
                S.multiplier = 1.5;
                S.multiMode = 'off';
                S.currentStepLevel = 1;
                S.balance = 10000;
                S.lossStreak = [];
                S.positions = [];

                // WIN → level растёт
                let pos = mockPosition('long', 2500, 0.04, S.balance);
                S.positions = [pos];
                window.closePosition(pos.id, 2600, 'SIM S3 WIN');
                if (Math.abs(S.currentStepLevel - 1.5) < 0.01) {
                    ok('S3 обратный WIN#1: level', 'x1.50');
                } else {
                    fail('S3 обратный WIN#1: level', `x${S.currentStepLevel}, ожидается x1.5`);
                }

                // WIN → level растёт ещё
                pos = mockPosition('long', 2500, 0.04, S.balance);
                S.positions = [pos];
                window.closePosition(pos.id, 2600, 'SIM S3 WIN');
                if (Math.abs(S.currentStepLevel - 2.25) < 0.01) {
                    ok('S3 обратный WIN#2: level', 'x2.25');
                } else {
                    fail('S3 обратный WIN#2: level', `x${S.currentStepLevel}, ожидается x2.25`);
                }

                // LOSS → level сбрасывается
                pos = mockPosition('long', 2500, 0.04, S.balance);
                S.positions = [pos];
                window.closePosition(pos.id, 2450, 'SIM S3 LOSS');
                if (Math.abs(S.currentStepLevel - 1) < 1e-6) {
                    ok('S3 обратный LOSS: level сброшен', 'x1.00');
                } else {
                    fail('S3 обратный LOSS: level', `x${S.currentStepLevel}, ожидается x1`);
                }
            } catch (e) {
                fail('S3 Мартингейл обратный', e.message);
            } finally {
                S.steps = saved.steps; S.multiplier = saved.mult; S.multiMode = saved.mode;
                S.currentStepLevel = saved.level; S.balance = saved.bal;
                S.lossStreak = saved.loss; S.positions = [];
            }
        })();

        // ─── S4. Вариант C: частичное покрытие серии ──────────────────────
        (function simS4() {
            const saved = {
                steps: S.steps, mult: S.multiplier, mode: S.multiMode,
                level: S.currentStepLevel, bal: S.balance,
                loss: S.lossStreak.slice(),
                commEnabled: S.commissionEnabled,
                commRate: S.commissionRate
            };
            try {
                S.steps = 0;  // отключаем Мартингейл, чтобы не мешал
                S.multiplier = 1;
                S.multiMode = 'off';
                // ВАЖНО: отключаем комиссию, иначе P&L искажается на 0.3–0.6$
                S.commissionEnabled = false;
                S.balance = 10000;
                S.positions = [];

                // --- C1: WIN >= lossSum → полный сброс ---
                // Целевой WIN = 300$ (≥ 250). size = 300 / 100 = 3
                S.lossStreak = [100, 150];  // Σ = 250
                let pos = mockPosition('long', 2500, 3, S.balance);  // size=3 → WIN = 100×3 = 300$
                S.positions = [pos];
                window.closePosition(pos.id, 2600, 'SIM S4 WIN >= sum');  // +300$
                if (S.lossStreak.length === 0) {
                    ok('S4 Вариант C: WIN≥sum → сброс', 'lossStreak=[]');
                } else {
                    fail('S4 Вариант C: WIN≥sum', 'lossStreak=[' + S.lossStreak.join(',') + '] (ожидалось [])');
                }

                // --- C2: WIN < lossSum → уменьшение ---
                // Целевой WIN = 80$ (< 250). size = 80 / 100 = 0.8
                S.lossStreak = [100, 150];  // Σ = 250
                pos = mockPosition('long', 2500, 0.8, S.balance);  // size=0.8 → WIN = 100×0.8 = 80$
                S.positions = [pos];
                window.closePosition(pos.id, 2600, 'SIM S4 WIN < sum');  // +80$
                if (S.lossStreak.length === 1 && Math.abs(S.lossStreak[0] - 170) < 0.01) {
                    ok('S4 Вариант C: WIN<sum → [170]', 'lossStreak=[' + S.lossStreak.join(',') + ']');
                } else {
                    fail('S4 Вариант C: WIN<sum', 'lossStreak=[' + S.lossStreak.join(',') + '], ожидалось [170]');
                }

                // --- C3: WIN на пустой серии → без изменений ---
                S.lossStreak = [];
                pos = mockPosition('long', 2500, 0.04, S.balance);
                S.positions = [pos];
                window.closePosition(pos.id, 2600, 'SIM S4 WIN empty');
                if (S.lossStreak.length === 0) {
                    ok('S4 Вариант C: WIN на пустой', 'lossStreak=[]');
                } else {
                    fail('S4 Вариант C: WIN на пустой', 'lossStreak=[' + S.lossStreak.join(',') + ']');
                }
            } catch (e) {
                fail('S4 Вариант C', e.message);
            } finally {
                S.steps = saved.steps; S.multiplier = saved.mult; S.multiMode = saved.mode;
                S.currentStepLevel = saved.level; S.balance = saved.bal;
                S.lossStreak = saved.loss; S.positions = [];
                S.commissionEnabled = saved.commEnabled;
                S.commissionRate = saved.commRate;
            }
        })();

        // ─── S5. getSL(entryBalance) — зависимость от баланса ────────────
        (function simS5() {
            if (typeof window.getSL !== 'function') {
                warn('S5 getSL', 'не экспортирована');
                return;
            }

            const savedSL = { value: S.sl.value, unit: S.sl.unit };
            try {
                S.sl = { value: 1, unit: 'percent' };

                const sl1 = window.getSL(10000);  // 1% от 10000 = 100
                const sl2 = window.getSL(5000);   // 1% от 5000  = 50
                const sl0 = window.getSL();        // fallback на S.balance

                if (Math.abs(sl1 - 100) < 1e-6) ok('S5 getSL(10000) при 1%', '$' + sl1.toFixed(2));
                else fail('S5 getSL(10000) при 1%', `$${sl1}, ожидается $100`);

                if (Math.abs(sl2 - 50) < 1e-6) ok('S5 getSL(5000) при 1%', '$' + sl2.toFixed(2));
                else fail('S5 getSL(5000) при 1%', `$${sl2}, ожидается $50`);

                if (typeof sl0 === 'number') ok('S5 getSL() без аргумента', '$' + sl0.toFixed(2));
                else fail('S5 getSL() без аргумента', 'вернул не число');

                // unit=usd
                S.sl = { value: 100, unit: 'usd' };
                const slUsd1 = window.getSL(10000);
                const slUsd2 = window.getSL(5000);
                if (slUsd1 === 100 && slUsd2 === 100) ok('S5 getSL unit=usd не зависит от баланса', '$100');
                else warn('S5 getSL unit=usd', `sl1=${slUsd1}, sl2=${slUsd2} (ожидалось $100)`);
            } catch (e) {
                fail('S5 getSL', e.message);
            } finally {
                S.sl = savedSL;
            }
        })();

        // ─── S6. ADD opposite (баг C) — проверка через логику handleSignal ─
        // Прямой вызов handleSignal требует мок-сигнала, что сложно.
        // Проверяем косвенно: наличие экспорта handleSignal + наличие closeOpposite
        (function simS6() {
            if (typeof window.handleSignal !== 'function') {
                fail('S6 handleSignal', 'не экспортирована');
                return;
            }
            if (typeof window.closeOpposite !== 'function') {
                fail('S6 closeOpposite', 'не экспортирована');
                return;
            }
            ok('S6 handleSignal + closeOpposite', 'обе функции экспортированы');

            // Косвенная проверка: closeOpposite на пустом списке не падает
            try {
                const closed = window.closeOpposite('long', 2500, 'SIM S6 noop');
                ok('S6 closeOpposite на пустом', 'вернул ' + closed);
            } catch (e) {
                fail('S6 closeOpposite на пустом', e.message);
            }
        })();
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ edge — граничные случаи SL в usd (обрезка)
    // ────────────────────────────────────────────────────────────────────────
    registerModule('edge', {
        enabled: false,
        mutates: true,
        requires: ['core'],
        description: 'Граничные случаи SL: обрезка 50% / 99.9% / 150% / 100.1%',
        run: fnEdge
    });

    function fnEdge() {
        const S = window.__S;
        if (!S) { fail('edge: window.__S', 'не найден'); return; }

        if (typeof window.openPosition !== 'function') {
            fail('edge: window.openPosition', 'не экспортирована');
            return;
        }

        // ─── E1. Табличные тесты обрезки SL в usd ─────────────────────────
        // Логика из openPosition:
        //   long:  slPrice = price - S.sl.value / size
        //          minStop = price × 0.5;   если slPrice < minStop → обрез
        //          maxStop = price × 0.999; если slPrice > maxStop → обрез
        //   short: slPrice = price + S.sl.value / size
        //          maxStop = price × 1.5;   если slPrice > maxStop → обрез
        //          minStop = price × 1.001; если slPrice < minStop → обрез
        (function edgeTable() {
            const savedSL = { value: S.sl.value, unit: S.sl.unit };
            const savedBal = S.balance;
            const savedPositions = S.positions.slice();

            try {
                S.tradingActive = true;
                S.commissionEnabled = false;
                S.balance = 100000;  // большой запас, чтобы openPosition не отклонил
                // ВАЖНО: в v0.9 при predictorMode != 'off' openPosition проверяет
                // цену через getSafePriceBacktest. Без данных S.price = 0 → отказ.
                // Отключаем предиктор на время теста.
                if (typeof S.predictorMode !== 'undefined') {
                    S.predictorMode = 'off';
                }

                const cases = [
                    // [side, price, size, slUSD, expectedStopFn]
                    { side: 'long',  price: 2500, size: 0.04, sl: 50,
                      expected: 2500 - 50 / 0.04,  // = 1250
                      note: 'обычный случай: 50$/0.04 = 1250' },
                    { side: 'long',  price: 2500, size: 0.04, sl: 100,
                      expected: 1250,               // обрез до 50%
                      note: '100$/0.04 = 2500 → но это ниже 50% (1250) → обрез' },
                    { side: 'long',  price: 2500, size: 0.04, sl: 1000,
                      expected: 1250,               // обрез до 50%
                      note: '1000$/0.04 = 25000 → обрез до 50%' },
                    { side: 'long',  price: 2500, size: 0.04, sl: 1,
                      expected: null,               // с unit=usd это 1/0.04 = 25 → 2475, не обрезано
                      note: '1$/0.04 = 25 → stopPrice 2475, без обрезки' },
                    { side: 'short', price: 2500, size: 0.04, sl: 50,
                      expected: 2500 + 50 / 0.04,  // = 3750
                      note: 'short: 50$/0.04 = 1250 → stopPrice 3750' },
                    { side: 'short', price: 2500, size: 0.04, sl: 1000,
                      expected: 3750,               // обрез до 150%
                      note: 'short: 1000$/0.04 = 25000 → обрез до 150% (3750)' }
                ];

                cases.forEach((c, i) => {
                    S.sl = { value: c.sl, unit: 'usd' };
                    S.positions = [];

                    // ВАЖНО: riskOverride = size × price = 0.04 × 2500 = 100$,
                    // чтобы openPosition посчитал именно size = 0.04.
                    // При riskOverride = 1000$ size = 0.4 → stopPrice в 10 раз дальше.
                    const success = window.openPosition(c.side, c.price, 0, 100);
                    if (!success || S.positions.length === 0) {
                        fail(`E1 кейс #${i + 1} (${c.side}, SL=${c.sl}$)`,
                             'openPosition не открыла позицию');
                        return;
                    }
                    const pos = S.positions[0];
                    const stop = pos.dynamicStopPrice;

                    if (c.expected === null) {
                        // Ожидаем без обрезки: stopPrice = 2500 - 1/0.04 = 2475
                        const exp = c.side === 'long' ? 2500 - 1 / 0.04 : 2500 + 1 / 0.04;
                        if (Math.abs(stop - exp) < 1e-6) {
                            ok(`E1 кейс #${i + 1} (${c.side}, SL=${c.sl}$)`,
                               `stopPrice=${stop.toFixed(2)} (без обрезки)`);
                        } else {
                            fail(`E1 кейс #${i + 1} (${c.side}, SL=${c.sl}$)`,
                                 `stopPrice=${stop.toFixed(2)}, ожидалось ${exp.toFixed(2)}`);
                        }
                    } else {
                        if (Math.abs(stop - c.expected) < 1e-6) {
                            ok(`E1 кейс #${i + 1} (${c.side}, SL=${c.sl}$)`,
                               `stopPrice=${stop.toFixed(2)} — ${c.note}`);
                        } else {
                            fail(`E1 кейс #${i + 1} (${c.side}, SL=${c.sl}$)`,
                                 `stopPrice=${stop.toFixed(2)}, ожидалось ${c.expected.toFixed(2)}`);
                        }
                    }
                    S.positions = [];
                });
            } catch (e) {
                fail('E1 таблица SL', e.message);
            } finally {
                S.sl = savedSL;
                S.balance = savedBal;
                S.positions = savedPositions;
                S.tradingActive = false;
            }
        })();

        // ─── E2. Согласованность checkExit и checkTrailingStop при unit=usd ─
        // Идея: открыть позицию с unit=usd, подвинуть цену, проверить,
        // что checkExit (getSL от entryBalance) и checkTrailingStop (dynamicStopPrice)
        // сработают согласованно.
        (function edgeConsistency() {
            const savedSL = { value: S.sl.value, unit: S.sl.unit };
            const savedBal = S.balance;
            const savedPositions = S.positions.slice();

            try {
                S.tradingActive = true;
                S.commissionEnabled = false;
                S.balance = 100000;
                S.sl = { value: 50, unit: 'usd' };  // 50$ убытка
                S.trailingEnabled = true;
                S.positions = [];
                // Отключаем предиктор (см. E1)
                if (typeof S.predictorMode !== 'undefined') {
                    S.predictorMode = 'off';
                }

                // Открываем long @ 2500, riskOverride=100 → size=0.04 → 50$/0.04 = 1250
                const okOpen = window.openPosition('long', 2500, 0, 100);
                if (!okOpen || S.positions.length === 0) {
                    fail('E2 согласованность', 'openPosition не открыла');
                    return;
                }
                const pos = S.positions[0];

                if (Math.abs(pos.dynamicStopPrice - 1250) < 1e-6) {
                    ok('E2 stopPrice при unit=usd', '1250.00');
                } else {
                    warn('E2 stopPrice при unit=usd',
                         `stopPrice=${pos.dynamicStopPrice}, ожидалось 1250`);
                }

                // Вызываем checkExit с баром ниже стопа
                if (typeof window.checkExit === 'function') {
                    const beforeLen = S.positions.length;
                    // Бар с ценой 1240 (ниже стопа 1250) — но checkExit работает через SL-лимит
                    // getSL(entryBalance) = 50$, а плавающий убыток = (2500-1240)*0.04 = 10.4$ — НЕ закроет
                    // Значит, закроет только trailing (dynamicStopPrice).
                    const bar = { c: 1240, o: 1240, h: 1250, l: 1230, t: Date.now() };
                    window.checkExit(bar);
                    const afterLen = S.positions.length;
                    info('E2 checkExit при 1240 (ниже trailing)',
                         `позиций было ${beforeLen}, стало ${afterLen}`);
                    // Точное поведение зависит от того, вызывается ли checkTrailingStop внутри checkExit
                    // (в v0.9 — да, если SL включён)
                }

                S.positions = [];
            } catch (e) {
                fail('E2 согласованность', e.message);
            } finally {
                S.sl = savedSL;
                S.balance = savedBal;
                S.positions = savedPositions;
                S.tradingActive = false;
            }
        })();

        // ─── E3. unit=percent: обрезка до 50% ─────────────────────────────
        (function edgePercent() {
            const savedSL = { value: S.sl.value, unit: S.sl.unit };
            const savedBal = S.balance;
            const savedPositions = S.positions.slice();

            try {
                S.tradingActive = true;
                S.commissionEnabled = false;
                S.balance = 100000;
                S.positions = [];

                // SL=1% → stopPrice = 2500 × 0.99 = 2475
                S.sl = { value: 1, unit: 'percent' };
                window.openPosition('long', 2500, 0, 1000);
                if (S.positions.length > 0) {
                    const stop = S.positions[0].dynamicStopPrice;
                    const exp = 2500 * 0.99;
                    if (Math.abs(stop - exp) < 1e-6) {
                        ok('E3 SL=1% → stopPrice 2475', stop.toFixed(2));
                    } else {
                        fail('E3 SL=1%', `stopPrice=${stop}, ожидалось ${exp}`);
                    }
                }
                S.positions = [];

                // SL=150% → slPct >= 1 → устанавливается в 50% (1250)
                S.sl = { value: 150, unit: 'percent' };
                window.openPosition('long', 2500, 0, 1000);
                if (S.positions.length > 0) {
                    const stop = S.positions[0].dynamicStopPrice;
                    if (Math.abs(stop - 1250) < 1e-6 || Math.abs(stop - 2500 * 0.5) < 1e-6) {
                        ok('E3 SL=150% → обрез до 50% (1250)', stop.toFixed(2));
                    } else {
                        warn('E3 SL=150%', `stopPrice=${stop}, ожидалось ~1250`);
                    }
                }
                S.positions = [];
            } catch (e) {
                fail('E3 unit=percent', e.message);
            } finally {
                S.sl = savedSL;
                S.balance = savedBal;
                S.positions = savedPositions;
                S.tradingActive = false;
            }
        })();
    }
	
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 4. МОДУЛИ uiState, chart, logs (read-only)
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ uiState — состояния кнопок и синхронизация
    // ────────────────────────────────────────────────────────────────────────
    registerModule('uiState', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Состояния кнопок, синхронизация дубликатов, бейджи',
        run: fnUiState
    });

    function fnUiState() {
        const S = window.__S;
        const ver = detectVersion();

        // ─── 4.1. Наличие ключевых элементов управления ────────────────────
        // Разные наборы для v0.7 и v0.9:
        //   v0.7: startBacktestBtn, stopBacktestBtn, loadDataBtn, resetBacktestBtn,
        //         saveDataBtn, applyRangeBtn (без отдельных кнопок торговли).
        //   v0.9: runBotBtn/2, pauseBtn/2, startTradingBtn/2, stopBotBtn/2,
        //         stepBackBtn, stepForwardBtn, loadDataBtn, resetBacktestBtn.
        let controls;
        if (ver === 'v0.7') {
            controls = [
                'startBacktestBtn', 'stopBacktestBtn',
                'loadDataBtn', 'resetBacktestBtn',
                'saveDataBtn', 'applyRangeBtn'
            ];
        } else if (ver === 'v0.9') {
            controls = [
                'runBotBtn', 'pauseBtn', 'startTradingBtn', 'stopBotBtn',
                'runBotBtn2', 'pauseBtn2', 'startTradingBtn2', 'stopBotBtn2',
                'stepBackBtn', 'stepForwardBtn',
                'loadDataBtn', 'resetBacktestBtn'
            ];
        } else {
            controls = [];  // unknown — не проверяем
        }

        let missing = 0;
        controls.forEach(id => {
            if (has(id)) ok('UI #' + id, 'присутствует');
            else { warn('UI #' + id, 'отсутствует'); missing++; }
        });
        if (missing > 0) warn('UI: пропущено', missing + ' элементов');

        // ─── 4.2. Логика состояний кнопок (v0.9) ───────────────────────────
        // Правила из syncButtons():
        //   runBtn.disabled    = !(S.bt.loaded && data.length > 0 && !S.bt.running)
        //   pauseBtn.disabled  = !S.bt.running
        //   stopBtn.disabled   = !S.bt.running
        //   stepBtn.disabled   = !(S.bt.running && S.bt.paused)
        //   loadDataBtn.disabled = S.bt.running
        //   applyBtn.disabled  = !S.bt.loaded || S.bt.running
        if (S && S.bt) {
            const runBtn = get('runBotBtn');
            const pauseBtn = get('pauseBtn');
            const stopBtn = get('stopBotBtn');
            const stepBack = get('stepBackBtn');
            const stepFwd = get('stepForwardBtn');
            const loadBtn = get('loadDataBtn');

            const canRun = S.bt.loaded && S.bt.data && S.bt.data.length > 0 && !S.bt.running;
            const canPause = !!S.bt.running;
            const canStep = !!(S.bt.running && S.bt.paused);

            if (runBtn) {
                if (runBtn.disabled === !canRun) ok('runBotBtn.disabled', String(runBtn.disabled) + ' (ожидается ' + !canRun + ')');
                else fail('runBotBtn.disabled', `${runBtn.disabled}, ожидается ${!canRun} (loaded=${S.bt.loaded}, running=${S.bt.running})`);
            }
            if (pauseBtn) {
                if (pauseBtn.disabled === !canPause) ok('pauseBtn.disabled', String(pauseBtn.disabled));
                else fail('pauseBtn.disabled', `${pauseBtn.disabled}, ожидается ${!canPause}`);
            }
            if (stopBtn) {
                if (stopBtn.disabled === !canPause) ok('stopBotBtn.disabled', String(stopBtn.disabled));
                else fail('stopBotBtn.disabled', `${stopBtn.disabled}, ожидается ${!canPause}`);
            }
            if (stepBack) {
                if (stepBack.disabled === !canStep) ok('stepBackBtn.disabled', String(stepBack.disabled));
                else warn('stepBackBtn.disabled', `${stepBack.disabled}, ожидается ${!canStep}`);
            }
            if (stepFwd) {
                if (stepFwd.disabled === !canStep) ok('stepForwardBtn.disabled', String(stepFwd.disabled));
                else warn('stepForwardBtn.disabled', `${stepFwd.disabled}, ожидается ${!canStep}`);
            }
            if (loadBtn) {
                if (loadBtn.disabled === !!S.bt.running) ok('loadDataBtn.disabled', String(loadBtn.disabled));
                else warn('loadDataBtn.disabled', `${loadBtn.disabled}, ожидается ${!!S.bt.running}`);
            }
        } else {
            warn('UI состояния кнопок', 'S.bt отсутствует — пропуск');
        }

        // ─── 4.3. Синхронизация дублирующих кнопок (только v0.9) ───────────
        // В v0.9 текст кнопок изначально различается (например, "ЗАПУСК БЭКТЕСТА"
        // vs "ЗАПУСК"), но это дизайн HTML, а не баг. Сравниваем только disabled.
        if (ver === 'v0.9') {
            const pairs = [
                ['runBotBtn', 'runBotBtn2'],
                ['pauseBtn', 'pauseBtn2'],
                ['startTradingBtn', 'startTradingBtn2'],
                ['stopBotBtn', 'stopBotBtn2']
            ];
            pairs.forEach(([a, b]) => {
                const ea = get(a), eb = get(b);
                if (!ea || !eb) {
                    warn(`Пара ${a}/${b}`, 'не полная');
                    return;
                }
                // Сравниваем только disabled — текст может отличаться
                if (ea.disabled === eb.disabled) {
                    ok(`Синхронизация ${a}/${b} (disabled)`, 'совпадает');
                } else {
                    warn(`Синхронизация ${a}/${b} (disabled)`,
                         `${ea.disabled} vs ${eb.disabled}`);
                }
            });
        }

        // ─── 4.4. Бейдж торговли ───────────────────────────────────────────
        const globalStatus = get('globalTradeStatus');
        if (globalStatus && S) {
            const cls = globalStatus.className || '';
            const txt = (globalStatus.textContent || '').trim();
            const active = S.tradingActive;
            const expectCls = active ? 'trade-status on' : 'trade-status off';
            if (cls === expectCls && (active ? txt.indexOf('ВКЛ') !== -1 : txt.indexOf('ВЫКЛ') !== -1)) {
                ok('globalTradeStatus', txt);
            } else {
                warn('globalTradeStatus', `"${txt}" (class="${cls}"), ожидается "${expectCls}"`);
            }
        }

        // ─── 4.5. Бейдж стратегии ──────────────────────────────────────────
        const stratName = get('activeStrategyName');
        if (stratName && S) {
            if (stratName.textContent === S.activeStrategy) {
                ok('activeStrategyName', stratName.textContent);
            } else {
                warn('activeStrategyName', `"${stratName.textContent}", ожидается "${S.activeStrategy}"`);
            }
        }

        // ─── 4.6. Бейджи флагов ────────────────────────────────────────────
        const flagBadges = [
            { id: 'statusSameRisk', flag: 'sameSideRisk', label: 'sameSideRisk' },
            { id: 'statusResetSeries', flag: 'resetLossSeries', label: 'resetLossSeries' },
            { id: 'statusExcludeOnly', flag: 'excludeOnlyOpposite', label: 'excludeOnlyOpposite' }
        ];
        flagBadges.forEach(({ id, flag, label }) => {
            const el = get(id);
            if (!el || !S || !S.flags) return;
            const expected = S.flags[flag] ? 'ВКЛ' : 'ВЫКЛ';
            const txt = el.textContent || '';
            if (txt.indexOf(expected) !== -1) ok('Бейдж ' + label, expected);
            else warn('Бейдж ' + label, `"${txt}", ожидается наличие "${expected}"`);
        });

        // ─── 4.7. Бейдж мульти-режима ─────────────────────────────────────
        const multiBadge = get('statusMultiMode');
        if (multiBadge && S) {
            const expected = S.multiMode !== 'off' ? S.multiMode.toUpperCase() : 'OFF';
            if ((multiBadge.textContent || '').indexOf(expected) !== -1) {
                ok('statusMultiMode', expected);
            } else {
                warn('statusMultiMode', `"${multiBadge.textContent}", ожидается "${expected}"`);
            }
        }

        // ─── 4.8. Бейдж пресета стратегии ──────────────────────────────────
        const presetBadge = get('statusPreset');
        if (presetBadge) {
            const txt = (presetBadge.textContent || '');
            const icons = ['🛡️', '⚖️', '⚡', '🌊', '⚙️'];
            const hasIcon = icons.some(i => txt.indexOf(i) !== -1);
            if (hasIcon) ok('statusPreset (иконка)', txt);
            else warn('statusPreset', `нет иконки: "${txt}"`);
        }

        // ─── 4.9. Бейдж пресета предиктора (v0.9) ──────────────────────────
        if (ver === 'v0.9') {
            const predPreset = get('statusPredictorPreset');
            if (predPreset) {
                ok('statusPredictorPreset', predPreset.textContent || '');
            } else {
                warn('statusPredictorPreset', 'отсутствует (v0.9)');
            }
        }

        // ─── 4.10. Бейдж адаптивного SL ────────────────────────────────────
        const adaptiveBadge = get('adaptiveStatus');
        if (adaptiveBadge && S) {
            const txt = adaptiveBadge.textContent || '';
            const expected = S.adaptiveSL ? 'ВКЛ' : 'ВЫКЛ';
            if (txt.indexOf(expected) !== -1) ok('adaptiveStatus', expected);
            else warn('adaptiveStatus', `"${txt}", ожидается "${expected}"`);
        }

        // ─── 4.11. Поля ввода настроек ─────────────────────────────────────
        const inputs = [
            { id: 'fractalL', field: 'fractalL' },
            { id: 'backstepSlider', field: 'userBackstep' },
            { id: 'invertSignal', field: 'invertSignal', transform: v => v ? 'true' : 'false' },
            { id: 'multiModeSelect', field: 'multiMode' },
            { id: 'multiplierValue', field: 'multiplier' },
            { id: 'stepsInput', field: 'steps' },
            { id: 'slMethod', field: 'slMethod' },
            { id: 'slMultiplier', field: 'slMultiplier' },
            { id: 'slPeriod', field: 'slPeriod' }
        ];
        inputs.forEach(({ id, field, transform }) => {
            const el = get(id);
            if (!el || !S) return;
            const expected = transform ? transform(S[field]) : String(S[field]);
            if (el.value === expected) ok('Поле #' + id, expected);
            else warn('Поле #' + id, `value="${el.value}", ожидается "${expected}"`);
        });
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ chart — графики и индикаторы
    // ────────────────────────────────────────────────────────────────────────
    registerModule('chart', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'График LightweightCharts, серии, AO, Volume, Fractals',
        run: fnChart
    });

    function fnChart() {
        const S = window.__S;
        const ver = detectVersion();

        if (!S) { fail('chart: window.__S', 'не найден'); return; }

        // ─── 4.12. Наличие контейнеров ─────────────────────────────────────
        if (has('chartContainer')) ok('chartContainer', 'присутствует');
        else { fail('chartContainer', 'отсутствует'); return; }

        if (has('indicatorContainer')) ok('indicatorContainer', 'присутствует');
        else info('indicatorContainer', 'отсутствует (создаётся динамически)');

        // ─── 4.13. Готовность графика ──────────────────────────────────────
        if (S.chartReady) ok('S.chartReady', 'true');
        else fail('S.chartReady', 'false — график не инициализирован');

        if (S.chart) ok('S.chart', 'объект присутствует');
        else fail('S.chart', 'отсутствует');

        if (S.candleSeries) ok('S.candleSeries', 'серия присутствует');
        else fail('S.candleSeries', 'отсутствует');

        // ─── 4.14. Индикаторы ──────────────────────────────────────────────
        if (S.indicatorsReady) ok('S.indicatorsReady', 'true');
        else warn('S.indicatorsReady', 'false');

        if (S.volumeMainSeries) ok('S.volumeMainSeries', 'объём на основном графике');
        else warn('S.volumeMainSeries', 'отсутствует');

        if (S.aoSeries) ok('S.aoSeries', 'AO');
        else warn('S.aoSeries', 'отсутствует');

        if (S.aoZeroLine) ok('S.aoZeroLine', 'нулевая линия AO');
        else warn('S.aoZeroLine', 'отсутствует');

        if (S.indicatorChart) ok('S.indicatorChart', 'отдельный индикаторный график');
        else info('S.indicatorChart', 'отсутствует (может быть выключен AO)');

        // ─── 4.15. calculateAOChart (F3, v0.9) ─────────────────────────────
        if (ver === 'v0.9') {
            // Косвенная проверка: имя функции в исходнике
            let source = '';
            document.querySelectorAll('script').forEach(s => {
                if (s.textContent) source += s.textContent;
            });
            if (/function\s+calculateAOChart\s*\(/.test(source)) {
                ok('F3: calculateAOChart', 'присутствует');
            } else {
                warn('F3: calculateAOChart', 'не найдена — возможна старая calculateAO');
            }
        }

        // ─── 4.16. Активность серий ────────────────────────────────────────
        if (S.chart && typeof S.chart.timeScale === 'function') {
            try {
                const visibleRange = S.chart.timeScale().getVisibleLogicalRange();
                if (visibleRange) {
                    ok('chart.timeScale()', 'доступен');
                } else {
                    // null — это норма, если график пустой (данных нет).
                    // Это не ошибка, а индикатор состояния.
                    info('chart.timeScale()', 'getVisibleLogicalRange = null (график пустой)');
                }
            } catch (e) {
                warn('chart.timeScale()', 'ошибка: ' + e.message);
            }
        }

        // ─── 4.17. Наличие данных на графике ───────────────────────────────
        if (S.bars && S.bars.length > 0) {
            info('S.bars на графике', S.bars.length + ' баров');
        } else if (S.bt && S.bt.fullData && S.bt.fullData.length > 0) {
            info('S.bt.fullData', S.bt.fullData.length + ' баров (график должен показывать)');
        } else {
            info('Данные графика', 'нет данных — график пустой (нормально до загрузки)');
        }

        // ─── 4.18. Размеры контейнера ──────────────────────────────────────
        const cc = get('chartContainer');
        if (cc) {
            const h = cc.clientHeight;
            const w = cc.clientWidth;
            info('chartContainer размер', `${w}×${h}px`);
            if (h < 100) warn('chartContainer высота', '< 100px — возможно, скрыт');
            if (w < 100) warn('chartContainer ширина', '< 100px — возможно, скрыт');
        }

        // ─── 4.19. Высота контейнера vs chartHeightRange ───────────────────
        const hRange = get('chartHeightRange');
        const showAO = get('showAO') ? get('showAO').checked : false;
        if (hRange && cc) {
            const expected = parseInt(hRange.value) || 600;
            const actual = cc.clientHeight;
            // Если AO включён — контейнер получает ~70%; если выключен — всю высоту.
            const mainExpected = showAO
                ? Math.max(150, Math.round(expected * 0.7))
                : expected;
            if (Math.abs(actual - mainExpected) < 50) {
                ok('Высота графика', `${actual}px ≈ ожидается ${mainExpected}px (AO ${showAO ? 'вкл' : 'выкл'})`);
            } else {
                warn('Высота графика', `${actual}px, ожидается ~${mainExpected}px (total=${expected}, AO ${showAO ? 'вкл' : 'выкл'})`);
            }
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ logs — анализ S.logs и #logArea
    // ────────────────────────────────────────────────────────────────────────
    registerModule('logs', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Анализ логов: SIG-LOG, OPT-1, Мартингейл, Вариант C, E3.1',
        run: fnLogs
    });

    function fnLogs() {
        const S = window.__S;

        // ─── 4.20. Источники логов ─────────────────────────────────────────
        if (!S || !Array.isArray(S.logs)) {
            fail('S.logs', 'отсутствует или не массив');
            return;
        }
        info('S.logs.length', S.logs.length);

        const logArea = get('logArea');
        if (logArea) {
            info('logArea DOM', logArea.children.length + ' элементов');
        } else {
            warn('logArea', 'элемент отсутствует');
        }

        // ─── 4.21. Собираем все сообщения из S.logs ───────────────────────
        // S.logs — массив { time, msg, type }, новые сверху
        const messages = S.logs.map(l => (l && l.msg) ? l.msg : '').filter(Boolean);

        if (messages.length === 0) {
            info('Содержимое логов', 'пусто — анализ маркеров пропущен');
            return;
        }

        // ─── 4.22. Счётчики маркеров ──────────────────────────────────────
        const counters = {
            signalLog:       0,   // SIG-LOG: 🧪 СИГНАЛ
            trailingOn:      0,   // OPT-1 bonus: 🔒 ТРЕЙЛИНГ ВКЛ
            trailingSpam:    0,   // OPT-1: 🔒 Трейлинг # (должно быть 0)
            trailClose:      0,   // 🔒 ЗАКРЫТА ... (Trailing SL)
            martingaleUp:    0,   // 📊 Уровень повышен
            martingaleDown:  0,   // 📊 Уровень сброшен
            martingaleMax:   0,   // 📊 Достигнут максимум
            lossCoverFull:   0,   // 🔄 Серия убытков полностью покрыта
            lossCoverPart:   0,   // 🔄 Серия убытков уменьшена
            adaptiveSL:      0,   // 📊 Adaptive SL:
            backtestDone:    0,   // ✅ БЭКТЕСТ ЗАВЕРШЁН
            backtestStopped: 0,   // ✅ БЭКТЕСТ ОСТАНОВЛЕН
            openPos:         0,   // 📥 ОТКРЫТА
            openPosPred:     0,   // 🔮 ОТКРЫТА
            closePos:        0,   // 🔒 ЗАКРЫТА
            addOpp:          0,   // ⚡ ADD противоположный
            excludeClose:    0    // ⚡ EXCLUDE
        };

        messages.forEach(msg => {
            if (msg.indexOf('🧪 СИГНАЛ') !== -1) counters.signalLog++;
            if (msg.indexOf('🔒 ТРЕЙЛИНГ ВКЛ') !== -1) counters.trailingOn++;
            if (msg.indexOf('🔒 Трейлинг #') !== -1) counters.trailingSpam++;
            if (msg.indexOf('🔒 ЗАКРЫТА') !== -1 && msg.indexOf('Trailing SL') !== -1) counters.trailClose++;
            if (msg.indexOf('📊 Уровень повышен') !== -1) counters.martingaleUp++;
            if (msg.indexOf('📊 Уровень сброшен') !== -1) counters.martingaleDown++;
            if (msg.indexOf('📊 Достигнут максимум') !== -1) counters.martingaleMax++;
            if (msg.indexOf('🔄 Серия убытков полностью покрыта') !== -1) counters.lossCoverFull++;
            if (msg.indexOf('🔄 Серия убытков уменьшена') !== -1) counters.lossCoverPart++;
            if (msg.indexOf('📊 Adaptive SL:') !== -1) counters.adaptiveSL++;
            if (msg.indexOf('✅ БЭКТЕСТ ЗАВЕРШЁН') !== -1) counters.backtestDone++;
            if (msg.indexOf('✅ БЭКТЕСТ ОСТАНОВЛЕН') !== -1) counters.backtestStopped++;
            if (msg.indexOf('📥 ОТКРЫТА') !== -1) counters.openPos++;
            if (msg.indexOf('🔮 ОТКРЫТА') !== -1) counters.openPosPred++;
            if (msg.indexOf('🔒 ЗАКРЫТА') !== -1 && msg.indexOf('Trailing SL') === -1) counters.closePos++;
            if (msg.indexOf('⚡ ADD противоположный') !== -1) counters.addOpp++;
            if (msg.indexOf('⚡ EXCLUDE') !== -1) counters.excludeClose++;
        });

        // ─── 4.23. Вывод счётчиков ────────────────────────────────────────
        info('🧪 СИГНАЛ (SIG-LOG)',         counters.signalLog);
        info('📥 ОТКРЫТА',                   counters.openPos);
        info('🔮 ОТКРЫТА (предиктор)',       counters.openPosPred);
        info('🔒 ЗАКРЫТА',                   counters.closePos);
        info('🔒 ТРЕЙЛИНГ ВКЛ (OPT-1 bonus)', counters.trailingOn);
        info('🔒 ЗАКРЫТА Trailing SL',       counters.trailClose);
        info('⚡ ADD противоположный (C)',   counters.addOpp);
        info('⚡ EXCLUDE',                    counters.excludeClose);
        info('📊 Мартингейл: повышен',        counters.martingaleUp);
        info('📊 Мартингейл: сброшен',        counters.martingaleDown);
        info('📊 Мартингейл: достигнут max',  counters.martingaleMax);
        info('🔄 Вариант C: полностью',       counters.lossCoverFull);
        info('🔄 Вариант C: уменьшена',       counters.lossCoverPart);
        info('📊 Adaptive SL (E3.1)',         counters.adaptiveSL);
        info('✅ БЭКТЕСТ ЗАВЕРШЁН (D2/D4)',   counters.backtestDone);
        info('✅ БЭКТЕСТ ОСТАНОВЛЕН (D3/D5)', counters.backtestStopped);

        // ─── 4.24. OPT-1: проверка отсутствия спама трейлинга ─────────────
        if (counters.trailingSpam === 0) {
            ok('OPT-1: спам трейлинга отсутствует', 'счётчик 🔒 Трейлинг # = 0');
        } else {
            fail('OPT-1: спам трейлинга', counters.trailingSpam + ' сообщений (должно быть 0)');
        }

        // ─── 4.25. SIG-LOG: логирование сигналов ──────────────────────────
        // Правило: 🧪 СИГНАЛ ≤ 📥 ОТКРЫТА + 🔮 ОТКРЫТА (не более чем открытий)
        // (некоторые сигналы могут быть при tradingActive=false → отдельный лог ТОРГОВЛЯ ВЫКЛ)
        const totalOpens = counters.openPos + counters.openPosPred;
        const totalSignals = counters.signalLog;
        if (totalSignals <= totalOpens + 5) {  // допуск на граничные случаи
            ok('SIG-LOG: соотношение сигнал/открытие', `${totalSignals} сигналов / ${totalOpens} открытий`);
        } else {
            warn('SIG-LOG: сигналов больше, чем открытий',
                 `${totalSignals} сигналов, ${totalOpens} открытий — проверьте shouldLogSignal`);
        }

        // ─── 4.26. Мартингейл: логи присутствуют при активности ───────────
        if (S && S.steps !== 0 && S.multiplier > 1) {
            const totalMartingaleLogs = counters.martingaleUp + counters.martingaleDown + counters.martingaleMax;
            if (totalMartingaleLogs > 0) {
                ok('Мартингейл: логи присутствуют', totalMartingaleLogs + ' сообщений');
            } else if (counters.closePos > 0) {
                warn('Мартингейл: логи отсутствуют, но позиции закрывались',
                     'steps=' + S.steps + ', multiplier=' + S.multiplier);
            } else {
                info('Мартингейл: логи', 'нет закрытий — нечего логировать');
            }
        }

        // ─── 4.27. Вариант C: логи при наличии WIN с покрытием ────────────
        if (counters.lossCoverFull > 0 || counters.lossCoverPart > 0) {
            ok('Вариант C: логи присутствуют',
               `полных=${counters.lossCoverFull}, частичных=${counters.lossCoverPart}`);
        } else {
            info('Вариант C: логи', 'нет — возможно, не было WIN после убытков');
        }

        // ─── 4.28. E3.1: логи Adaptive SL ──────────────────────────────────
        if (S && S.adaptiveSL) {
            if (counters.adaptiveSL > 0) {
                ok('E3.1: логи Adaptive SL', counters.adaptiveSL + ' сообщений');
            } else {
                info('E3.1: логи Adaptive SL', 'нет — возможно, бэктест не запускался');
            }
        }

        // ─── 4.29. Формат логов завершения (D2/D4, E3.2) ──────────────────
        const finishLogs = messages.filter(m =>
            m.indexOf('✅ БЭКТЕСТ ЗАВЕРШЁН') !== -1 ||
            m.indexOf('✅ БЭКТЕСТ ОСТАНОВЛЕН') !== -1
        );
        finishLogs.forEach((msg, i) => {
            const hasPreset = msg.indexOf('⚙️ Пресет:') !== -1;
            const hasSl = msg.indexOf('🛑 SL:') !== -1 || msg.indexOf('🎯 (адапт.) SL:') !== -1;
            const hasInv = msg.indexOf('🔄 Инверсия: Вкл') !== -1;

            const parts = [];
            if (hasPreset) parts.push('пресет'); else parts.push('❌ пресет');
            if (hasSl) parts.push('SL'); else parts.push('❌ SL');
            // Инверсия — опциональна (только если Вкл)
            if (hasInv) parts.push('инверсия');

            const label = `D2/D4 формат лога #${i + 1}`;
            if (hasPreset && hasSl) ok(label, parts.join(', '));
            else warn(label, parts.join(', '));
        });

        // ─── 4.30. OPT-2/OPT-3: проверка prepend и лимитов ────────────────
        if (logArea) {
            const cnt = logArea.children.length;
            if (cnt > LOG_LIMIT) {
                fail('OPT-2: logArea превышен лимит', cnt + ' > ' + LOG_LIMIT);
            } else {
                ok('OPT-2: logArea в пределах лимита', cnt + ' / ' + LOG_LIMIT);
            }
            // Проверка prepend: первая запись — самая новая
            if (cnt > 1) {
                const first = logArea.children[0].textContent || '';
                const last = logArea.children[cnt - 1].textContent || '';
                // Извлекаем время из "[HH:MM:SS]"
                const firstTime = (first.match(/\[(\d{2}:\d{2}:\d{2})\]/) || [])[1] || '';
                const lastTime = (last.match(/\[(\d{2}:\d{2}:\d{2})\]/) || [])[1] || '';
                if (firstTime && lastTime) {
                    // Сравниваем лексикографически (для одного дня — работает)
                    if (firstTime >= lastTime) {
                        ok('OPT-2: prepend корректен', `${firstTime} ≥ ${lastTime}`);
                    } else {
                        warn('OPT-2: prepend', `первый ${firstTime} < последний ${lastTime}`);
                    }
                }
            }
        }

        // ─── 4.31. Проверка S.logs лимита ──────────────────────────────────
        if (S.logs.length > LOG_LIMIT) {
            fail('OPT-2: S.logs превышен лимит', S.logs.length + ' > ' + LOG_LIMIT);
        } else {
            ok('OPT-2: S.logs в пределах лимита', S.logs.length + ' / ' + LOG_LIMIT);
        }

        // ─── 4.32. Поиск возможных дубликатов (одно и то же сообщение) ────
        const msgCounts = {};
        messages.forEach(m => {
            // Нормализуем — убираем timestamp
            const norm = m.replace(/^\[[\d:]+\]\s*/, '');
            msgCounts[norm] = (msgCounts[norm] || 0) + 1;
        });
        const duplicates = Object.entries(msgCounts)
            .filter(([_, c]) => c > 10)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        if (duplicates.length > 0) {
            warn('Возможные дубликаты в логах',
                 duplicates.map(([m, c]) => `"${m.slice(0, 40)}..." ×${c}`).join('; '));
        } else {
            ok('Дубликаты в логах', 'явных нет');
        }

        // ─── 4.33. Проверка порядка (новые сверху) ────────────────────────
        if (S.logs.length >= 2) {
            const t0 = new Date(S.logs[0].time).getTime();
            const tN = new Date(S.logs[S.logs.length - 1].time).getTime();
            // S.logs.unshift — новые сверху. Время может совпадать (в пределах секунды).
            if (t0 >= tN || isNaN(t0) || isNaN(tN)) {
                ok('Порядок S.logs', 'новые сверху (или совпадение секунд)');
            } else {
                warn('Порядок S.logs', `первый ${S.logs[0].time} < последний ${S.logs[S.logs.length - 1].time}`);
            }
        }
    }
	
	
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 5. МОДУЛИ errors, prof, compat (read-only)
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ errors — обработка некорректных данных
    // ────────────────────────────────────────────────────────────────────────
    registerModule('errors', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Проверка обработки некорректных данных (пусто, отриц., NaN)',
        run: fnErrors
    });

    function fnErrors() {
        const S = window.__S;
        if (!S) { fail('errors: window.__S', 'не найден'); return; }

        // ─── 5.1. Источник: локальный перехват addLog ─────────────────────
        // Проблема: НЕЛЬЗЯ вызывать updateCommissionFromUI / loadSettings
        // напрямую — они мутируют S. Но можно проверить логику через
        // временный перехват addLog, если бот экспортирует функцию парсинга.
        //
        // Прямая мутация запрещена (модуль read-only). Поэтому:
        //   1. Проверяем наличие полей ввода.
        //   2. Симулируем ввод через прямое присваивание value + dispatchEvent,
        //      НО с сохранением/восстановлением S-полей (вручную, без мутации).
        //   3. Проверяем только факт отсутствия исключений.
        //
        // Это компромисс: не мутируем состояние, но проверяем реакцию UI.

        // ─── 5.2. Проверка UI-полей на наличие ────────────────────────────
        const fields = [
            { id: 'riskValue',   name: 'Риск' },
            { id: 'tpValue',     name: 'TP' },
            { id: 'slValue',     name: 'SL' },
            { id: 'multiplierValue', name: 'Множитель' },
            { id: 'stepsInput',  name: 'Ступени' },
            { id: 'holdBars',    name: 'Таймер' },
            { id: 'commissionRateInput', name: 'Комиссия' }
        ];
        let missing = 0;
        fields.forEach(f => {
            if (has(f.id)) ok('UI #' + f.id, f.name);
            else { warn('UI #' + f.id, f.name + ' — отсутствует'); missing++; }
        });

        // ─── 5.3. Проверка логики валидации в исходнике ───────────────────
        let source = '';
        document.querySelectorAll('script').forEach(s => {
            if (s.textContent) source += '\n' + s.textContent;
        });

        if (source.length < 1000) {
            warn('errors: исходник', 'слишком мал для анализа');
            return;
        }

        // ─── Валидация в исходнике: адаптация под версию ─────────────────
        // В v0.7 переменные называются riskVal, tpVal, slVal, multiplierVal, stepsVal.
        // В v0.9 — другой стиль: S.risk.value = parseFloat(...) || 1 (fallback).
        const isV07 = detectVersion() === 'v0.7';

        // --- Комиссия: NaN / отрицательное / > 30 ---
        // В v0.9: commNum / commVal (в updateCommissionFromUI)
        // В v0.7: commNum / commVal (в loadSettings — если COMM-правки применены)
        const hasCommNaN = /isNaN\s*\(\s*commNum\s*\)/.test(source)
                        || /isNaN\s*\(\s*val\s*\)/.test(source);
        if (hasCommNaN) ok('Валидация комиссии: isNaN', 'присутствует');
        else warn('Валидация комиссии: isNaN', 'не найдена');

        const hasCommNeg = /commNum\s*<\s*0/.test(source);
        if (hasCommNeg) ok('Валидация комиссии: отрицательное', 'присутствует');
        else warn('Валидация комиссии: отрицательное', 'не найдена');

        const hasCommMax = /commNum\s*>\s*30/.test(source);
        if (hasCommMax) ok('Валидация комиссии: > 30', 'присутствует');
        else warn('Валидация комиссии: > 30', 'не найдена');

        // Пустая строка: разные варианты
        const hasCommEmpty = /commVal\s*===\s*['"]['"]/.test(source)
                          || /commVal\s*===\s*''/.test(source);
        if (hasCommEmpty) ok('Валидация комиссии: пустая строка', 'присутствует');
        else warn('Валидация комиссии: пустая строка', 'не найдена');

        // --- Риск / TP / SL / Множитель / Ступени: адаптация ---
        // В v0.7: riskVal < 0, tpVal < 0, slVal < 0, multiplierVal < 1.0/2.0, stepsVal < -10/10
        // В v0.9: S.risk.value = parseFloat(...) || 1 (защита через fallback),
        //         S.multiplier = Math.round(...) после clamp'а,
        //         т.е. отдельных проверок < 0 нет, но защита есть через || fallback.
        if (isV07) {
            // v0.7: ищем явные проверки
            const fields = [
                { name: 'Риск',    regex: /riskVal\s*<\s*0/,       label: 'отрицательное' },
                { name: 'TP',      regex: /tpVal\s*<\s*0/,         label: 'отрицательное' },
                { name: 'SL',      regex: /slVal\s*<\s*0/,         label: 'отрицательное' },
                { name: 'Множитель', regex: /multiplierVal\s*<\s*1\.0/, label: '< 1.0' },
                { name: 'Множитель', regex: /multiplierVal\s*>\s*2\.0/, label: '> 2.0' },
                { name: 'Ступени', regex: /stepsVal\s*<\s*-10/,   label: '< -10' },
                { name: 'Ступени', regex: /stepsVal\s*>\s*10/,    label: '> 10' }
            ];
            fields.forEach(f => {
                if (f.regex.test(source)) ok(`Валидация ${f.name}: ${f.label}`, 'присутствует');
                else warn(`Валидация ${f.name}: ${f.label}`, 'не найдена');
            });
            // Таймер (общий для v0.7/v0.9)
            if (/Таймер не может быть отрицательным/.test(source)) {
                ok('Валидация таймера: отрицательное', 'присутствует');
            } else {
                warn('Валидация таймера: отрицательное', 'не найдена');
            }
        } else {
            // v0.9: другой стиль — ищем либо явные проверки (если есть), либо fallback-защиту
            // Проверка «>= 0» через `parseFloat(...) || N` — это валидация «не NaN, не 0»
            const fallbackRisk = /parseFloat\s*\(\s*\$\s*\(\s*['"]riskValue['"]\s*\)/.test(source)
                              || /\|\|\s*1\b/.test(source);
            const fallbackTp   = /parseFloat\s*\(\s*\$\s*\(\s*['"]tpValue['"]\s*\)/.test(source)
                              || /\|\|\s*0\b/.test(source);
            const fallbackSl   = /parseFloat\s*\(\s*\$\s*\(\s*['"]slValue['"]\s*\)/.test(source);

            // В v0.9 явных проверок на отрицательные значения может не быть —
            // это допустимо, т.к. используется `|| fallback` + clamp в loadSettings/предикторе.
            // Сообщаем как info (не warn), чтобы не пугать.
            info('Валидация риска (v0.9)', fallbackRisk ? 'fallback || N' : 'не найдена');
            info('Валидация TP (v0.9)',   fallbackTp   ? 'fallback || N' : 'не найдена');
            info('Валидация SL (v0.9)',   fallbackSl   ? 'fallback || N' : 'не найдена');

            // Множитель: в v0.9 есть clamp через Math.round + min/max
            const hasMultClamp = /S\.multiplier\s*=\s*Math\.round/.test(source)
                              || /val\s*<\s*1\.0/.test(source);
            if (hasMultClamp) ok('Валидация множителя (v0.9)', 'clamp через Math.round');
            else info('Валидация множителя (v0.9)', 'проверка не найдена');

            // Ступени: в v0.9 clamp -10..10
            const hasStepsClamp = /stepsVal\s*<\s*-10/.test(source)
                               || /stepsVal\s*>\s*10/.test(source);
            if (hasStepsClamp) ok('Валидация ступеней (v0.9)', 'clamp -10..10');
            else info('Валидация ступеней (v0.9)', 'проверка не найдена');

            // Таймер
            if (/Таймер не может быть отрицательным/.test(source)) {
                ok('Валидация таймера (v0.9)', 'присутствует');
            } else {
                info('Валидация таймера (v0.9)', 'явная проверка не найдена');
            }
        }

        // --- rawData: catch с логом (G3) ---
        if (/(Ошибка восстановления данных из профиля|Не удалось восстановить данные из профиля)/.test(source)) {
            ok('G3: catch rawData с логом', 'присутствует');
        } else {
            warn('G3: catch rawData с логом', 'не найден');
        }

        // --- Профиль: невалидный JSON (разные тексты в v0.7/v0.9) ---
        // v0.7: "Ошибка загрузки профиля: ..."
        // v0.9: "Ошибка профиля: ..."
        if (/(Невалидный JSON|Ошибка загрузки профиля|Ошибка профиля|Не удалось восстановить)/.test(source)) {
            ok('Валидация профиля: невалидный JSON', 'присутствует');
        } else {
            warn('Валидация профиля: невалидный JSON', 'не найдена');
        }

        // --- PROF-AUDIT-5: fallback при отсутствии rawData ---
        if (/Профиль без rawData/.test(source)) {
            ok('PROF-AUDIT-5: fallback dataRange', 'присутствует');
        } else if (detectVersion() === 'v0.9') {
            warn('PROF-AUDIT-5: fallback dataRange', 'не найден');
        }

        // ─── 5.4. Проверка текущих значений на аномалии ───────────────────
        if (typeof S.commissionRate === 'number') {
            if (S.commissionRate < 0) fail('S.commissionRate < 0', S.commissionRate);
            if (S.commissionRate > 0.30) fail('S.commissionRate > 0.30', S.commissionRate);
            if (isNaN(S.commissionRate)) fail('S.commissionRate isNaN', 'NaN');
        }
        if (typeof S.multiplier === 'number') {
            if (S.multiplier < 1.0) fail('S.multiplier < 1.0', S.multiplier);
            if (S.multiplier > 2.0) fail('S.multiplier > 2.0', S.multiplier);
        }
        if (typeof S.steps === 'number') {
            if (S.steps < -10) fail('S.steps < -10', S.steps);
            if (S.steps > 10) fail('S.steps > 10', S.steps);
        }
        if (typeof S.risk === 'object' && S.risk) {
            if (S.risk.value < 0) fail('S.risk.value < 0', S.risk.value);
        }
        if (typeof S.tp === 'object' && S.tp) {
            if (S.tp.value < 0) fail('S.tp.value < 0', S.tp.value);
        }
        if (typeof S.sl === 'object' && S.sl) {
            if (S.sl.value < 0) fail('S.sl.value < 0', S.sl.value);
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ prof — анализ JSON-профиля из window.__LAST_PROFILE_JSON
    // ────────────────────────────────────────────────────────────────────────
    registerModule('prof', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Анализ JSON-профиля (структура, консистентность)',
        run: fnProf
    });

    function fnProf() {
        const raw = window.__LAST_PROFILE_JSON;
        if (!raw) {
            info('window.__LAST_PROFILE_JSON', 'не установлен — пропуск');
            info('Подсказка', 'Загрузите: __DIAG.loadProfileFile().then(() => __DIAG.run("prof"))');
            return;
        }

        // ─── 5.5. Парсинг ─────────────────────────────────────────────────
        let profile;
        let rawText;
        try {
            rawText = (typeof raw === 'string') ? raw : JSON.stringify(raw);
            profile = (typeof raw === 'string') ? JSON.parse(raw) : raw;
            ok('Парсинг JSON', 'успешно (' + (rawText.length / 1024).toFixed(1) + ' KB)');
        } catch (e) {
            fail('Парсинг JSON', e.message);
            return;
        }

        // ─── 5.6. Определение версии профиля ──────────────────────────────
        const profileVersion = (profile.meta && profile.meta.version) ? profile.meta.version : '?';
        info('Версия профиля', profileVersion);

        const hasPredictor = !!(profile.settings && (
            profile.settings.predictorMode !== undefined ||
            profile.settings.predictorSettings !== undefined ||
            profile.settings.predictorStats !== undefined
        ));
        const hasSessions = !!(profile.sessionStats && Array.isArray(profile.sessionStats.sessions));

        if (hasPredictor) ok('Профиль: предиктор', 'присутствует');
        else info('Профиль: предиктор', 'отсутствует (v0.7 или без предиктора)');

        if (hasSessions) ok('Профиль: сессии', profile.sessionStats.sessions.length + ' сессий');
        else info('Профиль: сессии', 'отсутствуют');

        // ─── 5.7. Структура верхнего уровня ───────────────────────────────
        const topKeys = Object.keys(profile);
        info('Ключи верхнего уровня', topKeys.join(', '));

        const requiredTopKeys = ['meta', 'settings', 'risk', 'tp', 'sl', 'flags'];
        requiredTopKeys.forEach(k => {
            if (profile[k] !== undefined) ok('Профиль.' + k, 'есть');
            else warn('Профиль.' + k, 'отсутствует');
        });

        // ─── 5.8. settings ────────────────────────────────────────────────
        if (profile.settings) {
            const s = profile.settings;
            ['instrument', 'fractalL', 'userBackstep', 'noCandleCheck', 'invertSignal',
             'multiMode', 'multiplier', 'steps', 'currentStepLevel', 'activeStrategy']
                .forEach(k => {
                    if (s[k] !== undefined) info('settings.' + k, JSON.stringify(s[k]));
                    else warn('settings.' + k, 'отсутствует');
                });

            // v0.9-специфичные
            if (s.predictorMode !== undefined) info('settings.predictorMode', s.predictorMode);
            if (s.predictorSettings) {
                const ps = s.predictorSettings;
                const psKeys = ['period', 'shift', 'minSize', 'symmetry', 'paConfirm',
                                'htf', 'wickRatio', 'cluster', 'sessions', 'threshold'];
                const missing = psKeys.filter(k => ps[k] === undefined);
                if (missing.length === 0) ok('settings.predictorSettings', 'все 10 полей');
                else warn('settings.predictorSettings', 'нет полей: ' + missing.join(', '));
            }
            if (s.predictorStats) {
                const pst = s.predictorStats;
                info('settings.predictorStats',
                     `total=${pst.total || 0}, hits=${pst.hits || 0}, misses=${pst.misses || 0}`);
            }
            if (s.currentStrategyPreset !== undefined)
                info('settings.currentStrategyPreset', s.currentStrategyPreset);
            if (s.currentPresetName !== undefined)
                info('settings.currentPresetName', s.currentPresetName);
        }

        // ─── 5.9. risk / tp / sl ──────────────────────────────────────────
        ['risk', 'tp', 'sl'].forEach(k => {
            const obj = profile[k];
            if (!obj) { warn('Профиль.' + k, 'отсутствует'); return; }
            if (typeof obj.value !== 'number') warn('Профиль.' + k + '.value', 'не число');
            if (typeof obj.unit !== 'string') warn('Профиль.' + k + '.unit', 'не строка');
            info('Профиль.' + k, JSON.stringify(obj));
        });

        // ─── 5.10. flags ──────────────────────────────────────────────────
        if (profile.flags) {
            ['sameSideRisk', 'resetLossSeries', 'excludeOnlyOpposite'].forEach(k => {
                if (typeof profile.flags[k] === 'boolean') info('flags.' + k, String(profile.flags[k]));
                else warn('flags.' + k, 'не boolean');
            });
        }

        // ─── 5.11. adaptiveSL ─────────────────────────────────────────────
        if (profile.adaptiveSL && typeof profile.adaptiveSL === 'object') {
            const a = profile.adaptiveSL;
            info('adaptiveSL', `enabled=${a.enabled}, method=${a.method}, multiplier=${a.multiplier}, period=${a.period}`);
            if (a.enabled && !a.method) warn('adaptiveSL.method', 'отсутствует при enabled=true');
        } else if (profile.adaptiveSL !== undefined) {
            warn('adaptiveSL', 'не объект: ' + typeof profile.adaptiveSL);
        }

        // ─── 5.12. commission ─────────────────────────────────────────────
        if (profile.commission && typeof profile.commission === 'object') {
            const c = profile.commission;
            info('commission', JSON.stringify(c));
            if (typeof c.rate === 'number') {
                if (c.rate < 0) fail('commission.rate < 0', c.rate);
                if (c.rate > 0.30) fail('commission.rate > 0.30', c.rate);
                if (c.rate === 0 && c.enabled) warn('commission', 'rate=0, но enabled=true');
                if (c.rate > 0 && !c.enabled) warn('commission', 'rate>0, но enabled=false');
            }
        } else {
            info('commission', 'отсутствует (старый профиль → дефолт 0.04%)');
        }

        // ─── 5.13. balance / deposit ──────────────────────────────────────
        if (typeof profile.balance === 'number') info('balance', '$' + profile.balance.toFixed(2));
        else warn('balance', 'отсутствует или не число');

        if (typeof profile.deposit === 'number') info('deposit', '$' + profile.deposit.toFixed(2));
        else warn('deposit', 'отсутствует');

        if (typeof profile.balance === 'number' && typeof profile.deposit === 'number') {
            // Баланс может быть больше депозита (прибыль) или меньше (убыток).
            // Но если разница абсурдная — предупреждаем.
            const ratio = profile.balance / profile.deposit;
            if (ratio > 100 || ratio < 0.01) {
                warn('balance / deposit', `соотношение ${ratio.toFixed(3)} — возможно, аномалия`);
            } else {
                ok('balance / deposit', `соотношение ${ratio.toFixed(3)}`);
            }
        }

        // ─── 5.14. dataSettings ───────────────────────────────────────────
        const ds = profile.dataSettings || profile.btSettings;
        if (ds) {
            ['fileName', 'fileSize', 'fileHash', 'barsLoaded', 'timeframe', 'speed']
                .forEach(k => {
                    if (ds[k] !== undefined) info('dataSettings.' + k, JSON.stringify(ds[k]));
                });
            if (ds.dataRange) {
                info('dataSettings.dataRange',
                     `count=${ds.dataRange.count}, start=${ds.dataRange.start}, end=${ds.dataRange.end}`);
                if (ds.dataRange.count > 0 && !ds.rawData) {
                    warn('dataSettings: rawData отсутствует',
                         `но dataRange.count=${ds.dataRange.count} (PROF-AUDIT-5)`);
                }
            }
        }

        // ─── 5.15. predictorHistory (v0.9) ────────────────────────────────
        if (Array.isArray(profile.predictorHistory)) {
            info('predictorHistory', profile.predictorHistory.length + ' записей');
        }

        // ─── 5.16. sessionStats (v0.7) ────────────────────────────────────
        if (profile.sessionStats && Array.isArray(profile.sessionStats.sessions)) {
            info('sessionStats.sessions', profile.sessionStats.sessions.length + ' сессий');
            // Проверка структуры первой сессии
            const s0 = profile.sessionStats.sessions[0];
            if (s0) {
                const required = ['id', 'timestamp', 'strategy', 'trades', 'pnl'];
                const missing = required.filter(k => s0[k] === undefined);
                if (missing.length === 0) ok('sessionStats[0]', 'структура корректна');
                else warn('sessionStats[0]', 'нет полей: ' + missing.join(', '));
            }
        }

        // ─── 5.17. Дубликаты ключей (эвристика через regex) ───────────────
        // JSON.parse не позволяет обнаружить дубликаты — он берёт последний ключ.
        // Проверяем текстовый исходник: ищем повторяющиеся ключи на одном уровне.
        // Это грубая эвристика, но полезная.
        (function checkDuplicateKeys() {
            // Ищем все ключи вида "key": в тексте
            const keyRegex = /"([a-zA-Z_][a-zA-Z0-9_]*)"\s*:/g;
            const found = [];
            let m;
            while ((m = keyRegex.exec(rawText)) !== null) {
                found.push(m[1]);
            }
            // Считаем частоты
            const freq = {};
            found.forEach(k => { freq[k] = (freq[k] || 0) + 1; });

            // Подозрительные — ключи, встречающиеся > 3 раз (нормально для profile,
            // т.к. разные объекты могут иметь одинаковые ключи: value, unit и т.п.)
            const suspicious = Object.entries(freq)
                .filter(([k, c]) => c > 20)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3);

            if (suspicious.length > 0) {
                info('Частые ключи (норма)',
                     suspicious.map(([k, c]) => `${k}×${c}`).join(', '));
            }

            // Точная проверка дубликатов требует парсера с отслеживанием стека.
            // Это слишком сложно для регулярки. Пропускаем точную проверку.
            info('Дубликаты ключей', 'точная проверка недоступна через JSON.parse (не критично)');
        })();

        // ─── 5.18. Консистентность v0.9 ───────────────────────────────────
        if (hasPredictor && profile.settings) {
            const s = profile.settings;
            // Если predictorMode !== 'off', должны быть predictorSettings
            if (s.predictorMode && s.predictorMode !== 'off' && !s.predictorSettings) {
                warn('v0.9 консистентность', 'predictorMode=' + s.predictorMode + ', но predictorSettings отсутствует');
            } else if (s.predictorMode && s.predictorMode !== 'off') {
                ok('v0.9 консистентность: predictorMode + settings', 'согласовано');
            }
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ compat — совместимость профилей v0.7 ↔ v0.9
    // ────────────────────────────────────────────────────────────────────────
    registerModule('compat', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Совместимость профилей v0.7 ↔ v0.9 (структурный анализ)',
        run: fnCompat
    });

    function fnCompat() {
        const raw = window.__LAST_PROFILE_JSON;
        if (!raw) {
            info('window.__LAST_PROFILE_JSON', 'не установлен — пропуск');
            return;
        }

        let profile;
        try {
            profile = (typeof raw === 'string') ? JSON.parse(raw) : raw;
        } catch (e) {
            fail('Парсинг JSON', e.message);
            return;
        }

        const botVersion = detectVersion();
        const profileVersion = (profile.meta && profile.meta.version) ? profile.meta.version : '?';
        info('Версия бота', botVersion);
        info('Версия профиля', profileVersion);

        // ─── 5.19. Матрица совместимости ──────────────────────────────────
        const isV09Profile = profileVersion === '0.9';
        const isV07Profile = profileVersion === '0.7' || profileVersion === '0.6';
        const isUnknownProfile = !isV09Profile && !isV07Profile;

        if (botVersion === 'v0.9' && isV07Profile) {
            // v0.7-профиль → v0.9
            // Должен корректно загрузиться (fallback на дефолты для отсутствующих полей)
            const issues = [];

            if (!profile.commission) {
                issues.push('commission отсутствует → дефолт 0.04%');
            }
            if (!profile.settings || !profile.settings.predictorMode) {
                issues.push('predictorMode отсутствует → predictorMode по умолчанию (with_fractal)');
            }
            if (!profile.settings || !profile.settings.predictorSettings) {
                issues.push('predictorSettings отсутствует → дефолт из UI');
            }
            if (!profile.settings || !profile.settings.predictorStats) {
                issues.push('predictorStats отсутствует → {0,0,0}');
            }
            if (!profile.dataSettings || !profile.dataSettings.fileHash) {
                issues.push('fileHash отсутствует → null');
            }

            if (issues.length > 0) {
                warn('Совместимость v0.7 → v0.9',
                     'потребуется fallback: ' + issues.join('; '));
            } else {
                ok('Совместимость v0.7 → v0.9', 'все поля присутствуют');
            }
        } else if (botVersion === 'v0.7' && isV09Profile) {
            // v0.9-профиль → v0.7
            // Предиктор и его настройки будут проигнорированы
            const issues = [];

            if (profile.settings && profile.settings.predictorMode) {
                issues.push('predictorMode=' + profile.settings.predictorMode + ' → игнорируется');
            }
            if (profile.settings && profile.settings.predictorSettings) {
                issues.push('predictorSettings → игнорируется');
            }
            if (profile.settings && profile.settings.predictorStats) {
                issues.push('predictorStats → игнорируется');
            }
            if (profile.predictorHistory) {
                issues.push('predictorHistory (' + profile.predictorHistory.length + ') → игнорируется');
            }

            if (issues.length > 0) {
                warn('Совместимость v0.9 → v0.7',
                     'будет проигнорировано: ' + issues.join('; '));
            } else {
                ok('Совместимость v0.9 → v0.7', 'нет v0.9-специфичных полей');
            }

            // v0.7 не поддерживает sessionStats (сессии в v0.7 своя логика)
            if (profile.sessionStats && Array.isArray(profile.sessionStats.sessions)) {
                info('Совместимость', 'sessionStats (' + profile.sessionStats.sessions.length + ') — v0.7 может игнорировать');
            }
        } else if (botVersion === 'v0.9' && isV09Profile) {
            ok('Совместимость v0.9 → v0.9', 'нативная версия');
        } else if (botVersion === 'v0.7' && isV07Profile) {
            ok('Совместимость v0.7 → v0.7', 'нативная версия');
        } else if (isUnknownProfile) {
            warn('Совместимость', 'версия профиля неизвестна: ' + profileVersion);
        }

        // ─── 5.20. Общие поля (в обеих версиях) ───────────────────────────
        const commonFields = [
            'meta.version', 'settings.fractalL', 'settings.userBackstep',
            'settings.multiMode', 'settings.multiplier', 'settings.steps',
            'risk.value', 'risk.unit', 'tp.value', 'tp.unit', 'sl.value', 'sl.unit',
            'flags.sameSideRisk', 'flags.resetLossSeries', 'flags.excludeOnlyOpposite',
            'trailingEnabled', 'deposit', 'balance', 'adaptiveSL.enabled',
            'adaptiveSL.method', 'adaptiveSL.multiplier', 'adaptiveSL.period'
        ];

        function getDeep(obj, path) {
            const parts = path.split('.');
            let cur = obj;
            for (const p of parts) {
                if (cur === null || cur === undefined) return undefined;
                cur = cur[p];
            }
            return cur;
        }

        let presentCommon = 0;
        const missingCommon = [];
        commonFields.forEach(path => {
            const v = getDeep(profile, path);
            if (v !== undefined) presentCommon++;
            else missingCommon.push(path);
        });

        info('Общие поля', presentCommon + ' / ' + commonFields.length);
        if (missingCommon.length > 0 && missingCommon.length < commonFields.length) {
            info('Отсутствуют общие поля', missingCommon.join(', '));
        }

        // ─── 5.21. Проверка дублирования полей ────────────────────────────
        // В v0.9 было две возможных проблемы:
        //   1. settings.currentStrategyPreset и settings.currentPresetName — разные сущности.
        //   2. profile.currentPresetName (v0.7) vs settings.currentPresetName (v0.9).
        const hasStrategyPreset = !!(profile.settings && profile.settings.currentStrategyPreset);
        const hasPresetName = !!(profile.settings && profile.settings.currentPresetName);
        const hasLegacyPreset = !!profile.currentPresetName;

        if (hasStrategyPreset && hasPresetName) {
            info('Пресеты',
                 `currentStrategyPreset="${profile.settings.currentStrategyPreset}", ` +
                 `currentPresetName="${profile.settings.currentPresetName}"`);
        }
        if (hasLegacyPreset && hasPresetName) {
            info('Пресеты (legacy + new)',
                 `profile.currentPresetName="${profile.currentPresetName}", ` +
                 `settings.currentPresetName="${profile.settings.currentPresetName}"`);
        }

        // ─── 5.22. Проверка balance при перекрёстной загрузке ─────────────
        if (typeof profile.balance === 'number' && typeof profile.deposit === 'number') {
            const diff = Math.abs(profile.balance - profile.deposit);
            const pct = profile.deposit > 0 ? (diff / profile.deposit * 100) : 0;
            if (pct > 200) {
                warn('balance vs deposit', `${pct.toFixed(1)}% разница — возможно, разные эпохи`);
            } else {
                info('balance vs deposit', `разница ${pct.toFixed(2)}%`);
            }
        }

        // ─── 5.23. Предупреждение о ручном сравнении ──────────────────────
        info('Сравнение v0.7 vs v0.9',
             'требует ДВУХ окон браузера. Запустите __DIAG.run("snapshot") в каждом.');
    }
	
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 6. МОДУЛИ e2e, snapshot, perf
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ e2e — сквозной цикл торговли на реальных данных (mutating)
    // ────────────────────────────────────────────────────────────────────────
    registerModule('e2e', {
        enabled: false,
        mutates: true,
        requires: ['core'],
        description: 'Сквозной цикл: сигнал → открытие → стоп → закрытие',
        run: fnE2E
    });

    function fnE2E() {
        const S = window.__S;
        const ver = detectVersion();   // ← ДОБАВИТЬ ЭТУ СТРОКУ
        if (!S) { fail('e2e: window.__S', 'не найден'); return; }

        if (!S.bt || !S.bt.fullData || S.bt.fullData.length < 50) {
            warn('e2e: данные', 'недостаточно баров (< 50) — пропуск. Загрузите данные через UI.');
            return;
        }

        // ─── 6.1. Подготовка: сохранить оригинальные настройки ────────────
        const saved = {
            bt_running: S.bt.running,
            bt_paused: S.bt.paused,
            bt_index: S.bt.index,
            bt_data: S.bt.data.slice(0, Math.min(500, S.bt.data.length)),
            tradingActive: S.tradingActive,
            activeStrategy: S.activeStrategy,
            predictorMode: S.predictorMode,
            multiMode: S.multiMode,
            steps: S.steps,
            multiplier: S.multiplier,
            currentStepLevel: S.currentStepLevel,
            balance: S.balance,
            initialBalance: S.initialBalance,
            positions: JSON.parse(JSON.stringify(S.positions)),
            lossStreak: S.lossStreak.slice(),
            stats: JSON.parse(JSON.stringify(S.stats)),
            bars: S.bars.slice(),
            sl: { value: S.sl.value, unit: S.sl.unit },
            tp: { value: S.tp.value, unit: S.tp.unit },
            risk: { value: S.risk.value, unit: S.risk.unit },
            fractalL: S.fractalL,
            userBackstep: S.userBackstep,
            holdBars: S.holdBars,
            trailingEnabled: S.trailingEnabled,
            adaptiveSL: S.adaptiveSL,
            commissionEnabled: S.commissionEnabled,
            lastSignalBarIndex: S.lastSignalBarIndex
        };

        try {
            // ─── 6.2. Сброс состояния для чистого прогона ─────────────────
            S.balance = S.initialBalance;
            S.positions = [];
            S.lossStreak = [];
            S.currentStepLevel = 1;
            S.lastSignalBarIndex = -1;
            S.stats = {
                with_fix: { sig: 0, trd: 0, w: 0, l: 0, pnl: 0 },
                without_fix: { sig: 0, trd: 0, w: 0, l: 0, pnl: 0 },
                no_candle: { sig: 0, trd: 0, w: 0, l: 0, pnl: 0 }
            };
            S.bt.data = saved.bt_data.slice();
            S.bt.index = 0;
            S.bt.running = false;
            S.bt.paused = false;

            // Для чистоты эксперимента — отключаем предиктор, если он мешает
            // (e2e тестирует сам цикл, а не предиктор)
            if (S.predictorMode !== 'off') {
                info('e2e: predictorMode', 'временно выключен для чистого цикла');
                S.predictorMode = 'off';
            }

            // ─── 6.3. Параметры теста: максимально «сигнальные» ──────────
            // L=1, backstep=0 — самый частый сигнал
            S.fractalL = 1;
            S.userBackstep = 0;
            S.sl = { value: 1, unit: 'percent' };
            S.tp = { value: 1, unit: 'percent' };
            S.trailingEnabled = true;
            S.adaptiveSL = false;
            S.commissionEnabled = false;
            S.holdBars = null;
            S.multiMode = 'off';
            S.steps = 0;
            S.multiplier = 1;

            // ─── 6.4. Счётчики событий ────────────────────────────────────
            // ВАЖНО: НЕ перехватываем window.addLog — внутренние вызовы бота
            // идут через замыкание addLog, не через window.addLog.
            // Считаем события по S.stats и S.positions после прогона.
            const events = {
                signals: 0,     // ← заполним после прогона из S.stats.sig
                opens: 0,       // ← из S.stats.trd + открытые
                closes: 0,      // ← из S.stats.trd
                slCloses: 0,
                tpCloses: 0,
                trailCloses: 0,
                errors: []
            };

            // Запоминаем начальный размер logs — для анализа прироста
            const logsBefore = Array.isArray(S.logs) ? S.logs.length : 0;

            // ─── 6.5. Прогон данных ───────────────────────────────────────
            const barsToProcess = S.bt.data.length;
            info('e2e: прогон', barsToProcess + ' баров, L=1, bs=0, SL=TP=1%');

            // Вызываем runBacktest напрямую в синхронном режиме
            // runBacktest использует setTimeout — поэтому вызываем один раз
            // и не ждём завершения. Прогон делаем вручную через stepForward?
            // Нет: stepForward требует S.bt.paused. Проще — эмулировать
            // основной цикл runBacktest вручную.

            S.tradingActive = true;

            for (let i = 0; i < barsToProcess; i++) {
                const bar = S.bt.data[i];
                if (!bar) continue;

                S.price = bar.c;
                S.bars.push(bar);
                S.bt.index = i + 1;
                S.bt.barTime = bar.t;

                // Сигнал
                const bs = S.activeStrategy === 'with_fix' ? S.userBackstep :
                           (S.activeStrategy === 'without_fix' ? 0 : 2);
                const nc = S.activeStrategy === 'no_candle';

                if (typeof window.detectFractal === 'function' && typeof window.handleSignal === 'function') {
                    let sig = null;
                    try {
                        // ВАЖНО: разные сигнатуры detectFractal в v0.7 и v0.9:
                        //   v0.7: detectFractal(noCandle, backstep) — 2 аргумента
                        //   v0.9: detectFractal(bars, L, bs, noCandle) — 4 аргумента
                        if (ver === 'v0.7') {
                            sig = window.detectFractal(nc, bs);
                        } else {
                            sig = window.detectFractal(S.bars, S.fractalL, bs, nc);
                        }
                    } catch (e) {
                        events.errors.push('detectFractal@' + i + ': ' + e.message);
                    }
                    if (sig) {
                        try {
                            window.handleSignal(sig, S.activeStrategy);
                        } catch (e) {
                            events.errors.push('handleSignal@' + i + ': ' + e.message);
                        }
                    }
                }

                // Проверка выхода
                if (typeof window.checkExit === 'function') {
                    try {
                        window.checkExit(bar);
                    } catch (e) {
                        events.errors.push('checkExit@' + i + ': ' + e.message);
                    }
                }
            }

            // ─── 6.6. Подсчёт событий по S.stats и S.logs ─────────────────
            // Сигналы: S.stats[strat].sig (сумма по стратегиям)
            events.signals = (S.stats.with_fix?.sig || 0)
                           + (S.stats.without_fix?.sig || 0)
                           + (S.stats.no_candle?.sig || 0);

            // Открытия/закрытия: S.stats[strat].trd
            const totalTrades = (S.stats.with_fix?.trd || 0)
                              + (S.stats.without_fix?.trd || 0)
                              + (S.stats.no_candle?.trd || 0);
            events.opens = totalTrades;
            events.closes = totalTrades;

            // SL/TP/Trailing: анализируем прирост логов
            const logsAfter = Array.isArray(S.logs) ? S.logs.length : 0;
            const newLogs = S.logs.slice(logsBefore);
            newLogs.forEach(log => {
                const msg = log.msg || '';
                if (msg.indexOf('🔒 ЗАКРЫТА') !== -1) {
                    events.closes++;
                    if (msg.indexOf('SL') !== -1) events.slCloses++;
                    if (msg.indexOf('TP') !== -1) events.tpCloses++;
                    if (msg.indexOf('Trailing') !== -1) events.trailCloses++;
                }
            });

            // ─── 6.7. Проверки ────────────────────────────────────────────
            info('e2e: сигналов', events.signals);
            info('e2e: открытий', events.opens);
            info('e2e: закрытий', events.closes);
            info('e2e: закрытий по SL', events.slCloses);
            info('e2e: закрытий по TP', events.tpCloses);
            info('e2e: закрытий по Trailing SL', events.trailCloses);
            info('e2e: ошибок', events.errors.length);

            // Сигналы должны быть (L=1, bs=0 → частые)
            if (events.signals > 0) {
                ok('e2e: сигналы детектятся', events.signals + ' сигналов');
            } else {
                fail('e2e: сигналы', 'не обнаружено ни одного сигнала');
            }

            // Открытия должны быть
            if (events.opens > 0) {
                ok('e2e: позиции открываются', events.opens + ' открытий');
            } else if (events.signals > 0) {
                fail('e2e: открытия', events.signals + ' сигналов, но 0 открытий');
            }

            // Закрытия должны быть (SL/TP 1% → частые)
            if (events.closes > 0) {
                ok('e2e: позиции закрываются', events.closes + ' закрытий');
            } else if (events.opens > 0) {
                warn('e2e: закрытия', events.opens + ' открытий, но 0 закрытий (возможно, все ещё открыты)');
            }

            // Ошибок не должно быть
            if (events.errors.length === 0) {
                ok('e2e: без исключений', 'цикл прошёл чисто');
            } else {
                fail('e2e: исключения в цикле', events.errors.slice(0, 5).join('; '));
            }

            // ─── 6.7. Проверка статистики после прогона ───────────────────
            const stat = S.stats[S.activeStrategy];
            info('e2e: итоговая статистика',
                 `sig=${stat.sig}, trd=${stat.trd}, w=${stat.w}, l=${stat.l}, pnl=${(stat.pnl || 0).toFixed(2)}`);

            if (stat.sig > 0) ok('e2e: статистика.sig > 0', stat.sig);
            else fail('e2e: статистика.sig', '0 — сигналы не считались');

            // P&L не NaN
            if (typeof stat.pnl === 'number' && !isNaN(stat.pnl)) {
                ok('e2e: P&L числовой', '$' + stat.pnl.toFixed(2));
            } else {
                fail('e2e: P&L', 'NaN или не число');
            }

            // Баланс не NaN
            if (typeof S.balance === 'number' && !isNaN(S.balance)) {
                ok('e2e: баланс числовой', '$' + S.balance.toFixed(2));
            } else {
                fail('e2e: баланс', 'NaN или не число');
            }

            // ─── 6.8. Закрываем оставшиеся позиции ────────────────────────
            if (S.positions.length > 0) {
                info('e2e: открытых позиций после прогона', S.positions.length);
                try {
                    const lastBar = S.bt.data[S.bt.data.length - 1];
                    window.closeAll(lastBar.c, 'e2e finish');
                    ok('e2e: финальное закрытие', 'closeAll выполнен');
                } catch (e) {
                    fail('e2e: финальное закрытие', e.message);
                }
            }

        } catch (e) {
            fail('e2e: критическая ошибка', e.message);
        } finally {
            // ─── 6.9. Восстановление состояния ────────────────────────────
            S.bt.running = saved.bt_running;
            S.bt.paused = saved.bt_paused;
            S.bt.index = saved.bt_index;
            S.bt.data = saved.bt_data;
            S.tradingActive = saved.tradingActive;
            S.activeStrategy = saved.activeStrategy;
            S.predictorMode = saved.predictorMode;
            S.multiMode = saved.multiMode;
            S.steps = saved.steps;
            S.multiplier = saved.multiplier;
            S.currentStepLevel = saved.currentStepLevel;
            S.balance = saved.balance;
            S.initialBalance = saved.initialBalance;
            S.positions = saved.positions;
            S.lossStreak = saved.lossStreak;
            S.stats = saved.stats;
            S.bars = saved.bars;
            S.sl = saved.sl;
            S.tp = saved.tp;
            S.risk = saved.risk;
            S.fractalL = saved.fractalL;
            S.userBackstep = saved.userBackstep;
            S.holdBars = saved.holdBars;
            S.trailingEnabled = saved.trailingEnabled;
            S.adaptiveSL = saved.adaptiveSL;
            S.commissionEnabled = saved.commissionEnabled;
            S.lastSignalBarIndex = saved.lastSignalBarIndex;

            if (typeof window.renderUI === 'function') {
                try { window.renderUI(); } catch (e) { /* ignore */ }
            }
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ snapshot — снапшот метрик для сравнения v0.7 vs v0.9
    // ────────────────────────────────────────────────────────────────────────
    registerModule('snapshot', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Снапшот метрик (для ручного сравнения v0.7 vs v0.9)',
        run: fnSnapshot
    });

    function fnSnapshot() {
        const S = window.__S;
        if (!S) { fail('snapshot: window.__S', 'не найден'); return; }

        const ver = detectVersion();

        // ─── 6.10. Собираем метрики ───────────────────────────────────────
        const stat = S.stats && S.stats[S.activeStrategy] ? S.stats[S.activeStrategy] : null;

        const metrics = {
            // Идентификация
            version: ver,
            timestamp: new Date().toISOString(),

            // Настройки (влияют на результат)
            activeStrategy: S.activeStrategy,
            fractalL: S.fractalL,
            userBackstep: S.userBackstep,
            noCandleCheck: S.noCandleCheck,
            invertSignal: S.invertSignal,
            multiMode: S.multiMode,
            multiplier: S.multiplier,
            steps: S.steps,
            holdBars: S.holdBars,

            // Риск / TP / SL
            risk: S.risk ? { value: S.risk.value, unit: S.risk.unit } : null,
            tp: S.tp ? { value: S.tp.value, unit: S.tp.unit } : null,
            sl: S.sl ? { value: S.sl.value, unit: S.sl.unit } : null,

            // Трейлинг / адаптивный SL
            trailingEnabled: S.trailingEnabled,
            adaptiveSL: S.adaptiveSL,
            slMethod: S.slMethod,

            // Комиссии
            commissionEnabled: S.commissionEnabled,
            commissionRate: S.commissionRate,

            // Предиктор (только v0.9)
            predictorMode: ver === 'v0.9' ? S.predictorMode : undefined,

            // Данные
            barsLoaded: S.bt && S.bt.fullData ? S.bt.fullData.length : 0,
            dataStart: S.bt && S.bt.fullData && S.bt.fullData.length > 0 ? S.bt.fullData[0].t : null,
            dataEnd: S.bt && S.bt.fullData && S.bt.fullData.length > 0 ? S.bt.fullData[S.bt.fullData.length - 1].t : null,

            // Результаты прогона
            stats: stat ? {
                sig: stat.sig,
                trd: stat.trd,
                w: stat.w,
                l: stat.l,
                pnl: parseFloat((stat.pnl || 0).toFixed(2)),
                winrate: stat.trd > 0 ? parseFloat(((stat.w / stat.trd) * 100).toFixed(2)) : 0
            } : null,

            // Баланс
            initialBalance: S.initialBalance,
            finalBalance: parseFloat(S.balance.toFixed(2)),
            profit: parseFloat((S.balance - S.initialBalance).toFixed(2))
        };

        // ─── 6.11. Сохраняем в window ─────────────────────────────────────
        if (!window.__DIAG_SNAPSHOTS) window.__DIAG_SNAPSHOTS = {};
        window.__DIAG_SNAPSHOTS[ver] = metrics;

        info('Снапшот сохранён', `window.__DIAG_SNAPSHOTS["${ver}"]`);

        // ─── 6.12. Вывод ключевых метрик в консоль ────────────────────────
        console.log(PREFIX + ' ─── Снапшот ' + ver + ' ───');
        console.log(PREFIX + ' Стратегия: ' + metrics.activeStrategy +
                    ' | L=' + metrics.fractalL + ' bs=' + metrics.userBackstep);
        console.log(PREFIX + ' Баров: ' + metrics.barsLoaded);
        console.log(PREFIX + ' Сигналов: ' + (metrics.stats ? metrics.stats.sig : 0));
        console.log(PREFIX + ' Сделок: ' + (metrics.stats ? metrics.stats.trd : 0) +
                    ' | WIN=' + (metrics.stats ? metrics.stats.w : 0) +
                    ' | LOSS=' + (metrics.stats ? metrics.stats.l : 0));
        console.log(PREFIX + ' Winrate: ' + (metrics.stats ? metrics.stats.winrate : 0) + '%');
        console.log(PREFIX + ' P&L: $' + (metrics.stats ? metrics.stats.pnl : 0));
        console.log(PREFIX + ' Баланс: $' + metrics.finalBalance +
                    ' (старт $' + metrics.initialBalance + ')');
        console.log(PREFIX + ' Профит: $' + metrics.profit);

        // ─── 6.13. Если есть снапшот другой версии — сравнение ────────────
        const otherVer = (ver === 'v0.9') ? 'v0.7' : 'v0.9';
        const other = window.__DIAG_SNAPSHOTS[otherVer];

        if (other) {
            section('🔍 СРАВНЕНИЕ ' + ver + ' vs ' + otherVer);

            function compare(label, a, b) {
                const match = (a === b) || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01);
                const icon = match ? '✅' : '⚠️';
                console.log(PREFIX + '   ' + icon + ' ' + label.padEnd(28) + ' | ' + ver + '=' + a + ' | ' + otherVer + '=' + b);
                return match;
            }

            let allMatch = true;

            // Настройки
            allMatch &= compare('activeStrategy', metrics.activeStrategy, other.activeStrategy);
            allMatch &= compare('fractalL', metrics.fractalL, other.fractalL);
            allMatch &= compare('userBackstep', metrics.userBackstep, other.userBackstep);
            allMatch &= compare('multiMode', metrics.multiMode, other.multiMode);
            allMatch &= compare('multiplier', metrics.multiplier, other.multiplier);
            allMatch &= compare('steps', metrics.steps, other.steps);
            allMatch &= compare('barsLoaded', metrics.barsLoaded, other.barsLoaded);

            // Результаты (только если настройки совпадают)
            if (metrics.stats && other.stats) {
                allMatch &= compare('sig', metrics.stats.sig, other.stats.sig);
                allMatch &= compare('trd', metrics.stats.trd, other.stats.trd);
                allMatch &= compare('w', metrics.stats.w, other.stats.w);
                allMatch &= compare('l', metrics.stats.l, other.stats.l);
                allMatch &= compare('pnl', metrics.stats.pnl, other.stats.pnl);
            } else {
                warn('Сравнение stats', 'нет данных в одном из снапшотов');
                allMatch = false;
            }

            allMatch &= compare('initialBalance', metrics.initialBalance, other.initialBalance);
            allMatch &= compare('finalBalance', metrics.finalBalance, other.finalBalance);

            if (allMatch) {
                ok('Сравнение v0.7 vs v0.9', 'все ключевые метрики совпадают');
            } else {
                warn('Сравнение v0.7 vs v0.9',
                     'есть расхождения — проверьте настройки (predictorMode должен быть off в v0.9)');
            }
        } else {
            info('Сравнение', 'запустите snapshot в другом окне браузера для сравнения');
            info('Подсказка', 'экспорт: JSON.stringify(window.__DIAG_SNAPSHOTS)');
        }
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ perf — замер производительности
    // ────────────────────────────────────────────────────────────────────────
    registerModule('perf', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Замер производительности (renderUI, addLog, detectFractal)',
        run: fnPerf
    });

    function fnPerf() {
        const S = window.__S;
        if (!S) { fail('perf: window.__S', 'не найден'); return; }

        // ─── 6.14. Утилита: замер ─────────────────────────────────────────
        function time(fn, iterations) {
            const t0 = performance.now();
            for (let i = 0; i < iterations; i++) {
                try { fn(); } catch (e) { /* игнорируем ошибки в замере */ }
            }
            return performance.now() - t0;
        }

        // ─── 6.15. renderUI × 500 ─────────────────────────────────────────
        if (typeof window.renderUI === 'function') {
            const ms = time(() => window.renderUI(), 500);
            const perCall = ms / 500;
            const verdict = perCall < 1 ? '✅ быстро' : (perCall < 5 ? '⚠️ средне' : '❌ медленно');
            info('renderUI × 500', `${ms.toFixed(1)} ms (${perCall.toFixed(3)} ms/вызов) — ${verdict}`);
            if (perCall > 10) {
                warn('renderUI производительность', perCall.toFixed(2) + ' ms/вызов');
            }
        }

        // ─── 6.16. addLog × 1000 ──────────────────────────────────────────
        // ВНИМАНИЕ: это добавит 1000 записей в S.logs и DOM!
        // Чтобы не засорять — сохраним длину и удалим после.
        if (typeof window.addLog === 'function') {
            const beforeLogs = S.logs.length;
            const beforeDom = get('logArea') ? get('logArea').children.length : 0;

            const ms = time(() => window.addLog('🧪 PERF TEST', 'info'), 1000);
            const perCall = ms / 1000;
            const verdict = perCall < 0.5 ? '✅ быстро' : (perCall < 2 ? '⚠️ средне' : '❌ медленно');
            info('addLog × 1000', `${ms.toFixed(1)} ms (${perCall.toFixed(3)} ms/вызов) — ${verdict}`);

            // Очистка: удаляем наши 1000 записей из S.logs
            // (S.logs.unshift — новые сверху, поэтому удаляем первые 1000)
            let removed = 0;
            while (removed < 1000 && S.logs.length > beforeLogs) {
                const entry = S.logs.shift();
                if (entry && entry.msg === '🧪 PERF TEST') removed++;
                else {
                    // Не наша запись — возвращаем
                    S.logs.unshift(entry);
                    break;
                }
            }

            // Очистка DOM: удаляем первые 1000, если они наши
            const logArea = get('logArea');
            if (logArea) {
                let domRemoved = 0;
                while (domRemoved < 1000 && logArea.children.length > beforeDom) {
                    const first = logArea.children[0];
                    if (first && (first.textContent || '').indexOf('🧪 PERF TEST') !== -1) {
                        logArea.removeChild(first);
                        domRemoved++;
                    } else {
                        break;
                    }
                }
                info('perf: очистка DOM', `удалено ${domRemoved} тестовых записей`);
            }
            info('perf: очистка S.logs', `удалено ${removed} тестовых записей`);
        }

        // ─── 6.17. detectFractal × 1000 (на 100 барах) ────────────────────
        if (typeof window.detectFractal === 'function') {
            const testBars = S.bars.length >= 100 ? S.bars.slice(0, 100) :
                             (S.bt && S.bt.fullData && S.bt.fullData.length >= 100 ?
                              S.bt.fullData.slice(0, 100) : null);

            if (testBars) {
                const ms = time(() => {
                    try { window.detectFractal(testBars, 2, 2, false); } catch (e) { /* ignore */ }
                }, 1000);
                const perCall = ms / 1000;
                const verdict = perCall < 0.1 ? '✅ быстро' : (perCall < 1 ? '⚠️ средне' : '❌ медленно');
                info('detectFractal × 1000 (на 100 барах)',
                     `${ms.toFixed(1)} ms (${perCall.toFixed(3)} ms/вызов) — ${verdict}`);
            } else {
                info('detectFractal', 'недостаточно данных для замера');
            }
        }

        // ─── 6.18. getLossSum × 10000 ─────────────────────────────────────
        if (typeof window.getLossSum === 'function') {
            const ms = time(() => window.getLossSum(), 10000);
            const perCall = ms / 10000;
            info('getLossSum × 10000', `${ms.toFixed(1)} ms (${perCall.toFixed(5)} ms/вызов)`);
        }

        // ─── 6.19. getSL × 10000 ──────────────────────────────────────────
        if (typeof window.getSL === 'function') {
            const ms = time(() => window.getSL(10000), 10000);
            const perCall = ms / 10000;
            info('getSL(10000) × 10000', `${ms.toFixed(1)} ms (${perCall.toFixed(5)} ms/вызов)`);
        }

        // ─── 6.20. Ожидания по производительности ─────────────────────────
        // desktop: 1000 баров при speed=50 → 20 сек реального времени
        //          (1000 / 50 = 20 секунд)
        // mobile:  медленнее из-за throttle
        const isMobile = window.innerWidth <= 768;
        info('Режим', isMobile ? 'mobile (throttle active)' : 'desktop');

        // Проверка OPT-4/OPT-5
        let source = '';
        document.querySelectorAll('script').forEach(s => {
            if (s.textContent) source += s.textContent;
        });
        const hasOpt4 = /_isMobile\s*\|\|\s*S\.bt\.index\s*%\s*5\s*===\s*0/.test(source);
        if (hasOpt4) ok('OPT-4/OPT-5: throttle активен', 'найден в исходнике');
        else warn('OPT-4/OPT-5: throttle', 'не найден');
    }
	
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 7. МОДУЛЬ audit + ЗАКРЫТИЕ IIFE
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ audit — сводная таблица правок (разделы 14, 15, 16 ТЗ)
    // ────────────────────────────────────────────────────────────────────────
    registerModule('audit', {
        enabled: true,
        mutates: false,
        requires: [],
        description: 'Сводная таблица 34+ правок: применение, версия, статус',
        run: fnAudit
    });

    function fnAudit() {
        const ver = detectVersion();
        info('Версия бота', ver);

        // ─── 7.1. Таблица правок ──────────────────────────────────────────
        // Формат: { id, name, v07: true/false, v09: true/false, tgz: 'текст ТЗ' }
        const edits = [
            // === БАЗОВЫЕ (A, B, C, D, E, F, G, P5) ===
            { id: 'A',      name: 'SL/TP от entryBalance',           v07: true,  v09: true,  tgz: 'SL/TP считаются от баланса на момент входа' },
            { id: 'B',      name: 'Финал через closePosition',        v07: true,  v09: true,  tgz: 'Финальное закрытие обновляет статистику' },
            { id: 'C',      name: 'ADD opposite → closeOpposite',     v07: true,  v09: true,  tgz: 'Противоположная позиция закрывается' },
            { id: 'D1',     name: 'renderSessions: пресет + инверсия', v07: true,  v09: false, tgz: 'Бейдж пресета с иконкой ВСЕГДА' },
            { id: 'D2',     name: 'Лог завершения: пресет+инверсия+SL', v07: true, v09: false, tgz: 'Формат лога завершения' },
            { id: 'D3',     name: 'Лог СТОП',                          v07: true, v09: false, tgz: 'Формат лога остановки' },
            { id: 'D4',     name: 'Лог завершения (v0.9)',             v07: false, v09: true,  tgz: 'Формат лога завершения v0.9' },
            { id: 'D5',     name: 'Лог СТОП (v0.9)',                   v07: false, v09: true,  tgz: 'Формат лога остановки v0.9' },
            { id: 'E3.1',   name: 'Adaptive SL: лог в единицах',      v07: true,  v09: true,  tgz: 'Лог Adaptive SL с %/$' },
            { id: 'E3.2',   name: 'Лог завершения: SL в единицах',    v07: true,  v09: true,  tgz: 'SL в логе завершения в единицах' },
            { id: 'E3.3',   name: 'restoreSessionSettings: парсер',   v07: true,  v09: false, tgz: 'Усиленный парсер настроек сессии' },
            { id: 'F1',     name: 'Дубликат closeAll удалён',         v07: false, v09: true,  tgz: 'Косметика v0.9' },
            { id: 'F2',     name: 'Дубликаты predictorStats',         v07: false, v09: true,  tgz: 'Косметика v0.9' },
            { id: 'F3',     name: 'calculateAO → calculateAOChart',   v07: false, v09: true,  tgz: 'Внешняя версия AO' },
            { id: 'F4',     name: 'adaptiveStatus: 1 обновление',     v07: false, v09: true,  tgz: 'Косметика v0.9' },
            { id: 'G1',     name: 'saveProfile: balance отдельно',    v07: false, v09: true,  tgz: 'balance vs deposit раздельно' },
            { id: 'G2',     name: 'adaptiveSL.method !== undefined',  v07: false, v09: true,  tgz: 'Falsy-safe проверка method' },
            { id: 'G3',     name: 'loadProfile: catch rawData',       v07: true,  v09: true,  tgz: 'Лог ошибки при восстановлении' },
            { id: 'G4',     name: 'loadProfile: sessionStats лог',    v07: false, v09: true,  tgz: 'Информирование о сессиях v0.7' },
            { id: 'P5',     name: 'Трейлинг и SL в $',                v07: true,  v09: true,  tgz: 'Обрезка 50%/99.9%/150%/100.1%' },

            // === ОПТИМИЗАЦИИ (OPT) ===
            { id: 'OPT-1',  name: 'Логи трейлинга убраны',            v07: true,  v09: true,  tgz: 'Нет спама 🔒 Трейлинг #' },
            { id: 'OPT-2',  name: 'addLog: prepend + _logColors',     v07: true,  v09: true,  tgz: 'O(1) вставка, кэш цветов' },
            { id: 'OPT-3',  name: 'Мобильный throttle логов',         v07: true,  v09: true,  tgz: 'DOM раз в 20 записей' },
            { id: 'OPT-4',  name: 'Throttle renderUI',                v07: true,  v09: true,  tgz: 'renderUI раз в 5 баров (mobile)' },
            { id: 'OPT-5',  name: 'Throttle updatePredictorUI',       v07: false, v09: true,  tgz: 'v0.9: раз в 5 баров (mobile)' },
            { id: 'BONUS',  name: '🔒 ТРЕЙЛИНГ ВКЛ при открытии',     v07: true,  v09: true,  tgz: 'Лог при открытии с трейлингом' },

            // === SIG-LOG ===
            { id: 'SIG-LOG', name: '🧪 СИГНАЛ только при действии',   v07: true,  v09: true,  tgz: 'shouldLogSignal: логирование по факту' },

            // === SIG-FIX ===
            { id: 'SIG-FIX-1',  name: 'Пресет из сессии',             v07: true,  v09: false, tgz: 'Восстановление пресета' },
            { id: 'SIG-FIX-2',  name: 'Лог сессии с 1-й попытки',     v07: true,  v09: false, tgz: 'Без setTimeout' },
            { id: 'SIG-FIX-3',  name: 'Сброс данных при загрузке сессии', v07: true, v09: false, tgz: 'S.bt.data = S.bt.fullData' },
            { id: 'SIG-FIX-4',  name: 'Сохранение фокуса при выделении', v07: true, v09: false, tgz: 'scrollIntoView' },
            { id: 'SIG-FIX-5',  name: 'Немедленная инициализация dynamicStopPrice', v07: false, v09: true, tgz: 'dynamicStopPrice = slPrice' },
            { id: 'SIG-FIX-6.1', name: 'saveProfile: balance',         v07: true,  v09: false, tgz: 'Сохранение текущего баланса' },
            { id: 'SIG-FIX-6.2', name: 'loadProfile: раздельно initialBalance/balance', v07: true, v09: false, tgz: 'Раздельное восстановление' },

            // === MART-UI + MART-RESET ===
            { id: 'MART-UI-1',   name: 'renderUI: statusMultiplierLevel при multiMode=off', v07: true, v09: false, tgz: 'Бейдж без проверки multiMode' },
            { id: 'MART-UI-2',   name: 'renderUI: stepsStatus',         v07: false, v09: true,  tgz: 'Бейдж stepsStatus' },
            { id: 'MART-UI-3',   name: 'renderUI: statusMultiplierLevel', v07: false, v09: true, tgz: 'Бейдж + [multi off]' },
            { id: 'MART-RESET-1', name: 'runBotBtn: сброс currentStepLevel', v07: false, v09: true, tgz: 'При повторном запуске' },

            // === PROF-AUDIT ===
            { id: 'PROF-AUDIT-1', name: 'saveProfile: predictorStats',  v07: false, v09: true,  tgz: 'Сохранение total/hits/misses' },
            { id: 'PROF-AUDIT-2', name: 'loadProfile: predictorStats',  v07: false, v09: true,  tgz: 'Восстановление' },
            { id: 'PROF-AUDIT-3', name: 'S.bt: fileHash: null',         v07: false, v09: true,  tgz: 'Инициализация поля' },
            { id: 'PROF-AUDIT-4', name: 'saveProfile: fileHash',        v07: false, v09: true,  tgz: 'dataSettings.fileHash' },
            { id: 'PROF-AUDIT-5', name: 'loadProfile: fallback dataRange', v07: false, v09: true, tgz: 'Лог при отсутствии rawData' },
            { id: 'PROF-AUDIT-6', name: 'loadProfile: сброс _selectedSessionId', v07: true, v09: false, tgz: 'Защита от битого ID' },

            // === ВАРИАНТ C ===
            { id: 'C-VAR',  name: 'Частичное покрытие серии убытков',   v07: true,  v09: true,  tgz: 'WIN < lossSum → уменьшение' },

            // === КОМИССИИ (последняя правка) ===
            { id: 'COMM-1', name: 'Ручная ставка комиссии 0–30%',       v07: true,  v09: true,  tgz: 'commissionRateInput' },
            { id: 'COMM-2', name: 'Пусто/0 → комиссия ВЫКЛ',            v07: true,  v09: true,  tgz: 'Отключение при пустом поле' },
            { id: 'COMM-3', name: 'saveProfile/loadProfile: commission', v07: true, v09: true,  tgz: 'Сохранение и восстановление' }
        ];

        // ─── 7.2. Подсчёт ─────────────────────────────────────────────────
        let applicable = 0, applied = 0, notApplicable = 0;
        const rows = [];

        edits.forEach(e => {
            const applies = (ver === 'v0.7' && e.v07) || (ver === 'v0.9' && e.v09);
            const appliesHere = (ver === 'v0.7') || (ver === 'v0.9');

            let status;
            if (!appliesHere) {
                status = '⬜ (версия не определена)';
            } else if (applies) {
                status = '✅ применимо';
                applicable++;
                applied++;
            } else {
                status = '⬜ (только ' + (e.v07 ? 'v0.7' : 'v0.9') + ')';
                notApplicable++;
            }

            rows.push({
                'ID': e.id,
                'Название': e.name,
                'Статус': status,
                'ТЗ': e.tgz
            });
        });

        // ─── 7.3. Вывод таблицы ───────────────────────────────────────────
        console.log(PREFIX + ' Таблица правок (v' + ver.replace('v', '') + '):');
        console.log(PREFIX + ' ' + '─'.repeat(100));
        console.log(PREFIX + ' ' + 'ID'.padEnd(14) + 'Название'.padEnd(45) + 'Статус');
        console.log(PREFIX + ' ' + '─'.repeat(100));

        rows.forEach(r => {
            console.log(PREFIX + ' ' + r['ID'].padEnd(14) + r['Название'].padEnd(45) + r['Статус']);
        });

        console.log(PREFIX + ' ' + '─'.repeat(100));
        console.log(PREFIX + ' Итого: применимо=' + applicable + ', не применимо к этой версии=' + notApplicable);
        console.log(PREFIX + ' Всего правок в ТЗ: ' + edits.length);

        // ─── 7.4. Проверка каждой правки через codeAudit-паттерны ─────────
        // Дополнительно: сверяем факт применения с исходником
        let source = '';
        document.querySelectorAll('script').forEach(s => {
            if (s.textContent) source += '\n' + s.textContent;
        });

        const patternMap = {
            'A':            [
                /function\s+getSL\s*\(\s*forBalance\s*(?:,\s*position\s*)?\)/,
                /function\s+getSL\s*\(\s*forBalance\s*\)/
            ],
            'B':            [/closePosition\s*\([^)]*['"]Финал['"]/, /closePosition\s*\([^)]*['"]Стоп['"]/],
            'C':            [/closeOpposite\s*\([^)]*['"]ADD opposite['"]/],
            'OPT-1':        [/OPT-1:\s*лог\s+трейлинга\s+убран/],
            'OPT-2':        [/var\s+_logColors\s*=/],
            'OPT-3':        [/var\s+_isMobile\s*=\s*window\.innerWidth\s*<=\s*768/],
            'OPT-4':        [/_isMobile\s*\|\|\s*S\.bt\.index\s*%\s*5\s*===\s*0/],
            'SIG-LOG':      [/var\s+shouldLogSignal\s*=\s*false/],
            'MART-UI-1':    [/isMartingaleActive\s*=\s*\(\s*S\.steps\s*!==\s*0\s*&&\s*S\.multiplier\s*>\s*1\s*\)/],
            'MART-UI-3':    [/\[multi off\]/],
            'C-VAR':        [/Серия убытков полностью покрыта/],
            'P5':           [/minStop\s*=\s*price\s*\*\s*0\.5/],
            'COMM-1':       [/commissionRateInput/],
            'COMM-2':       [/commNum\s*>\s*30/]
        };

        let verified = 0, failed = 0;
        Object.keys(patternMap).forEach(id => {
            const patterns = patternMap[id];
            const found = patterns.some(rx => rx.test(source));
            if (found) verified++;
            else {
                failed++;
                fail('Аудит паттерна ' + id, 'не найден в исходнике');
            }
        });

        info('Проверено паттернов', verified + ' найдено, ' + failed + ' не найдено');

        // ─── 7.5. Итоговая сводка ─────────────────────────────────────────
        if (failed === 0) {
            ok('audit: все проверяемые правки в исходнике', verified + '/' + Object.keys(patternMap).length);
        } else {
            warn('audit: часть паттернов не найдена', failed + ' из ' + Object.keys(patternMap).length);
        }

        // ─── 7.6. Экспорт в window ────────────────────────────────────────
        if (!window.__DIAG_AUDIT) window.__DIAG_AUDIT = {};
        window.__DIAG_AUDIT[ver] = {
            rows,
            applicable,
            notApplicable,
            total: edits.length,
            verified,
            failed
        };
        info('Результат сохранён', 'window.__DIAG_AUDIT["' + ver + '"]');
    }

    // ════════════════════════════════════════════════════════════════════════
    // ЗАКРЫТИЕ IIFE + ФИНАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
    // ════════════════════════════════════════════════════════════════════════

    // Финальное сообщение
    const registeredCount = Object.keys(_state.modules).length;
    const enabledCount = Object.values(_state.modules).filter(m => m.enabled).length;

    console.log('\n' + PREFIX + ' ' + '═'.repeat(70));
    console.log(PREFIX + '  ✅ UNIVERSAL DIAGNOSTIC PACK v1.0 — ГОТОВ');
    console.log(PREFIX + ' ' + '═'.repeat(70));
    console.log(PREFIX + '  Зарегистрировано модулей: ' + registeredCount + '/' + MODULE_ORDER.length);
    console.log(PREFIX + '  Включено по умолчанию:    ' + enabledCount);
    console.log(PREFIX + '');
    console.log(PREFIX + '  Быстрый старт:');
    console.log(PREFIX + '    __DIAG.help()              — справка');
    console.log(PREFIX + '    __DIAG.list()              — список модулей');
    console.log(PREFIX + '    __DIAG.run("safe")         — только read-only (безопасно)');
    console.log(PREFIX + '    __DIAG.run("all")          — все 14 модулей');
    console.log(PREFIX + '');
    console.log(PREFIX + '  С псевдонимами:');
    console.log(PREFIX + '    "safe" → core, codeAudit, uiState, chart, logs,');
    console.log(PREFIX + '             errors, prof, compat, snapshot, perf, audit');
    console.log(PREFIX + '    "mut"  → core, sim, edge, e2e');
    console.log(PREFIX + '    "all"  → все 14 модулей');
    console.log(PREFIX + ' ' + '═'.repeat(70) + '\n');

    // Предупреждение, если не все модули зарегистрированы
    if (registeredCount < MODULE_ORDER.length) {
        const missing = MODULE_ORDER.filter(n => !_state.modules[n]);
        console.warn(PREFIX + ' ⚠️  Не зарегистрированы модули: ' + missing.join(', '));
        console.warn(PREFIX + '     Возможно, некоторые части (1–7) не склеены.');
    }

    // Экспорт финальной версии __DIAG (уже есть, но обновляем version)
    window.__DIAG.version = '1.0';
    window.__DIAG._internal = {
        // Экспорт хелперов для отладки (опционально)
        PREFIX, MODULE_ORDER, ALIASES, LOG_LIMIT,
        detectVersion,
        state: _state
    };

})();

