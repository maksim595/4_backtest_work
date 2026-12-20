/* ============================================================================
 * 📊 OPTIMUS-PACK — модульный набор оптимизаторов для fractal_bot
 * ----------------------------------------------------------------------------
 * Модульная обёртка над 5 скриптами исследования стратегий.
 * Единый API (как в diag-pack), авто-UI, инверсия, учёт комиссий.
 *
 * СБОРКА (Вариант X — единый IIFE):
 *   Склеить Части 1–6 в один <script> или одну вставку в консоль.
 *   Часть 1 — открывает IIFE, объявляет хелперы и API.
 *   Части 2–5 — вызывают registerModule(...) внутри того же IIFE.
 *   Часть 6 — закрывает IIFE (})();) и запускает init-логику.
 *
 * Использование после сборки:
 *   __OPT.help()                      — справка
 *   __OPT.list()                      — список модулей
 *   __OPT.run('all')                  — все 5 модулей
 *   __OPT.run('fast_v1')              — один модуль
 *   __OPT.run(['fast_v1','full_all_v3']) — несколько
 *   __OPT.run('winner')               — full_onlywin_v3 + optymize_auto_v3
 *   __OPT.run('quick')                — fast_v1 + optymize_auto_v2
 * ========================================================================== */
(function () {
    'use strict';

    // ────────────────────────────────────────────────────────────────────────
    // КОНСТАНТЫ
    // ────────────────────────────────────────────────────────────────────────
    const PREFIX = '[OPT]';
    const VERSION = '1.0';

    // Порядок выполнения модулей
    const MODULE_ORDER = [
        'fast_v1',
        'full_all_v3',
        'full_onlywin_v3',
        'optymize_auto_v2',
        'optymize_auto_v3'
    ];

    // Псевдонимы для run()
    const ALIASES = {
        all:    MODULE_ORDER.slice(),
        winner: ['full_onlywin_v3', 'optymize_auto_v3'],
        quick:  ['fast_v1', 'optymize_auto_v2']
    };

    // ────────────────────────────────────────────────────────────────────────
    // ОБЩИЙ CONFIG
    // ────────────────────────────────────────────────────────────────────────
    const CONFIG = {
        // Пороги
        MIN_TRADES: 5,                // переопределяется у каждого модуля
        RISK_DEFAULT: 1.0,
        DEPOSIT: 10000,

        // Выбор лучшей
        BEST_CRITERION: 'pnl',        // 'pnl' | 'pnlDD' | 'score'
        AUTO_APPLY_FALLBACK: 'pnlDD', // если нет прибыльных

        // Инверсия
        INVERT_MODE: 'top50',         // 'off' | 'full' | 'top50' | 'top10'

        // Авто-UI
        AUTO_APPLY: true,
        AUTO_APPLY_SKIP_UNPROFITABLE: true,

        // Комиссии — всегда ВКЛ
        COMMISSION_ENABLED: true,
        COMMISSION_RATE: 0.0004,      // 0.04%

        // Walk-forward / scaling
        WALK_FORWARD: false,
        SCALING: false,

        // Логирование
        LOG_LEVEL: 'short',
        LOG_TOP_N: 5,
        LOG_SHOW_DEPOSIT_RISK: true,

        // ────────────────────────────────────────────────────────────────
        // TIMER_GRID — диапазоны holdBars по типам стратегий
        // ────────────────────────────────────────────────────────────────
        // Используется модулями для генерации комбинаций.
        // Ключи:
        //   default       — fallback, если ничего не подошло
        //   with_fix      — стратегия «С фиксом»
        //   without_fix   — стратегия «Без фикса» (Fast Scalp)
        //   no_candle     — стратегия «Без свечи» (Breakout)
        //   add           — multiMode='add'
        //   counter       — инверсные комбинации (Counter-Trend)
        //   martingale    — комбинации со steps != 0
        //
        // Порядок применения (от высшего приоритета):
        //   1. steps != 0       → martingale
        //   2. multiMode='add'  → add
        //   3. strategy         → with_fix / without_fix / no_candle
        //   4. fallback         → default
        //
        // Можно переопределить через __OPT.config.TIMER_GRID
        // или через __OPT.modules['X'].override.TIMER_GRID
        TIMER_GRID: {
            default:      [15, 20],
            with_fix:     [40, 60, 80],
            without_fix:  [10, 15, 20, 25],
            no_candle:    [40, 60, 80],
            add:          [40, 60, 80],
            counter:      [20, 30, 40],
            martingale:   [30, 40, 50]
        },

        // Защита
        MAX_COMBOS_WARN: 500
    };

    // ────────────────────────────────────────────────────────────────────────
    // ВНУТРЕННЕЕ СОСТОЯНИЕ
    // ────────────────────────────────────────────────────────────────────────
    const _state = {
        modules: {},           // name → { enabled, mutates, requires, override, run, description }
        current: null,         // текущий выполняемый модуль
        accumulator: null,     // аккумулятор проверок текущего модуля
        result: null,          // последний полный результат run()
        logs: []               // внутренний буфер логов (для дебага)
    };

    // ────────────────────────────────────────────────────────────────────────
    // ХЕЛПЕРЫ DOM
    // ────────────────────────────────────────────────────────────────────────
    function get(id) { return document.getElementById(id); }
    function has(id) { return !!document.getElementById(id); }

    // ────────────────────────────────────────────────────────────────────────
    // ОПРЕДЕЛЕНИЕ ВЕРСИИ (v0.7 vs v0.9)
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

    function escapeHtml(s) {
        if (s === null || s === undefined) return '';
        return String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // ────────────────────────────────────────────────────────────────────────
    // ХЕЛПЕРЫ ОТЧЁТОВ (используются внутри модулей)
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
    // СЕКЦИИ В КОНСОЛИ + addLog
    // ────────────────────────────────────────────────────────────────────────
    function section(title) {
        console.log('\n' + PREFIX + ' ' + '─'.repeat(70));
        console.log(PREFIX + '   ' + title);
        console.log(PREFIX + ' ' + '─'.repeat(70));
    }

    // Универсальный лог — с префиксом [OPT]
    // type: 'info' | 'ok' | 'warn' | 'error' | 'section'
    function addLog(msg, type) {
        const t = type || 'info';
        const prefix = PREFIX + ' ';
        if (t === 'ok')      console.log(prefix + '✅ ' + msg);
        else if (t === 'warn')  console.warn(prefix + '⚠️  ' + msg);
        else if (t === 'error') console.error(prefix + '❌ ' + msg);
        else if (t === 'section') section(msg);
        else console.log(prefix + '   ' + msg);

        // Дублируем во внутренний буфер
        _state.logs.push({ time: Date.now(), msg: msg, type: t });
        if (_state.logs.length > 1000) _state.logs.shift();
    }

    // ────────────────────────────────────────────────────────────────────────
    // WITH SNAPSHOT — сохраняет/восстанавливает S вокруг mutating-модуля
    // ────────────────────────────────────────────────────────────────────────
    function withSnapshot(fn) {
        return function () {
            const S = window.__S;
            if (!S) return fn.call(this);

            const snap = {
                activeStrategy: S.activeStrategy,
                fractalL: S.fractalL,
                userBackstep: S.userBackstep,
                noCandleCheck: S.noCandleCheck,
                invertSignal: S.invertSignal,
                multiMode: S.multiMode,
                multiplier: S.multiplier,
                steps: S.steps,
                currentStepLevel: S.currentStepLevel,
                risk: JSON.parse(JSON.stringify(S.risk || {})),
                tp: JSON.parse(JSON.stringify(S.tp || {})),
                sl: JSON.parse(JSON.stringify(S.sl || {})),
                holdBars: S.holdBars,
                trailingEnabled: S.trailingEnabled,
                adaptiveSL: S.adaptiveSL,
                slMethod: S.slMethod,
                slMultiplier: S.slMultiplier,
                slPeriod: S.slPeriod,
                flags: JSON.parse(JSON.stringify(S.flags || {})),
                predictorMode: S.predictorMode,
                commissionEnabled: S.commissionEnabled,
                commissionRate: S.commissionRate,
                balance: S.balance,
                initialBalance: S.initialBalance,
                positions: JSON.parse(JSON.stringify(S.positions || [])),
                lossStreak: Array.isArray(S.lossStreak) ? S.lossStreak.slice() : [],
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
                    S.activeStrategy = snap.activeStrategy;
                    S.fractalL = snap.fractalL;
                    S.userBackstep = snap.userBackstep;
                    S.noCandleCheck = snap.noCandleCheck;
                    S.invertSignal = snap.invertSignal;
                    S.multiMode = snap.multiMode;
                    S.multiplier = snap.multiplier;
                    S.steps = snap.steps;
                    S.currentStepLevel = snap.currentStepLevel;
                    S.risk = snap.risk;
                    S.tp = snap.tp;
                    S.sl = snap.sl;
                    S.holdBars = snap.holdBars;
                    S.trailingEnabled = snap.trailingEnabled;
                    S.adaptiveSL = snap.adaptiveSL;
                    S.slMethod = snap.slMethod;
                    S.slMultiplier = snap.slMultiplier;
                    S.slPeriod = snap.slPeriod;
                    S.flags = snap.flags;
                    S.predictorMode = snap.predictorMode;
                    S.commissionEnabled = snap.commissionEnabled;
                    S.commissionRate = snap.commissionRate;
                    S.balance = snap.balance;
                    S.initialBalance = snap.initialBalance;
                    S.positions = snap.positions;
                    S.lossStreak = snap.lossStreak;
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
    // РЕГИСТРАЦИЯ МОДУЛЕЙ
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
            source: config.source || '',
            override: config.override || {},
            run: config.run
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
        let moduleReport = null;

        try {
            const executor = mod.mutates ? withSnapshot(mod.run) : mod.run;
            moduleReport = executor.call(_state.modules);

            // ─── Валидация схемы возвращаемого отчёта ──────────────────────
            // Защита от опечаток типа `applied` vs `appliedFlag`.
            // Модуль обязан вернуть объект с обязательными полями.
            if (moduleReport && typeof moduleReport === 'object') {
                const requiredFields = ['module', 'combos', 'best', 'applied', 'durationMs'];
                const missing = requiredFields.filter(f => !(f in moduleReport));
                if (missing.length > 0) {
                    console.warn(
                        PREFIX + ' ⚠️ Модуль "' + name + '" вернул отчёт без полей: ' + missing.join(', ')
                    );
                    _state.accumulator.warnings.push(
                        'Отчёт модуля не содержит поля: ' + missing.join(', ')
                    );
                    _state.accumulator.checks.push({
                        name: 'Неполная схема отчёта',
                        status: 'warn',
                        detail: 'Отсутствуют поля: ' + missing.join(', ')
                    });
                }
            }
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
            warnings: acc.warnings,
            report: moduleReport || null
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // ОПРЕДЕЛЕНИЕ НАЛИЧИЯ ДАННЫХ
    // ────────────────────────────────────────────────────────────────────────
    function checkEnvironment() {
        const S = window.__S;
        if (!S) return { ok: false, error: 'window.__S не найден' };
        if (!S.bt || !S.bt.fullData || S.bt.fullData.length === 0) {
            return { ok: false, error: 'Данные не загружены (S.bt.fullData пуст)' };
        }
        if (typeof window.detectFractal !== 'function') {
            return { ok: false, error: 'window.detectFractal не экспортирован' };
        }
        if (typeof window.handleSignal !== 'function') {
            return { ok: false, error: 'window.handleSignal не экспортирован' };
        }
        if (typeof window.closePosition !== 'function') {
            return { ok: false, error: 'window.closePosition не экспортирован' };
        }
        if (typeof window.openPosition !== 'function') {
            return { ok: false, error: 'window.openPosition не экспортирован' };
        }
        return { ok: true };
    }

    // ────────────────────────────────────────────────────────────────────────
    // PRINT SUMMARY
    // ────────────────────────────────────────────────────────────────────────
    function printSummary(report) {
        section('📊 ИТОГ');

        let totalOk = 0, totalWarn = 0, totalFail = 0, totalInfo = 0;
        const rows = [];

        Object.keys(report.modules).forEach(name => {
            const m = report.modules[name];
            const okCnt   = m.checks.filter(c => c.status === 'ok').length;
            const warnCnt = m.checks.filter(c => c.status === 'warn').length;
            const failCnt = m.checks.filter(c => c.status === 'fail').length;
            const infoCnt = m.checks.filter(c => c.status === 'info').length;
            totalOk += okCnt; totalWarn += warnCnt; totalFail += failCnt; totalInfo += infoCnt;

            const icon = failCnt > 0 ? '❌' : (warnCnt > 0 ? '⚠️' : (okCnt > 0 ? '✅' : 'ℹ️'));
            rows.push({
                'Модуль': name,
                'Статус': icon,
                'OK': okCnt,
                'WARN': warnCnt,
                'FAIL': failCnt,
                'INFO': infoCnt,
                'Время(мс)': m.durationMs || 0
            });
        });

        console.log(PREFIX + '  Депозит: $' + report.deposit +
                    ' | Риск: ' + report.risk + '%' +
                    ' | Комиссия: ' + (report.commission * 100).toFixed(3) + '%');
        console.log(PREFIX + '  Длительность: ' + (report.finishedAt - report.startedAt) + ' мс');
        console.log(PREFIX + '');
        console.log(PREFIX + '  По модулям:');
        rows.forEach(r => {
            console.log(
                PREFIX + '    ' + r['Статус'] + ' ' + r['Модуль'].padEnd(20) +
                ' | OK=' + r['OK'] + ' WARN=' + r['WARN'] +
                ' FAIL=' + r['FAIL'] + ' INFO=' + r['INFO'] +
                ' | ' + r['Время(мс)'] + ' ms'
            );
        });

        console.log(PREFIX + '');
        console.log(PREFIX + '  ИТОГО: ✅' + totalOk + ' ⚠️' + totalWarn + ' ❌' + totalFail + ' ℹ️' + totalInfo);

        if (report.errors.length > 0) {
            console.log(PREFIX + '');
            console.log(PREFIX + '  ❌ КРИТИЧНЫЕ ОШИБКИ (' + report.errors.length + '):');
            report.errors.slice(0, 20).forEach(e => console.log(PREFIX + '    - ' + e));
        }

        if (report.warnings.length > 0) {
            console.log(PREFIX + '');
            console.log(PREFIX + '  ⚠️  ПРЕДУПРЕЖДЕНИЯ (' + report.warnings.length + '):');
            report.warnings.slice(0, 20).forEach(w => console.log(PREFIX + '    - ' + w));
        }

        console.log(PREFIX + '');
        if (totalFail === 0) {
            console.log(PREFIX + '  ✅ ВСЕ МОДУЛИ ЗАВЕРШЕНЫ БЕЗ КРИТИЧНЫХ ОШИБОК');
        } else {
            console.log(PREFIX + '  ❌ ЕСТЬ КРИТИЧНЫЕ ОШИБКИ — СМ. ВЫШЕ');
        }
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
                    'MIN_TRADES': '—',
                    'INVERT': '—',
                    'WF': '—'
                });
                return;
            }
            const ov = m.override || {};
            const minT = ov.MIN_TRADES !== undefined ? ov.MIN_TRADES : CONFIG.MIN_TRADES;
            const inv = ov.INVERT_MODE !== undefined ? ov.INVERT_MODE : CONFIG.INVERT_MODE;
            const wf = ov.WALK_FORWARD !== undefined ? ov.WALK_FORWARD : CONFIG.WALK_FORWARD;
            rows.push({
                'Модуль': name,
                'Статус': m.enabled ? '✅ enabled' : '⬜ disabled',
                'Тип': m.mutates ? 'mutating' : 'read-only',
                'MIN_TRADES': minT,
                'INVERT': inv,
                'WF': wf ? 'on' : 'off'
            });
        });

        rows.forEach(r => {
            console.log(
                PREFIX + '   ' + r['Статус'].padEnd(16) +
                r['Модуль'].padEnd(20) +
                '[min=' + r['MIN_TRADES'] + ', inv=' + r['INVERT'] + ', wf=' + r['WF'] + ']'
            );
        });

        const enabledCount = Object.values(_state.modules).filter(m => m.enabled).length;
        const registeredCount = Object.keys(_state.modules).length;
        console.log(PREFIX + '');
        console.log(PREFIX + '  Зарегистрировано: ' + registeredCount + '/' + MODULE_ORDER.length +
                    ' | Включено: ' + enabledCount);
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: HELP
    // ────────────────────────────────────────────────────────────────────────
    function help() {
        section('📖 СПРАВКА OPTIMUS-PACK');
        console.log(PREFIX + '  Модульный набор оптимизаторов v' + VERSION);
        console.log(PREFIX + '');
        console.log(PREFIX + '  Базовые команды:');
        console.log(PREFIX + '    __OPT.list()                        — список модулей');
        console.log(PREFIX + '    __OPT.help()                        — эта справка');
        console.log(PREFIX + '    __OPT.run()                         — запустить всё включённое');
        console.log(PREFIX + '    __OPT.run("fast_v1")                — один модуль');
        console.log(PREFIX + '    __OPT.run(["fast_v1","full_all_v3"]) — несколько');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Псевдонимы run():');
        console.log(PREFIX + '    __OPT.run("all")     → все 5 модулей');
        console.log(PREFIX + '    __OPT.run("winner")  → full_onlywin_v3 + optymize_auto_v3');
        console.log(PREFIX + '    __OPT.run("quick")   → fast_v1 + optymize_auto_v2');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Управление модулями:');
        console.log(PREFIX + '    __OPT.enable("fast_v1")');
        console.log(PREFIX + '    __OPT.disable("fast_v1")');
        console.log(PREFIX + '    __OPT.enableAll()');
        console.log(PREFIX + '    __OPT.disableAll()');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Результаты:');
        console.log(PREFIX + '    __OPT.result                        — последний отчёт');
        console.log(PREFIX + '    __OPT.config                        — текущий CONFIG');
        console.log(PREFIX + '    __OPT.modules                       — реестр модулей');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Требования:');
        console.log(PREFIX + '    - window.__S (бот fractal_bot_v0.7 / v0.9)');
        console.log(PREFIX + '    - Загруженные данные (S.bt.fullData.length > 0)');
        console.log(PREFIX + '    - Экспортированные функции: detectFractal, handleSignal,');
        console.log(PREFIX + '      openPosition, closePosition, updateAdaptiveSL (опц.)');
        console.log(PREFIX + '');
        console.log(PREFIX + '  ⚠️  Комиссии всегда ВКЛ. Депозит/риск указываются в логе.');
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: ENABLE / DISABLE
    // ────────────────────────────────────────────────────────────────────────
    function enable(name) {
        if (!_state.modules[name]) {
            console.warn(PREFIX + ' Модуль "' + name + '" не зарегистрирован');
            return false;
        }
        _state.modules[name].enabled = true;
        console.log(PREFIX + ' ✅ ' + name + ' — enabled');
        return true;
    }
    function disable(name) {
        if (!_state.modules[name]) {
            console.warn(PREFIX + ' Модуль "' + name + '" не зарегистрирован');
            return false;
        }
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
        const startedAt = Date.now();

        console.log('\n' + PREFIX + ' ' + '═'.repeat(70));
        console.log(PREFIX + '  🚀 ЗАПУСК OPTIMUS-PACK v' + VERSION);
        console.log(PREFIX + '  Режим: ' + (only ? JSON.stringify(only) : 'всё включённое'));
        console.log(PREFIX + ' ' + '═'.repeat(70));

        // Проверка окружения
        const env = checkEnvironment();
        if (!env.ok) {
            console.error(PREFIX + ' ❌ Окружение не готово: ' + env.error);
            console.error(PREFIX + '    Проверьте: window.__S, загруженные данные, экспорт функций');
            return { ok: false, error: env.error };
        }

        const S = window.__S;

        // Лог-заголовок
        console.log(PREFIX + '  📁 Файл: ' + (S.bt.fileName || 'unknown'));
        console.log(PREFIX + '  📊 Баров: ' + S.bt.fullData.length);
        console.log(PREFIX + '  💰 Депозит: $' + CONFIG.DEPOSIT +
                    ' | 📐 Риск: ' + CONFIG.RISK_DEFAULT + '%' +
                    ' | 💸 Комиссия: ' + (CONFIG.COMMISSION_RATE * 100).toFixed(3) + '%');
        console.log(PREFIX + '');

        let moduleNames;
        try {
            moduleNames = resolveModules(only);
        } catch (e) {
            console.error(PREFIX + ' ❌ ' + e.message);
            return { ok: false, error: e.message };
        }

        if (moduleNames.length === 0) {
            console.warn(PREFIX + ' Нет модулей для запуска. Используйте __OPT.enable("fast_v1") или __OPT.run("all")');
            return { ok: false, error: 'Нет модулей для запуска' };
        }

        console.log(PREFIX + '  Модулей к запуску: ' + moduleNames.length + ' → ' + moduleNames.join(', '));

        const report = {
            version: VERSION,
            startedAt,
            finishedAt: null,
            deposit: CONFIG.DEPOSIT,
            risk: CONFIG.RISK_DEFAULT,
            commission: CONFIG.COMMISSION_RATE,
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

        window.__OPT.result = report;
        window.__OPT_RESULT = report;

        printSummary(report);

        return report;
    }

    // ────────────────────────────────────────────────────────────────────────
    // ИНИЦИАЛИЗАЦИЯ __OPT (без закрытия IIFE — закроется в Части 6)
    // ────────────────────────────────────────────────────────────────────────
    const __OPT = {
        version: VERSION,
        config: CONFIG,
        modules: _state.modules,
        // API
        run,
        list,
        help,
        enable,
        disable,
        enableAll,
        disableAll,
        // Результат (заполнится после первого run)
        result: null,
        // Внутренние хелперы (для модулей в частях 3–5)
        _internal: {
            PREFIX,
            CONFIG,
            MODULE_ORDER,
            ALIASES,
            ok, fail, warn, info,
            section,
            addLog,
            get, has, escapeHtml,
            newAccumulator,
            registerModule,
            withSnapshot,
            checkEnvironment
        }
    };

    window.__OPT = __OPT;
    window.__OPT_RESULT = null;

    // ════════════════════════════════════════════════════════════════════════
    // ⬇️  ЗДЕСЬ БУДУТ ЧАСТИ 2–5 (registerModule(...) для 5 модулей + общие функции)
    // ════════════════════════════════════════════════════════════════════════

    // ЧАСТЬ 6 ЗАКРОЕТ IIFE:  })();

// НЕ ЗАКРЫВАЕМ IIFE ЗДЕСЬ — оставлено для Части 6
// })();
    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 2. ОБЩИЕ ФУНКЦИИ
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // 2.1. АНАЛИЗ РЫНКА — ATR / ADX / StdDev / rangePct
    // ────────────────────────────────────────────────────────────────────────
    function calcATR(bars, period) {
        period = period || 14;
        if (!bars || bars.length < period + 1) return 0;
        let trs = [];
        for (let i = 1; i < bars.length; i++) {
            trs.push(Math.max(
                bars[i].h - bars[i].l,
                Math.abs(bars[i].h - bars[i-1].c),
                Math.abs(bars[i].l - bars[i-1].c)
            ));
        }
        const r = trs.slice(-period);
        return r.reduce((a, b) => a + b, 0) / r.length;
    }

    function calcADX(bars, period) {
        period = period || 14;
        if (!bars || bars.length < period * 2) return 0;
        let trs = [], pD = [], mD = [];
        for (let i = 1; i < bars.length; i++) {
            const h = bars[i].h, l = bars[i].l;
            const ph = bars[i-1].h, pl = bars[i-1].l, pc = bars[i-1].c;
            const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
            const pdm = (h - ph) > (pl - l) ? Math.max(h - ph, 0) : 0;
            const mdm = (pl - l) > (h - ph) ? Math.max(pl - l, 0) : 0;
            trs.push(tr); pD.push(pdm); mD.push(mdm);
        }
        const atr = trs.slice(-period).reduce((a, b) => a + b, 0) / period;
        if (atr === 0) return 0;
        const pDI = pD.slice(-period).reduce((a, b) => a + b, 0) / period / atr * 100;
        const mDI = mD.slice(-period).reduce((a, b) => a + b, 0) / period / atr * 100;
        const sum = pDI + mDI;
        return sum === 0 ? 0 : Math.abs(pDI - mDI) / sum * 100;
    }

    function calcStdDev(bars, period) {
        period = period || 50;
        if (!bars || bars.length < period) return 0;
        const closes = bars.slice(-period).map(b => b.c);
        const mean = closes.reduce((a, b) => a + b, 0) / closes.length;
        const variance = closes.reduce((s, c) => s + Math.pow(c - mean, 2), 0) / closes.length;
        return Math.sqrt(variance) / mean * 100;
    }

    // Определение типа рынка на всём файле
    function analyzeMarket(data) {
        if (!data || data.length < 10) {
            return {
                marketType: 'unknown',
                marketHint: '❓ НЕДОСТАТОЧНО ДАННЫХ',
                rangePct: 0, atrPct: 0, adx: 0, stdDevPct: 0,
                atr: 0, lastPrice: 0
            };
        }
        const N = data.length;
        const totalHigh = Math.max(...data.map(b => b.h));
        const totalLow = Math.min(...data.map(b => b.l));
        const lastPrice = data[N-1].c;
        const rangePct = totalLow > 0 ? (totalHigh - totalLow) / totalLow * 100 : 0;
        const atr = calcATR(data, 14);
        const atrPct = lastPrice > 0 ? atr / lastPrice * 100 : 0;
        const adx = calcADX(data, 14);
        const stdDevPct = calcStdDev(data, 50);

        let marketType, marketHint;
        if (rangePct < 5 && atrPct < 0.3 && adx < 25) {
            marketType = 'sideways';
            marketHint = '🔵 БОКОВИК — узкий диапазон, низкая волатильность';
        } else if (rangePct > 10 || adx > 30) {
            marketType = 'trend';
            marketHint = '🔴 ТРЕНД — сильное направленное движение';
        } else if (stdDevPct > 2.0) {
            marketType = 'volatile';
            marketHint = '🟡 ВОЛАТИЛЬНОСТЬ — высокие колебания без явного тренда';
        } else {
            marketType = 'mixed';
            marketHint = '⚪ СМЕШАННЫЙ — переходный режим';
        }

        return { marketType, marketHint, rangePct, atrPct, adx, stdDevPct, atr, lastPrice };
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.1.1. GET TIMER GRID — выбор диапазона holdBars по параметрам комбинации
    // ────────────────────────────────────────────────────────────────────────
    // Возвращает массив holdBars для конкретной стратегии/режима.
    //
    // Приоритеты (от высшего):
    //   1. steps != 0       → 'martingale'
    //   2. multiMode='add'  → 'add'
    //   3. strategy         → 'with_fix' / 'without_fix' / 'no_candle'
    //   4. fallback         → 'default'
    //
    // Аргументы:
    //   strategy   — 'with_fix' | 'without_fix' | 'no_candle'
    //   multiMode  — 'off' | 'add' | 'exclude'
    //   steps      — число (0 = без Мартингейла)
    //
    // Возвращает:
    //   Массив holdBars (гарантированно непустой).
    // ────────────────────────────────────────────────────────────────────────
    function getTimerGrid(strategy, multiMode, steps) {
        const tg = CONFIG.TIMER_GRID || {};
        const st = (steps === undefined || steps === null) ? 0 : steps;
        const mm = multiMode || 'off';

        // 1. Мартингейл (высший приоритет)
        if (st !== 0 && Array.isArray(tg.martingale) && tg.martingale.length > 0) {
            return tg.martingale.slice();
        }

        // 2. ADD-режим
        if (mm === 'add' && Array.isArray(tg.add) && tg.add.length > 0) {
            return tg.add.slice();
        }

        // 3. Стратегия
        if (strategy && Array.isArray(tg[strategy]) && tg[strategy].length > 0) {
            return tg[strategy].slice();
        }

        // 4. Fallback
        if (Array.isArray(tg.default) && tg.default.length > 0) {
            return tg.default.slice();
        }

        // Совсем крайний случай — [20]
        return [20];
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.2. SAVE / RESTORE S — для локального использования внутри модулей
    // ────────────────────────────────────────────────────────────────────────
    // ВАЖНО: withSnapshot уже оборачивает весь модуль.
    // saveS/restoreS — для случаев, когда нужно временно изменить S
    // внутри одного модуля (например, для серии прогонов).
    // ────────────────────────────────────────────────────────────────────────
    function saveS() {
        const S = window.__S;
        if (!S) return null;
        return {
            activeStrategy: S.activeStrategy,
            fractalL: S.fractalL,
            userBackstep: S.userBackstep,
            noCandleCheck: S.noCandleCheck,
            invertSignal: S.invertSignal,
            multiMode: S.multiMode,
            multiplier: S.multiplier,
            steps: S.steps,
            currentStepLevel: S.currentStepLevel,
            risk: JSON.parse(JSON.stringify(S.risk || {})),
            tp: JSON.parse(JSON.stringify(S.tp || {})),
            sl: JSON.parse(JSON.stringify(S.sl || {})),
            holdBars: S.holdBars,
            trailingEnabled: S.trailingEnabled,
            adaptiveSL: S.adaptiveSL,
            slMethod: S.slMethod,
            slMultiplier: S.slMultiplier,
            slPeriod: S.slPeriod,
            flags: JSON.parse(JSON.stringify(S.flags || {})),
            predictorMode: S.predictorMode,
            commissionEnabled: S.commissionEnabled,
            commissionRate: S.commissionRate
        };
    }

    function restoreS(snap) {
        if (!snap) return;
        const S = window.__S;
        if (!S) return;
        S.activeStrategy = snap.activeStrategy;
        S.fractalL = snap.fractalL;
        S.userBackstep = snap.userBackstep;
        S.noCandleCheck = snap.noCandleCheck;
        S.invertSignal = snap.invertSignal;
        S.multiMode = snap.multiMode;
        S.multiplier = snap.multiplier;
        S.steps = snap.steps;
        S.currentStepLevel = snap.currentStepLevel;
        S.risk = snap.risk;
        S.tp = snap.tp;
        S.sl = snap.sl;
        S.holdBars = snap.holdBars;
        S.trailingEnabled = snap.trailingEnabled;
        S.adaptiveSL = snap.adaptiveSL;
        S.slMethod = snap.slMethod;
        S.slMultiplier = snap.slMultiplier;
        S.slPeriod = snap.slPeriod;
        S.flags = snap.flags;
        S.predictorMode = snap.predictorMode;
        S.commissionEnabled = snap.commissionEnabled;
        S.commissionRate = snap.commissionRate;
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.3. RUN BACKTEST — единый запуск одной комбинации
    // ────────────────────────────────────────────────────────────────────────
    // Универсальная функция. Принимает cfg (комбинацию параметров),
    // data (бары), riskPct (риск), invert (инверсия сигналов).
    //
    // ВАЖНО: комиссии всегда ВКЛ (по требованию).
    // ВАЖНО: использует window.detectFractal / handleSignal / checkExit / openPosition / closePosition
    // ────────────────────────────────────────────────────────────────────────
    function runBacktest(cfg, data, riskPct, invert) {
        const S = window.__S;
        if (!S) return null;
        if (!data || data.length < 10) return null;

        const risk = (riskPct !== undefined && riskPct !== null) ? riskPct : CONFIG.RISK_DEFAULT;
        const inv = invert === true;

        // ─── Установка параметров комбинации ─────────────────────────────
        S.activeStrategy = cfg.strategy || 'with_fix';
        S.fractalL = cfg.fractalL !== undefined ? cfg.fractalL : 2;
        S.userBackstep = cfg.backstep !== undefined ? cfg.backstep : 2;
        S.noCandleCheck = cfg.noCandle === true || cfg.strategy === 'no_candle';
        S.invertSignal = inv;
        S.multiMode = cfg.multiMode || 'off';
        S.multiplier = cfg.multiplier || 1;
        S.steps = cfg.steps || 0;
        S.currentStepLevel = 1;
        S.risk = { value: risk, unit: 'percent' };
        S.tp = { value: cfg.tp || 0, unit: 'percent' };
        S.sl = { value: cfg.sl || 0, unit: 'percent' };
        S.holdBars = (cfg.holdBars !== undefined && cfg.holdBars !== null) ? cfg.holdBars : null;
        S.trailingEnabled = cfg.trailing === true;
        S.adaptiveSL = cfg.adaptiveSL === true;
        S.slMethod = cfg.slMethod || 'atr';
        S.slMultiplier = cfg.slMultiplier !== undefined ? cfg.slMultiplier : 1.5;
        S.slPeriod = cfg.slPeriod !== undefined ? cfg.slPeriod : 14;
        S.flags.sameSideRisk = cfg.sameSideRisk === true;
        S.flags.resetLossSeries = cfg.resetLossSeries === true;
        S.flags.excludeOnlyOpposite = cfg.excludeOnlyOpposite === true;
        S.predictorMode = 'off';   // предиктор выключен для чистого теста

        // ─── КОМИССИИ — всегда ВКЛ ───────────────────────────────────────
        S.commissionEnabled = CONFIG.COMMISSION_ENABLED;
        S.commissionRate = CONFIG.COMMISSION_RATE;

        // ─── Сброс состояния ─────────────────────────────────────────────
        S.bt.data = data.slice();
        S.bt.index = 0;
        S.bt.running = true;
        S.bt.paused = false;
        S.tradingActive = true;
        S.balance = CONFIG.DEPOSIT;
        S.initialBalance = CONFIG.DEPOSIT;
        S.positions = [];
        S.lossStreak = [];
        S.bars = [];
        S.lastSignalBarIndex = -1;
        S.adaptiveSLHistory = [];
        S.currentAdaptiveSL = null;
        S.stats = {
            with_fix: { sig:0, trd:0, w:0, l:0, pnl:0 },
            without_fix: { sig:0, trd:0, w:0, l:0, pnl:0 },
            no_candle: { sig:0, trd:0, w:0, l:0, pnl:0 }
        };

        // ─── Метрики просадки ────────────────────────────────────────────
        let maxRiskReached = 1;
        let maxDD = 0;
        let peakBalance = CONFIG.DEPOSIT;
        let maxSingleLoss = 0;

        // ─── Основной цикл прогона ───────────────────────────────────────
        while (S.bt.index < S.bt.data.length && S.bt.running) {
            const bar = S.bt.data[S.bt.index++];
            S.price = bar.c;
            S.bars.push(bar);
            S.bt.barTime = bar.t;

            if (S.currentStepLevel > maxRiskReached) maxRiskReached = S.currentStepLevel;
            if (S.balance > peakBalance) peakBalance = S.balance;
            const dd = peakBalance - S.balance;
            if (dd > maxDD) maxDD = dd;

            if (S.adaptiveSL && S.bars.length % 5 === 0 && typeof window.updateAdaptiveSL === 'function') {
                try { window.updateAdaptiveSL(); } catch (e) { /* ignore */ }
            }

            const bs = S.activeStrategy === 'with_fix' ? S.userBackstep :
                       (S.activeStrategy === 'without_fix' ? 0 : 2);
            const nc = S.activeStrategy === 'no_candle' || S.noCandleCheck;
            const balBefore = S.balance;

            // ВАЖНО: разные сигнатуры detectFractal в v0.7 и v0.9:
            //   v0.7: detectFractal(noCandle, backstep) — 2 аргумента
            //   v0.9: detectFractal(bars, L, bs, noCandle) — 4 аргумента
            const ver = detectVersion();
            let sig = null;
            try {
                if (ver === 'v0.7') {
                    sig = window.detectFractal(nc, bs);
                } else {
                    sig = window.detectFractal(S.bars, S.fractalL, bs, nc);
                }
            } catch (e) { /* ignore */ }
            
            if (sig) {
                try { window.handleSignal(sig, S.activeStrategy); } catch (e) { /* ignore */ }
            }
            try { window.checkExit(bar); } catch (e) { /* ignore */ }

            const ld = balBefore - S.balance;
            if (ld > maxSingleLoss) maxSingleLoss = ld;
        }

        // ─── Закрытие открытых позиций ───────────────────────────────────
        while (S.positions.length > 0) {
            try { window.closePosition(S.positions[0].id, S.price, 'Финал'); } catch (e) { break; }
        }

        // ─── Сбор результатов ────────────────────────────────────────────
        const stat = S.stats[S.activeStrategy];
        const trades = stat.trd;
        const win = stat.w;
        const loss = stat.l;
        const pnl = stat.pnl;
        const winRate = trades > 0 ? win / trades : 0;
        const pnlDD = maxDD > 0.001 ? pnl / maxDD : 0;

        // ─── Комиссия за прогон (для отчёта) ─────────────────────────────
        // Грубая оценка: 2 × rate × нотионал × сделок
        // точную сумму бот пишет в позициях, но их уже нет
        const commissionPaid = trades > 0
            ? trades * 2 * CONFIG.COMMISSION_RATE * CONFIG.DEPOSIT * (risk / 100)
            : 0;

        return {
            trades, win, loss, winRate, pnl,
            maxDD, maxRiskReached, maxSingleLoss, pnlDD,
            commissionPaid,
            finalBalance: S.balance,
            // Метаданные комбинации
            combo: {
                strategy: cfg.strategy,
                fractalL: cfg.fractalL,
                backstep: cfg.backstep,
                multiMode: cfg.multiMode,
                steps: cfg.steps,
                multiplier: cfg.multiplier,
                tp: cfg.tp,
                sl: cfg.sl,
                holdBars: cfg.holdBars,
                trailing: cfg.trailing,
                adaptiveSL: cfg.adaptiveSL,
                slMethod: cfg.slMethod,
                slMultiplier: cfg.slMultiplier,
                slPeriod: cfg.slPeriod,
                sameSideRisk: cfg.sameSideRisk,
                resetLossSeries: cfg.resetLossSeries,
                excludeOnlyOpposite: cfg.excludeOnlyOpposite
            },
            inverted: inv,
            risk: risk
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.4. GET INVERT COUNT — сколько комбинаций инвертировать
    // ────────────────────────────────────────────────────────────────────────
    function getInvertCount(totalCombos, mode) {
        if (mode === 'off') return 0;
        if (mode === 'full') return totalCombos;

        const topN = (mode === 'top10') ? 10 : (mode === 'top50') ? 50 : 0;
        if (topN === 0) return 0;

        if (totalCombos < topN) {
            addLog('Комбинаций (' + totalCombos + ') меньше topN (' + topN + ') — используем все', 'warn');
            return totalCombos;
        }
        return topN;
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.5. PICK BEST — выбор лучшей комбинации
    // ────────────────────────────────────────────────────────────────────────
    function pickBest(results, criterion) {
        if (!results || results.length === 0) return null;
        const crit = criterion || CONFIG.BEST_CRITERION;

        // Сначала — только прибыльные
        const profitable = results.filter(r => r.pnl > 0 && r.trades >= CONFIG.MIN_TRADES);
        if (profitable.length > 0) {
            return profitable.slice().sort((a, b) => {
                if (crit === 'pnl')   return b.pnl - a.pnl;
                if (crit === 'pnlDD') return b.pnlDD - a.pnlDD;
                if (crit === 'score') return (b._score || 0) - (a._score || 0);
                return b.pnl - a.pnl;
            })[0];
        }

        // Если прибыльных нет — fallback
        const valid = results.filter(r => r.trades >= CONFIG.MIN_TRADES);
        if (valid.length === 0) return null;
        const fb = CONFIG.AUTO_APPLY_FALLBACK;
        return valid.slice().sort((a, b) => {
            if (fb === 'pnl')   return b.pnl - a.pnl;
            if (fb === 'pnlDD') return b.pnlDD - a.pnlDD;
            if (fb === 'score') return (b._score || 0) - (a._score || 0);
            return b.pnl - a.pnl;
        })[0];
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.6. APPLY COMBO TO UI — унифицированная загрузка в UI
    // ────────────────────────────────────────────────────────────────────────
    // Принимает combo (объект) и S (состояние). Устанавливает параметры
    // в UI-элементы и в S. Возвращает true/false.
    // ────────────────────────────────────────────────────────────────────────
    function applyComboToUI(combo, S) {
        if (!combo || !S) return false;

        S.activeStrategy = combo.strategy || 'with_fix';
        S.fractalL = combo.fractalL !== undefined ? combo.fractalL : 2;
        S.userBackstep = combo.backstep !== undefined ? combo.backstep : 2;
        S.noCandleCheck = combo.noCandle === true || (combo.strategy === 'no_candle');
        S.invertSignal = combo.inverted === true;
        S.multiMode = combo.multiMode || 'off';
        S.multiplier = combo.multiplier !== undefined ? combo.multiplier : 1;
        S.steps = combo.steps !== undefined ? combo.steps : 0;
        S.currentStepLevel = 1;
        S.risk = { value: combo.risk || CONFIG.RISK_DEFAULT, unit: 'percent' };
        S.tp = { value: combo.tp || 0, unit: 'percent' };
        S.sl = { value: combo.sl || 0, unit: 'percent' };
        S.holdBars = (combo.holdBars !== undefined && combo.holdBars !== null) ? combo.holdBars : null;
        S.trailingEnabled = combo.trailing === true;
        S.adaptiveSL = combo.adaptiveSL === true;
        S.slMethod = combo.slMethod || 'atr';
        S.slMultiplier = combo.slMultiplier !== undefined ? combo.slMultiplier : 1.5;
        S.slPeriod = combo.slPeriod !== undefined ? combo.slPeriod : 14;
        S.flags.sameSideRisk = combo.sameSideRisk === true;
        S.flags.resetLossSeries = combo.resetLossSeries === true;
        S.flags.excludeOnlyOpposite = combo.excludeOnlyOpposite === true;
        S.predictorMode = combo.predictorMode || 'off';

        // ─── Универсальный setEl ────────────────────────────────────────
        function setEl(id, value) {
            const el = document.getElementById(id);
            if (!el) return false;
            if (el.type === 'checkbox') el.checked = !!value;
            else el.value = value;
            try {
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (e) { /* ignore */ }
            return true;
        }

        // ─── Карточки стратегий ─────────────────────────────────────────
        const cardMap = {
            'with_fix': 'cardWithFix',
            'without_fix': 'cardWithoutFix',
            'no_candle': 'cardNoCandle'
        };
        ['with_fix', 'without_fix', 'no_candle'].forEach(function (strat) {
            const card = document.getElementById(cardMap[strat]);
            if (card) {
                card.className = card.className.replace(/ active-(fix|old|nocandle)/g, '');
                card.classList.add('inactive');
            }
        });
        const activeCard = document.getElementById(cardMap[S.activeStrategy]);
        if (activeCard) {
            activeCard.classList.remove('inactive');
            if (S.activeStrategy === 'with_fix') activeCard.classList.add('active-fix');
            if (S.activeStrategy === 'without_fix') activeCard.classList.add('active-old');
            if (S.activeStrategy === 'no_candle') activeCard.classList.add('active-nocandle');
        }
        const activeStratName = document.getElementById('activeStrategyName');
        if (activeStratName) activeStratName.textContent = S.activeStrategy;

        // ─── Поля ввода ─────────────────────────────────────────────────
        setEl('fractalL', S.fractalL);
        setEl('backstepSlider', S.userBackstep);
        setEl('noCandleCheck', S.noCandleCheck);
        setEl('invertSignal', S.invertSignal ? 'true' : 'false');
        setEl('multiModeSelect', S.multiMode);
        setEl('multiplierValue', S.multiplier);
        setEl('stepsInput', S.steps);
        setEl('riskValue', S.risk.value);
        setEl('riskUnit', 'percent');
        setEl('tpValue', S.tp.value);
        setEl('tpUnit', 'percent');
        setEl('slValue', S.sl.value);
        setEl('slUnit', 'percent');
        setEl('holdBars', S.holdBars !== null ? S.holdBars : '');
        setEl('trailingToggle', S.trailingEnabled ? 'true' : 'false');
        setEl('adaptiveSLToggle', S.adaptiveSL ? 'true' : 'false');
        setEl('slMethod', S.slMethod);
        setEl('slMultiplier', S.slMultiplier);
        setEl('slPeriod', S.slPeriod);
        setEl('checkboxSameRisk', S.flags.sameSideRisk);
        setEl('checkboxResetSeries', S.flags.resetLossSeries);
        setEl('checkboxExcludeOnly', S.flags.excludeOnlyOpposite);

        // ─── Контейнеры адаптивного SL ──────────────────────────────────
        ['slMethodContainer', 'slMultiplierContainer', 'slPeriodContainer'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el) el.style.display = S.adaptiveSL ? 'inline-flex' : 'none';
        });

        // ─── Метки и статусы ────────────────────────────────────────────
        const lValueEl = document.getElementById('lValue');
        if (lValueEl) lValueEl.textContent = S.fractalL;
        const bsValueEl = document.getElementById('backstepValue');
        if (bsValueEl) bsValueEl.textContent = S.userBackstep;

        const statusUpdates = [
            ['effectiveBackstep', S.userBackstep],
            ['effectiveL', S.fractalL],
            ['timerStatus', S.holdBars ? S.holdBars + ' бар' : '—'],
            ['trailingStatus', S.trailingEnabled ? 'ВКЛ' : 'ВЫКЛ'],
            ['effectiveTP', S.tp.value ? S.tp.value + '%' : '—'],
            ['effectiveSL', S.sl.value ? S.sl.value + '%' : '—']
        ];
        statusUpdates.forEach(function (pair) {
            const el = document.getElementById(pair[0]);
            if (el) el.textContent = pair[1];
        });

        // ─── Финальный renderUI ─────────────────────────────────────────
        if (typeof window.renderUI === 'function') {
            try { window.renderUI(); } catch (e) { /* ignore */ }
        }
        return true;
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.7. RUN COMBOS WITH INVERSION — общий прогон с инверсией
    // ────────────────────────────────────────────────────────────────────────
    // Принимает:
    //   combos — массив комбинаций
    //   data — бары
    //   riskPct — риск (%)
    //   invertMode — 'off' | 'full' | 'top50' | 'top10'
    //
    // Возвращает объединённый массив результатов:
    //   normal (inverted=false) + inverted (inverted=true)
    // ────────────────────────────────────────────────────────────────────────
    function runCombosWithInversion(combos, data, riskPct, invertMode) {
        const results = [];
        const total = combos.length;

        addLog('Прогон ' + total + ' комбинаций (invert=' + (invertMode || CONFIG.INVERT_MODE) + ')...', 'info');

        // ─── ЭТАП 1: основной прогон (invert=false) ──────────────────────
        for (let i = 0; i < total; i++) {
            const r = runBacktest(combos[i], data, riskPct, /* invert */ false);
            if (r) results.push(r);
            if ((i + 1) % 50 === 0) addLog('  прогресс: ' + (i + 1) + '/' + total, 'info');
        }
        addLog('Основной прогон завершён: ' + results.length + ' результатов', 'ok');

        // ─── ЭТАП 2: определяем топ-N для инверсии ───────────────────────
        const mode = invertMode || CONFIG.INVERT_MODE;
        const topN = getInvertCount(total, mode);

        if (topN === 0) {
            addLog('Инверсия отключена (mode=' + mode + ')', 'info');
            return results;
        }

        // Сортируем основной прогон по P&L, берём топ-N
        const topForInversion = results.slice()
            .sort((a, b) => b.pnl - a.pnl)
            .slice(0, topN);

        addLog('Инверсия топ-' + topForInversion.length + ' комбинаций...', 'info');

        // ─── ЭТАП 3: инвертированный прогон ──────────────────────────────
        for (let i = 0; i < topForInversion.length; i++) {
            const baseCombo = topForInversion[i].combo;
            const r = runBacktest(baseCombo, data, riskPct, /* invert */ true);
            if (r) results.push(r);
            if ((i + 1) % 25 === 0) addLog('  инверсия: ' + (i + 1) + '/' + topForInversion.length, 'info');
        }
        addLog('Инвертированный прогон завершён: всего ' + results.length + ' результатов', 'ok');

        return results;
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.7.1. FORMAT COMBO LINE — полное описание комбинации одной строкой
    // ────────────────────────────────────────────────────────────────────────
    function formatComboLine(r, idx) {
        const c = r.combo || {};
        const inv = r.inverted ? 'INV=ON' : 'INV=off';
        const noCandle = c.noCandle || c.strategy === 'no_candle' ? 'on' : 'off';
        const trail = c.trailing ? 'ON' : 'off';
        const adapt = c.adaptiveSL
            ? (c.slMethod || 'atr') + '×' + (c.slMultiplier || 1.5) + '/p' + (c.slPeriod || 14)
            : 'off';
        const maxLvl = Math.pow(c.multiplier || 1, Math.abs(c.steps || 0)).toFixed(2);
        const ssr = c.sameSideRisk ? 'on' : 'off';
        const reset = c.resetLossSeries ? 'on' : 'off';
        const excl = c.excludeOnlyOpposite ? 'on' : 'off';

        const strategy = c.strategy || 'with_fix';
        const L = c.fractalL !== undefined ? c.fractalL : 2;
        const bs = c.backstep !== undefined ? c.backstep : 2;
        const mm = c.multiMode || 'off';
        const st = c.steps !== undefined ? c.steps : 0;
        const ml = c.multiplier !== undefined ? c.multiplier : 1;
        const tp = c.tp !== undefined ? c.tp : 0;
        const sl = c.sl !== undefined ? c.sl : 0;
        const timer = (c.holdBars !== undefined && c.holdBars !== null) ? c.holdBars : '—';

        const pnl = r.pnl >= 0 ? '+' + r.pnl.toFixed(2) : r.pnl.toFixed(2);
        const dd = r.maxDD.toFixed(2);
        const pnlDD = r.pnlDD.toFixed(2);
        const wr = (r.winRate * 100).toFixed(1);
        const mr = r.maxRiskReached.toFixed(2);

        return (idx !== undefined ? (idx + 1) + '. ' : '') +
            '[' + strategy + ' L' + L + ' bs' + bs + ' noCandle=' + noCandle + '] ' +
            '| MM=' + mm + ' st=' + st + ' ml=' + ml + ' maxLvl=' + maxLvl + 'x ' +
            '| TP=' + tp + '% SL=' + sl + '% timer=' + timer + ' ' +
            '| trail=' + trail + ' adaptSL=' + adapt + ' ' +
            '| flags: ssr=' + ssr + ' reset=' + reset + ' excl=' + excl + ' ' +
            '| ' + inv + ' ' +
            '| P&L=' + pnl + '$ DD=' + dd + '$ P&L/DD=' + pnlDD + ' ' +
            '| ' + r.trades + ' сд. WR=' + wr + '% maxRisk=' + mr + 'x';
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.8. PRINT MODULE REPORT — единый вывод топ-5 по P&L / P&L-DD / Score
    // ────────────────────────────────────────────────────────────────────────
    function printModuleReport(moduleName, results, opts) {
        opts = opts || {};
        const minTrades = opts.minTrades !== undefined ? opts.minTrades : CONFIG.MIN_TRADES;
        const topN = opts.topN !== undefined ? opts.topN : CONFIG.LOG_TOP_N;
        const deposit = opts.deposit !== undefined ? opts.deposit : CONFIG.DEPOSIT;
        const risk = opts.risk !== undefined ? opts.risk : CONFIG.RISK_DEFAULT;
        const commissionRate = opts.commission !== undefined ? opts.commission : CONFIG.COMMISSION_RATE;

        const valid = results.filter(r => r.trades >= minTrades);
        const profitable = valid.filter(r => r.pnl > 0);

        console.log(PREFIX + '');
        console.log(PREFIX + '  💰 Депозит: $' + deposit +
                    ' | 📐 Риск: ' + risk + '%' +
                    ' | 💸 Комиссия: ' + (commissionRate * 100).toFixed(3) + '%');
        console.log(PREFIX + '  📊 Всего: ' + results.length +
                    ' | Валидных (≥' + minTrades + '): ' + valid.length +
                    ' | Прибыльных: ' + profitable.length);

        // ─── ТОП-N ПО P&L ────────────────────────────────────────────────
        const topPnl = valid.slice().sort((a, b) => b.pnl - a.pnl).slice(0, topN);
        console.log(PREFIX + '');
        console.log(PREFIX + '  🏆 ТОП-' + topN + ' ПО P&L:');
        topPnl.forEach((r, i) => {
            console.log(PREFIX + '    ' + formatComboLine(r, i));
        });

        // ─── ТОП-N ПО P&L/DD ─────────────────────────────────────────────
        const topDD = valid.slice().sort((a, b) => b.pnlDD - a.pnlDD).slice(0, topN);
        console.log(PREFIX + '');
        console.log(PREFIX + '  💎 ТОП-' + topN + ' ПО P&L/DD:');
        topDD.forEach((r, i) => {
            console.log(PREFIX + '    ' + formatComboLine(r, i));
        });

        // ─── ТОП-N ПО SCORE ──────────────────────────────────────────────
        // Score = P&L/DD × riskPenalty × log10(trades)
        const scored = valid.map(r => {
            const riskPenalty = r.maxRiskReached <= 8 ? 1.0 : 1 / (r.maxRiskReached / 8);
            const tradeBonus = Math.log10(Math.max(10, r.trades));
            return Object.assign({}, r, { _score: r.pnlDD * riskPenalty * tradeBonus });
        }).sort((a, b) => b._score - a._score).slice(0, topN);

        console.log(PREFIX + '');
        console.log(PREFIX + '  📊 ТОП-' + topN + ' ПО SCORE (P&L/DD × riskPenalty × log(trades)):');
        scored.forEach((r, i) => {
            const baseLine = formatComboLine(r, i);
            console.log(PREFIX + '    ' + baseLine + ' | Score=' + r._score.toFixed(2));
        });
    }

    // ────────────────────────────────────────────────────────────────────────
    // 2.9. BUILD COMBO FROM STRATEGY GRID (утилита для модулей)
    // ────────────────────────────────────────────────────────────────────────
    // Принимает объект { strategy, L, bs, mm, steps, mult, tp, sl, holdBars, ... }
    // Возвращает нормализованную комбинацию для runBacktest.
    // ────────────────────────────────────────────────────────────────────────
    function buildCombo(opts) {
        return {
            strategy: opts.strategy || 'with_fix',
            fractalL: opts.fractalL !== undefined ? opts.fractalL : (opts.L !== undefined ? opts.L : 2),
            backstep: opts.backstep !== undefined ? opts.backstep : (opts.bs !== undefined ? opts.bs : 2),
            noCandle: opts.noCandle === true || opts.strategy === 'no_candle',
            multiMode: opts.multiMode || 'off',
            steps: opts.steps !== undefined ? opts.steps : 0,
            multiplier: opts.multiplier !== undefined ? opts.multiplier : (opts.mult !== undefined ? opts.mult : 1),
            tp: opts.tp !== undefined ? opts.tp : 1.5,
            sl: opts.sl !== undefined ? opts.sl : 1.0,
            holdBars: opts.holdBars !== undefined ? opts.holdBars : null,
            trailing: opts.trailing === true,
            adaptiveSL: opts.adaptiveSL === true,
            slMethod: opts.slMethod || 'atr',
            slMultiplier: opts.slMultiplier !== undefined ? opts.slMultiplier : 1.5,
            slPeriod: opts.slPeriod !== undefined ? opts.slPeriod : 14,
            sameSideRisk: opts.sameSideRisk === true,
            resetLossSeries: opts.resetLossSeries === true,
            excludeOnlyOpposite: opts.excludeOnlyOpposite === true,
            predictorMode: opts.predictorMode || 'off'
        };
    }

    // Экспорт общих функций во внутренний API (для частей 3–5)
    Object.assign(__OPT._internal, {
        calcATR,
        calcADX,
        calcStdDev,
        analyzeMarket,
        getTimerGrid,
        saveS,
        restoreS,
        runBacktest,
        getInvertCount,
        pickBest,
        applyComboToUI,
        runCombosWithInversion,
        printModuleReport,
        formatComboLine,
        buildCombo
    });
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 3. МОДУЛИ fast_v1 И full_all_v3
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ 1: fast_v1 — Адаптивный грид от типа рынка
    // Источник: fast_test_setup_v1.js
    // ────────────────────────────────────────────────────────────────────────
    registerModule('fast_v1', {
        enabled: false,
        mutates: true,
        requires: [],
        source: 'fast_test_setup_v1.js',
        description: 'Адаптивный грид от типа рынка (random 60)',
        override: {
            MIN_TRADES: 3,
            INVERT_MODE: 'top50',
            WALK_FORWARD: false,
            SCALING: false
        },
        run: fnFastV1
    });

    function fnFastV1() {
        const S = window.__S;
        if (!S) { fail('fast_v1: window.__S', 'не найден'); return null; }

        const cfg = mergeConfig('fast_v1');
        const DATA = S.bt.fullData.slice();
        const N = DATA.length;

        // ─── Анализ рынка ─────────────────────────────────────────────────
        const market = analyzeMarket(DATA);
        addLog('Модуль fast_v1', 'section');
        addLog('📁 Файл: ' + (S.bt.fileName || 'unknown'), 'info');
        addLog('📊 Баров: ' + N, 'info');
        addLog('🔍 Рынок: ' + market.marketHint, 'info');
        addLog('   range=' + market.rangePct.toFixed(2) + '% ATR/Price=' +
               market.atrPct.toFixed(3) + '% ADX=' + market.adx.toFixed(1), 'info');
        addLog('💰 Депозит: $' + cfg.DEPOSIT + ' | 📐 Риск: ' + cfg.RISK_DEFAULT + '% | 💸 Комиссия: ' +
               (cfg.COMMISSION_RATE * 100).toFixed(3) + '%', 'info');

        // ─── Адаптивные диапазоны параметров ──────────────────────────────
        let TP_GRID, SL_GRID, MULT_GRID, STEPS_GRID, MM_GRID, ADAPTIVE_GRID, STRAT_GRID;

        if (market.marketType === 'sideways') {
            const scale = Math.max(0.3, Math.min(3, market.rangePct / 3));
            const baseTP = Math.max(0.3, Math.min(2.0, 1.5 * scale));
            const baseSL = Math.max(0.5, Math.min(3.0, 2.0 * scale));
            TP_GRID = [baseTP*0.5, baseTP*0.75, baseTP, baseTP*1.5, baseTP*2];
            SL_GRID = [baseSL*0.5, baseSL*0.75, baseSL, baseSL*1.5, baseSL*2];
            MULT_GRID = [1.3, 1.5, 1.7, 1.8];
            STEPS_GRID = [-2, -3, -4, -5, -6];
            MM_GRID = ['exclude', 'add'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 2.0, period: 20 },
                { on: true, method: 'atr', mult: 2.5, period: 20 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 2, bs: 3 },
                { name: 'with_fix', L: 3, bs: 2 }
            ];
        } else if (market.marketType === 'trend') {
            const scale = Math.max(1, Math.min(3, market.rangePct / 10));
            const baseTP = Math.max(2, Math.min(8, 4 * scale));
            const baseSL = Math.max(1, Math.min(4, 2 * scale));
            TP_GRID = [baseTP*0.75, baseTP, baseTP*1.5];
            SL_GRID = [baseSL*0.5, baseSL*0.75, baseSL];
            MULT_GRID = [1.3, 1.5];
            STEPS_GRID = [0, -2, 2];
            MM_GRID = ['add', 'exclude', 'off'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 1.5, period: 14 },
                { on: true, method: 'percentile', mult: 2.5, period: 14 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 3, bs: 3 },
                { name: 'without_fix', L: 2, bs: 0 }
            ];
        } else {
            const baseTP = Math.max(1, Math.min(4, market.rangePct / 5));
            const baseSL = Math.max(1, Math.min(3, market.rangePct / 7));
            TP_GRID = [baseTP*0.5, baseTP, baseTP*1.5];
            SL_GRID = [baseSL*0.75, baseSL, baseSL*1.5];
            MULT_GRID = [1.3, 1.5, 1.7];
            STEPS_GRID = [-2, -3, -4, 0, 2, 3];
            MM_GRID = ['exclude', 'add', 'off'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 1.5, period: 14 },
                { on: true, method: 'volatility', mult: 1.5, period: 14 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 3, bs: 2 },
                { name: 'without_fix', L: 2, bs: 0 }
            ];
        }

        TP_GRID = TP_GRID.map(v => Math.round(Math.max(0.2, Math.min(10, v)) * 100) / 100);
        SL_GRID = SL_GRID.map(v => Math.round(Math.max(0.2, Math.min(8, v)) * 100) / 100);
        MULT_GRID = MULT_GRID.map(v => Math.round(v * 100) / 100);

        addLog('🎯 Грид: TP=' + TP_GRID.map(v => v.toFixed(2)).join(',') +
               '% | SL=' + SL_GRID.map(v => v.toFixed(2)).join(',') + '%', 'info');
        addLog('         mult=' + MULT_GRID.join(',') +
               ' | steps=' + STEPS_GRID.join(',') + ' | MM=' + MM_GRID.join(','), 'info');

        // ─── Генерация комбинаций (random, до 60) ─────────────────────────
        const MAX_COMBOS = 60;
        const TRAILING = (market.marketType === 'trend' || market.marketType === 'mixed');
        const TIMER = 20;

        const randomPick = arr => arr[Math.floor(Math.random() * arr.length)];
        const COMBOS = [];
        const seen = new Set();
        let attempts = 0;

        while (COMBOS.length < MAX_COMBOS && attempts < MAX_COMBOS * 10) {
            attempts++;
            const strat = randomPick(STRAT_GRID);
            const mm = randomPick(MM_GRID);
            const steps = randomPick(STEPS_GRID);
            const mult = randomPick(MULT_GRID);
            const tp = randomPick(TP_GRID);
            const sl = randomPick(SL_GRID);
            const ad = randomPick(ADAPTIVE_GRID);

            // Пропуск несовместимых
            if (mm === 'off' && steps !== 0) continue;
            if (mm === 'exclude' && steps === 0) continue;
            if (steps === 0 && mult > 1) continue;

            const key = strat.name + '_' + strat.L + '_' + strat.bs + '_' +
                        mm + '_' + steps + '_' + mult.toFixed(2) + '_' +
                        tp.toFixed(2) + '_' + sl.toFixed(2) + '_' +
                        ad.on + '_' + (ad.method || 'off');
            if (seen.has(key)) continue;
            seen.add(key);

            COMBOS.push(buildCombo({
                strategy: strat.name,
                fractalL: strat.L,
                backstep: strat.bs,
                multiMode: mm,
                steps, multiplier: mult,
                tp, sl,
                holdBars: TIMER,
                trailing: TRAILING,
                adaptiveSL: ad.on,
                slMethod: ad.method || 'atr',
                slMultiplier: ad.mult || 1.5,
                slPeriod: ad.period || 14,
                sameSideRisk: false,
                resetLossSeries: true,
                excludeOnlyOpposite: true
            }));
        }

        addLog('🧪 Комбинаций: ' + COMBOS.length + ' (attempts=' + attempts + ')', 'info');

        // ─── Прогон с инверсией ──────────────────────────────────────────
        const startGlobal = Date.now();
        const invertMode = cfg.INVERT_MODE;
        const results = runCombosWithInversion(COMBOS, DATA, cfg.RISK_DEFAULT, invertMode);

        const durationMs = Date.now() - startGlobal;

        // ─── Отчёт ────────────────────────────────────────────────────────
        printModuleReport('fast_v1', results, {
            minTrades: cfg.MIN_TRADES,
            topN: cfg.LOG_TOP_N,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        });

        // ─── Выбор лучшей (без авто-UI) ──────────────────────────────────
        // Патч A: авто-загрузка в UI отключена. Только отчёт в консоль.
        const best = pickBest(results, cfg.BEST_CRITERION);
        const applied = false;   // всегда false — UI не трогаем
        const bestIsProfitable = best ? best.pnl > 0 : false;

        // ─── Итог модуля ─────────────────────────────────────────────────
        if (best) {
            // Патч #11: полный вывод через formatComboLine
            addLog('🎯 ЛУЧШАЯ КОМБИНАЦИЯ:', 'ok');
            addLog('   ' + formatComboLine(best), 'ok');
        } else {
            addLog('⚠️ Нет валидных комбинаций', 'warn');
        }

        // ─── Возврат отчёта ──────────────────────────────────────────────
        return {
            module: 'fast_v1',
            marketType: market.marketType,
            marketMetrics: {
                rangePct: market.rangePct,
                atrPct: market.atrPct,
                adx: market.adx,
                stdDevPct: market.stdDevPct
            },
            combos: results,
            valid: results.filter(r => r.trades >= cfg.MIN_TRADES),
            profitable: results.filter(r => r.trades >= cfg.MIN_TRADES && r.pnl > 0),
            best,
            applied,
            inverted: best ? best.inverted : false,
            durationMs,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ 2: full_all_v3 — 6 стратегий (S1–S6)
    // Источник: full_test_autosetup_v3_ALL.js
    // ────────────────────────────────────────────────────────────────────────
    registerModule('full_all_v3', {
        enabled: false,
        mutates: true,
        requires: [],
        source: 'full_test_autosetup_v3_ALL.js',
        description: '6 стратегий (S1–S6), ~500 комбо',
        override: {
            MIN_TRADES: 5,
            INVERT_MODE: 'top50',
            WALK_FORWARD: false,
            SCALING: false
        },
        run: fnFullAllV3
    });

    function fnFullAllV3() {
        const S = window.__S;
        if (!S) { fail('full_all_v3: window.__S', 'не найден'); return null; }

        const cfg = mergeConfig('full_all_v3');
        const DATA = S.bt.fullData.slice();
        const N = DATA.length;

        // ─── Анализ рынка ─────────────────────────────────────────────────
        const market = analyzeMarket(DATA);
        addLog('Модуль full_all_v3 (6 стратегий)', 'section');
        addLog('📁 Файл: ' + (S.bt.fileName || 'unknown'), 'info');
        addLog('📊 Баров: ' + N, 'info');
        addLog('🔍 Рынок: ' + market.marketHint, 'info');
        addLog('💰 Депозит: $' + cfg.DEPOSIT + ' | 📐 Риск: ' + cfg.RISK_DEFAULT + '% | 💸 Комиссия: ' +
               (cfg.COMMISSION_RATE * 100).toFixed(3) + '%', 'info');

        // ─── Генерация комбинаций по 6 стратегиям ─────────────────────────
        const COMBOS = [];

        // S1: Одиночная с широким TP
        //      + вариации timer через getTimerGrid('with_fix', 'off', 0)
        //      + MART-вариант: тот же набор, но со steps≠0
        {
            const timerGrid = getTimerGrid('with_fix', 'off', 0);   // → [40,60,80]

            // S1-normal (steps=0)
            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [1.5, 2.0, 2.5, 3.0]) {
                        for (const sl of [1.0, 1.5, 2.0]) {
                            for (const holdBars of timerGrid) {
                                COMBOS.push(buildCombo({
                                    strategy: 'with_fix', fractalL: L, backstep: bs,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: true, adaptiveSL: true,
                                    slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                }));
                            }
                        }
                    }
                }
            }

            // S1-martingale (steps=2, 3, 4 — обратный Мартингейл)
            const timerGridMart = getTimerGrid('with_fix', 'off', 2);   // → [30,40,50]
            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3, 4]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGridMart) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S2: Прямой Мартингейл — расширенный
        //      steps: [2,3] → [2,3,4,5]
        //      mult:  [1.3,1.5] → [1.3,1.5,1.7]
        //      holdBars через getTimerGrid (martingale)
        {
            const timerGrid = getTimerGrid('with_fix', 'off', 2);   // → [30,40,50]

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3, 4, 5]) {
                        for (const mult of [1.3, 1.5, 1.7]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGrid) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S3: ADD (без Мартингейла)
        //      holdBars через getTimerGrid (add)
        //      + новая группа: ADD + Мартингейл
        {
            const timerGridAdd = getTimerGrid('with_fix', 'add', 0);     // → [40,60,80]

            // S3-normal (add, steps=0)
            for (const L of [3, 4]) {
                for (const bs of [3, 4]) {
                    for (const tp of [1.5, 2.0, 2.5]) {
                        for (const sl of [1.5, 2.0]) {
                            for (const ssr of [true, false]) {
                                for (const holdBars of timerGridAdd) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'add', steps: 0,
                                        tp, sl, holdBars,
                                        trailing: true, adaptiveSL: true,
                                        slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20,
                                        sameSideRisk: ssr
                                    }));
                                }
                            }
                        }
                    }
                }
            }

            // S3-martingale (add + steps≠0)
            const timerGridAddMart = getTimerGrid('with_fix', 'add', 2);  // → [40,60,80] (martingale)
            for (const L of [3, 4]) {
                for (const bs of [3, 4]) {
                    for (const steps of [2, 3]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGridAddMart) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'add', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S4: Counter-Trend (инверсия)
        //      holdBars через CONFIG.TIMER_GRID.counter
        {
            const timerGridCounter = (CONFIG.TIMER_GRID && Array.isArray(CONFIG.TIMER_GRID.counter))
                ? CONFIG.TIMER_GRID.counter.slice()
                : [20, 30, 40];

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [1.0, 1.5, 2.0]) {
                        for (const sl of [0.8, 1.0, 1.2]) {
                            for (const holdBars of timerGridCounter) {
                                COMBOS.push(buildCombo({
                                    strategy: 'with_fix', fractalL: L, backstep: bs,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: false, adaptiveSL: false
                                }));
                            }
                        }
                    }
                }
            }
        }

        // S5: Breakout (без свечи)
        //      holdBars через getTimerGrid('no_candle', ...)
        {
            const timerGridNC = getTimerGrid('no_candle', 'off', 0);   // → [40,60,80]

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [2.0, 2.5, 3.0]) {
                        for (const sl of [1.0, 1.5]) {
                            for (const holdBars of timerGridNC) {
                                COMBOS.push(buildCombo({
                                    strategy: 'no_candle', fractalL: L, backstep: bs, noCandle: true,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: true, adaptiveSL: true,
                                    slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                }));
                            }
                        }
                    }
                }
            }
        }

        // S6: Fast Scalp — БЕЗ Мартингейла
        //      holdBars через getTimerGrid('without_fix', ...)
        {
            const timerGridWF = getTimerGrid('without_fix', 'off', 0);   // → [10,15,20,25]

            for (const L of [2, 3]) {
                for (const tp of [1.0, 1.2, 1.5]) {
                    for (const sl of [0.5, 0.7, 0.8]) {
                        for (const holdBars of timerGridWF) {
                            COMBOS.push(buildCombo({
                                strategy: 'without_fix', fractalL: L, backstep: 0,
                                multiMode: 'off', steps: 0,
                                tp, sl, holdBars,
                                trailing: false, adaptiveSL: false
                            }));
                        }
                    }
                }
            }
        }

        // S7: Fast Scalp с Мартингейлом (НОВАЯ)
        {
            const timerGridWFM = getTimerGrid('without_fix', 'off', 2);   // → [30,40,50] (martingale)

            for (const L of [2, 3]) {
                for (const steps of [2, 3, 4]) {
                    for (const mult of [1.3, 1.5]) {
                        for (const tp of [1.0, 1.2, 1.5]) {
                            for (const sl of [0.5, 0.7, 0.8]) {
                                for (const holdBars of timerGridWFM) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'without_fix', fractalL: L, backstep: 0,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S8: Breakout с Мартингейлом (НОВАЯ)
        {
            const timerGridNCM = getTimerGrid('no_candle', 'off', 2);    // → [30,40,50] (martingale)

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [2.0, 2.5, 3.0]) {
                                for (const holdBars of timerGridNCM) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'no_candle', fractalL: L, backstep: bs, noCandle: true,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: true, adaptiveSL: true,
                                        slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        addLog('🧪 Комбинаций (8 стратегий): ' + COMBOS.length, 'info');

        if (COMBOS.length > CONFIG.MAX_COMBOS_WARN) {
            addLog('⚠️ Комбинаций больше ' + CONFIG.MAX_COMBOS_WARN +
                   ' — прогон может быть долгим', 'warn');
        }

        // ─── Прогон с инверсией ──────────────────────────────────────────
        const startGlobal = Date.now();
        const invertMode = cfg.INVERT_MODE;
        const results = runCombosWithInversion(COMBOS, DATA, cfg.RISK_DEFAULT, invertMode);

        const durationMs = Date.now() - startGlobal;

        // ─── Отчёт ────────────────────────────────────────────────────────
        printModuleReport('full_all_v3', results, {
            minTrades: cfg.MIN_TRADES,
            topN: cfg.LOG_TOP_N,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        });

        // ─── Группировка по стратегиям (для анализа) ──────────────────────
        const groups = {};
        results.forEach(r => {
            const key = r.combo.strategy + ' L' + r.combo.fractalL + ' bs' + r.combo.backstep;
            if (!groups[key]) groups[key] = { total: 0, profitable: 0, sumPnl: 0 };
            groups[key].total++;
            if (r.pnl > 0 && r.trades >= cfg.MIN_TRADES) groups[key].profitable++;
            groups[key].sumPnl += r.pnl;
        });

        console.log(PREFIX + '');
        console.log(PREFIX + '  📊 РАЗБИВКА ПО ГРУППАМ:');
        Object.keys(groups).forEach(k => {
            const g = groups[k];
            const avg = g.sumPnl / g.total;
            console.log(PREFIX + '    ' + k.padEnd(28) +
                       ' | ' + g.profitable + '/' + g.total + ' прибыльных' +
                       ' | ср.P&L=' + (avg >= 0 ? '+' : '') + avg.toFixed(2) + '$');
        });

        // ─── Выбор лучшей (без авто-UI) ──────────────────────────────────
        // Патч A: авто-загрузка в UI отключена. Только отчёт в консоль.
        const best = pickBest(results, cfg.BEST_CRITERION);
        const applied = false;

        // ─── Итог модуля ─────────────────────────────────────────────────
        if (best) {
            // Патч #11: полный вывод через formatComboLine
            addLog('🎯 ЛУЧШАЯ КОМБИНАЦИЯ:', 'ok');
            addLog('   ' + formatComboLine(best), 'ok');
        } else {
            addLog('⚠️ Нет валидных комбинаций', 'warn');
        }

        return {
            module: 'full_all_v3',
            marketType: market.marketType,
            marketMetrics: {
                rangePct: market.rangePct,
                atrPct: market.atrPct,
                adx: market.adx,
                stdDevPct: market.stdDevPct
            },
            combos: results,
            valid: results.filter(r => r.trades >= cfg.MIN_TRADES),
            profitable: results.filter(r => r.trades >= cfg.MIN_TRADES && r.pnl > 0),
            groups,
            best,
            applied,
            inverted: best ? best.inverted : false,
            durationMs,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // УТИЛИТА: mergeConfig — слияние общего CONFIG с override модуля
    // ────────────────────────────────────────────────────────────────────────
    function mergeConfig(moduleName) {
        const base = Object.assign({}, CONFIG);
        const mod = _state.modules[moduleName];
        if (mod && mod.override) {
            Object.assign(base, mod.override);
        }
        return base;
    }

    // Добавляем mergeConfig во внутренний API
    Object.assign(__OPT._internal, {
        mergeConfig
    });
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 4. МОДУЛЬ full_onlywin_v3
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ 3: full_onlywin_v3 — 6 стратегий с фокусом на WIN
    // Источник: full_test_autosetup_v3_onlyWIN.js
    // ────────────────────────────────────────────────────────────────────────
    registerModule('full_onlywin_v3', {
        enabled: false,
        mutates: true,
        requires: [],
        source: 'full_test_autosetup_v3_onlyWIN.js',
        description: '6 стратегий (S1–S6), фокус на прибыльные',
        override: {
            MIN_TRADES: 5,
            INVERT_MODE: 'top50',
            WALK_FORWARD: false,
            SCALING: false,
            // Особенность этого модуля: при авто-UI усиленно фильтруем прибыльные
            ONLY_PROFITABLE_UI: true
        },
        run: fnFullOnlyWinV3
    });

    function fnFullOnlyWinV3() {
        const S = window.__S;
        if (!S) { fail('full_onlywin_v3: window.__S', 'не найден'); return null; }

        const cfg = mergeConfig('full_onlywin_v3');
        const DATA = S.bt.fullData.slice();
        const N = DATA.length;

        // ─── Анализ рынка ─────────────────────────────────────────────────
        const market = analyzeMarket(DATA);
        addLog('Модуль full_onlywin_v3 (6 стратегий, фокус на WIN)', 'section');
        addLog('📁 Файл: ' + (S.bt.fileName || 'unknown'), 'info');
        addLog('📊 Баров: ' + N, 'info');
        addLog('🔍 Рынок: ' + market.marketHint, 'info');
        addLog('💰 Депозит: $' + cfg.DEPOSIT + ' | 📐 Риск: ' + cfg.RISK_DEFAULT + '% | 💸 Комиссия: ' +
               (cfg.COMMISSION_RATE * 100).toFixed(3) + '%', 'info');
        addLog('🎯 Режим: только прибыльные в UI (fallback → ' + cfg.AUTO_APPLY_FALLBACK + ')', 'info');

        // ─── Генерация комбинаций по 6 стратегиям (аналогично full_all_v3) ─
        const COMBOS = [];

        // S1: Одиночная с широким TP
        //      + вариации timer через getTimerGrid('with_fix', 'off', 0)
        //      + MART-вариант: тот же набор, но со steps≠0
        {
            const timerGrid = getTimerGrid('with_fix', 'off', 0);   // → [40,60,80]

            // S1-normal (steps=0)
            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [1.5, 2.0, 2.5, 3.0]) {
                        for (const sl of [1.0, 1.5, 2.0]) {
                            for (const holdBars of timerGrid) {
                                COMBOS.push(buildCombo({
                                    strategy: 'with_fix', fractalL: L, backstep: bs,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: true, adaptiveSL: true,
                                    slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                }));
                            }
                        }
                    }
                }
            }

            // S1-martingale (steps=2, 3, 4 — обратный Мартингейл)
            const timerGridMart = getTimerGrid('with_fix', 'off', 2);   // → [30,40,50]
            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3, 4]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGridMart) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S2: Прямой Мартингейл — расширенный
        //      steps: [2,3] → [2,3,4,5]
        //      mult:  [1.3,1.5] → [1.3,1.5,1.7]
        //      holdBars через getTimerGrid (martingale)
        {
            const timerGrid = getTimerGrid('with_fix', 'off', 2);   // → [30,40,50]

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3, 4, 5]) {
                        for (const mult of [1.3, 1.5, 1.7]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGrid) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S3: ADD (без Мартингейла)
        //      holdBars через getTimerGrid (add)
        //      + новая группа: ADD + Мартингейл
        {
            const timerGridAdd = getTimerGrid('with_fix', 'add', 0);     // → [40,60,80]

            // S3-normal (add, steps=0)
            for (const L of [3, 4]) {
                for (const bs of [3, 4]) {
                    for (const tp of [1.5, 2.0, 2.5]) {
                        for (const sl of [1.5, 2.0]) {
                            for (const ssr of [true, false]) {
                                for (const holdBars of timerGridAdd) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'add', steps: 0,
                                        tp, sl, holdBars,
                                        trailing: true, adaptiveSL: true,
                                        slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20,
                                        sameSideRisk: ssr
                                    }));
                                }
                            }
                        }
                    }
                }
            }

            // S3-martingale (add + steps≠0)
            const timerGridAddMart = getTimerGrid('with_fix', 'add', 2);  // → [40,60,80] (martingale)
            for (const L of [3, 4]) {
                for (const bs of [3, 4]) {
                    for (const steps of [2, 3]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [1.5, 2.0, 2.5]) {
                                for (const holdBars of timerGridAddMart) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'with_fix', fractalL: L, backstep: bs,
                                        multiMode: 'add', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S4: Counter-Trend (инверсия)
        //      holdBars через CONFIG.TIMER_GRID.counter
        {
            const timerGridCounter = (CONFIG.TIMER_GRID && Array.isArray(CONFIG.TIMER_GRID.counter))
                ? CONFIG.TIMER_GRID.counter.slice()
                : [20, 30, 40];

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [1.0, 1.5, 2.0]) {
                        for (const sl of [0.8, 1.0, 1.2]) {
                            for (const holdBars of timerGridCounter) {
                                COMBOS.push(buildCombo({
                                    strategy: 'with_fix', fractalL: L, backstep: bs,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: false, adaptiveSL: false
                                }));
                            }
                        }
                    }
                }
            }
        }

        // S5: Breakout (без свечи)
        //      holdBars через getTimerGrid('no_candle', ...)
        {
            const timerGridNC = getTimerGrid('no_candle', 'off', 0);   // → [40,60,80]

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const tp of [2.0, 2.5, 3.0]) {
                        for (const sl of [1.0, 1.5]) {
                            for (const holdBars of timerGridNC) {
                                COMBOS.push(buildCombo({
                                    strategy: 'no_candle', fractalL: L, backstep: bs, noCandle: true,
                                    multiMode: 'off', steps: 0,
                                    tp, sl, holdBars,
                                    trailing: true, adaptiveSL: true,
                                    slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                }));
                            }
                        }
                    }
                }
            }
        }

        // S6: Fast Scalp — БЕЗ Мартингейла
        //      holdBars через getTimerGrid('without_fix', ...)
        {
            const timerGridWF = getTimerGrid('without_fix', 'off', 0);   // → [10,15,20,25]

            for (const L of [2, 3]) {
                for (const tp of [1.0, 1.2, 1.5]) {
                    for (const sl of [0.5, 0.7, 0.8]) {
                        for (const holdBars of timerGridWF) {
                            COMBOS.push(buildCombo({
                                strategy: 'without_fix', fractalL: L, backstep: 0,
                                multiMode: 'off', steps: 0,
                                tp, sl, holdBars,
                                trailing: false, adaptiveSL: false
                            }));
                        }
                    }
                }
            }
        }

        // S7: Fast Scalp с Мартингейлом (НОВАЯ)
        {
            const timerGridWFM = getTimerGrid('without_fix', 'off', 2);   // → [30,40,50] (martingale)

            for (const L of [2, 3]) {
                for (const steps of [2, 3, 4]) {
                    for (const mult of [1.3, 1.5]) {
                        for (const tp of [1.0, 1.2, 1.5]) {
                            for (const sl of [0.5, 0.7, 0.8]) {
                                for (const holdBars of timerGridWFM) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'without_fix', fractalL: L, backstep: 0,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl, holdBars,
                                        trailing: false, adaptiveSL: false
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // S8: Breakout с Мартингейлом (НОВАЯ)
        {
            const timerGridNCM = getTimerGrid('no_candle', 'off', 2);    // → [30,40,50] (martingale)

            for (const L of [2, 3]) {
                for (const bs of [2, 3]) {
                    for (const steps of [2, 3]) {
                        for (const mult of [1.3, 1.5]) {
                            for (const tp of [2.0, 2.5, 3.0]) {
                                for (const holdBars of timerGridNCM) {
                                    COMBOS.push(buildCombo({
                                        strategy: 'no_candle', fractalL: L, backstep: bs, noCandle: true,
                                        multiMode: 'off', steps, multiplier: mult,
                                        tp, sl: 1.5, holdBars,
                                        trailing: true, adaptiveSL: true,
                                        slMethod: 'atr', slMultiplier: 2.0, slPeriod: 20
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        addLog('🧪 Комбинаций (8 стратегий): ' + COMBOS.length, 'info');

        if (COMBOS.length > CONFIG.MAX_COMBOS_WARN) {
            addLog('⚠️ Комбинаций больше ' + CONFIG.MAX_COMBOS_WARN +
                   ' — прогон может быть долгим', 'warn');
        }

        // ─── Прогон с инверсией ──────────────────────────────────────────
        const startGlobal = Date.now();
        const invertMode = cfg.INVERT_MODE;
        const results = runCombosWithInversion(COMBOS, DATA, cfg.RISK_DEFAULT, invertMode);

        const durationMs = Date.now() - startGlobal;

        // ─── Отчёт ────────────────────────────────────────────────────────
        printModuleReport('full_onlywin_v3', results, {
            minTrades: cfg.MIN_TRADES,
            topN: cfg.LOG_TOP_N,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        });

        // ─── Группировка по стратегиям ────────────────────────────────────
        const groups = {};
        results.forEach(r => {
            const key = r.combo.strategy + ' L' + r.combo.fractalL + ' bs' + r.combo.backstep;
            if (!groups[key]) groups[key] = { total: 0, profitable: 0, sumPnl: 0 };
            groups[key].total++;
            if (r.pnl > 0 && r.trades >= cfg.MIN_TRADES) groups[key].profitable++;
            groups[key].sumPnl += r.pnl;
        });

        console.log(PREFIX + '');
        console.log(PREFIX + '  📊 РАЗБИВКА ПО ГРУППАМ (только WIN):');
        Object.keys(groups).forEach(k => {
            const g = groups[k];
            const avg = g.sumPnl / g.total;
            const winRate = g.total > 0 ? (g.profitable / g.total * 100).toFixed(0) : 0;
            console.log(PREFIX + '    ' + k.padEnd(28) +
                       ' | ' + g.profitable + '/' + g.total + ' (' + winRate + '%) прибыльных' +
                       ' | ср.P&L=' + (avg >= 0 ? '+' : '') + avg.toFixed(2) + '$');
        });

        // ─── Особый анализ: только прибыльные стратегии ───────────────────
        const profitableResults = results.filter(r => r.trades >= cfg.MIN_TRADES && r.pnl > 0);
        const profitableGroups = {};
        profitableResults.forEach(r => {
            const key = r.combo.strategy + ' L' + r.combo.fractalL + ' bs' + r.combo.backstep;
            if (!profitableGroups[key]) profitableGroups[key] = 0;
            profitableGroups[key]++;
        });

        console.log(PREFIX + '');
        console.log(PREFIX + '  🏆 ГРУППЫ С ПРИБЫЛЬНЫМИ КОМБИНАЦИЯМИ:');
        const groupKeys = Object.keys(profitableGroups);
        if (groupKeys.length > 0) {
            groupKeys.sort((a, b) => profitableGroups[b] - profitableGroups[a]);
            groupKeys.forEach(k => {
                console.log(PREFIX + '    ' + k.padEnd(28) + ' | ' + profitableGroups[k] + ' прибыльных комбо');
            });
        } else {
            console.log(PREFIX + '    ⚠️ Нет групп с прибыльными комбинациями');
        }

        // ─── Выбор лучшей (без авто-UI) ──────────────────────────────────
        // Патч A: авто-загрузка в UI отключена. Только отчёт в консоль.
        // По требованию: только прибыльные. Fallback на pnlDD при отсутствии.
        let best = null;
        let bestIsProfitable = false;

        if (profitableResults.length > 0) {
            // Есть прибыльные → выбираем лучшую по BEST_CRITERION
            best = profitableResults.slice().sort((a, b) => {
                const crit = cfg.BEST_CRITERION;
                if (crit === 'pnl')   return b.pnl - a.pnl;
                if (crit === 'pnlDD') return b.pnlDD - a.pnlDD;
                if (crit === 'score') {
                    // Пересчёт score на лету
                    const scoreA = a.pnlDD * Math.log10(Math.max(10, a.trades));
                    const scoreB = b.pnlDD * Math.log10(Math.max(10, b.trades));
                    return scoreB - scoreA;
                }
                return b.pnl - a.pnl;
            })[0];
            bestIsProfitable = true;
        } else {
            // Прибыльных нет → fallback на pnlDD среди валидных
            addLog('⚠️ Прибыльных комбинаций нет — fallback на ' + cfg.AUTO_APPLY_FALLBACK, 'warn');
            const valid = results.filter(r => r.trades >= cfg.MIN_TRADES);
            if (valid.length > 0) {
                best = valid.slice().sort((a, b) => b.pnlDD - a.pnlDD)[0];
                addLog('⚠️ ВНИМАНИЕ: комбинация убыточная!', 'warn');
            }
        }

        // Патч A: авто-загрузка в UI отключена
        // if (best && cfg.AUTO_APPLY) { applied = applyComboToUI(best, S); }
        const applied = false;   // ← ФИКС: UI не трогаем

        // ─── Итог модуля ─────────────────────────────────────────────────
        if (best) {
            // Патч #11: полный вывод + специфичный флаг прибыльности
            addLog('🎯 ЛУЧШАЯ КОМБИНАЦИЯ:', 'ok');
            addLog('   ' + formatComboLine(best), 'ok');
            addLog('   Прибыльность: ' + (bestIsProfitable ? '✅ ПРИБЫЛЬНАЯ' : '⚠️ УБЫТОЧНАЯ'), 'ok');
        } else {
            addLog('⚠️ Нет валидных комбинаций', 'warn');
        }

        // ─── Возврат отчёта ──────────────────────────────────────────────
        return {
            module: 'full_onlywin_v3',
            marketType: market.marketType,
            marketMetrics: {
                rangePct: market.rangePct,
                atrPct: market.atrPct,
                adx: market.adx,
                stdDevPct: market.stdDevPct
            },
            combos: results,
            valid: results.filter(r => r.trades >= cfg.MIN_TRADES),
            profitable: profitableResults,
            groups,
            profitableGroups,
            best,
            bestIsProfitable,
            applied,
            inverted: best ? best.inverted : false,
            durationMs,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        };
    }
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 5. МОДУЛИ optymize_auto_v2 И optymize_auto_v3
    // ════════════════════════════════════════════════════════════════════════

    // ────────────────────────────────────────────────────────────────────────
    // УТИЛИТА: runWalkForward — walk-forward проверка топ-N
    // ────────────────────────────────────────────────────────────────────────
    function runWalkForward(topResults, fullData, riskPct, ratio) {
        if (!topResults || topResults.length === 0) return topResults;
        const r = (ratio !== undefined && ratio !== null) ? ratio : 0.6;
        const N = fullData.length;
        const splitIdx = Math.floor(N * r);
        const trainData = fullData.slice(0, splitIdx);
        const testData = fullData.slice(splitIdx);

        addLog('Walk-forward: train=' + trainData.length + ', test=' + testData.length, 'info');

        topResults.forEach(item => {
            const trainR = runBacktest(item.combo, trainData, riskPct, item.inverted);
            const testR = runBacktest(item.combo, testData, riskPct, item.inverted);

            item._wf = {
                trainPnl: trainR ? trainR.pnl : 0,
                trainTrades: trainR ? trainR.trades : 0,
                testPnl: testR ? testR.pnl : 0,
                testTrades: testR ? testR.trades : 0,
                stability: (trainR && trainR.pnl !== 0)
                    ? testR.pnl / trainR.pnl
                    : (testR && testR.pnl > 0 ? 1 : 0)
            };

            // WF-бонус
            const wf = item._wf;
            let wfBonus = 1.0;
            if (wf.testPnl <= 0) wfBonus = 0.3;
            else if (wf.testTrades < 3) wfBonus = 0.5;
            else if (wf.stability > 0.5 && wf.stability < 1.5) wfBonus = 1.2;
            else if (wf.stability >= 1.5) wfBonus = 1.1;
            else wfBonus = 0.8;

            // Пересчитываем score с WF
            const baseScore = item._score || (item.pnlDD * Math.log10(Math.max(10, item.trades)));
            item._scoreWF = baseScore * wfBonus;
        });

        return topResults;
    }

    // ────────────────────────────────────────────────────────────────────────
    // УТИЛИТА: runScaling — масштабирование risk для топ-N
    // ────────────────────────────────────────────────────────────────────────
    function runScaling(topResults, fullData, riskValues) {
        if (!topResults || topResults.length === 0) return [];
        const risks = riskValues || [1, 2, 5, 10];
        const scalingResults = [];

        topResults.forEach(item => {
            const scaling = [];
            risks.forEach(risk => {
                const r = runBacktest(item.combo, fullData, risk, item.inverted);
                if (r) {
                    scaling.push({
                        risk: risk,
                        pnl: parseFloat(r.pnl.toFixed(2)),
                        maxDD: parseFloat(r.maxDD.toFixed(2)),
                        maxLoss: parseFloat(r.maxSingleLoss.toFixed(2)),
                        trades: r.trades,
                        winRate: parseFloat((r.winRate * 100).toFixed(1)),
                        pnlDD: parseFloat(r.pnlDD.toFixed(2)),
                        linearity: r.pnl > 0 ? parseFloat((r.pnl / risk).toFixed(2)) : null
                    });
                }
            });
            scalingResults.push({
                comboName: item.combo.strategy + ' ' + item.combo.multiMode + ' ' +
                           item.combo.steps + '×' + item.combo.multiplier +
                           (item.inverted ? ' [INV]' : ''),
                scaling
            });
        });

        return scalingResults;
    }

    // ────────────────────────────────────────────────────────────────────────
    // УТИЛИТА: printWalkForward — вывод WF-результатов
    // ────────────────────────────────────────────────────────────────────────
    function printWalkForward(topResults, topN) {
        const n = topN || CONFIG.LOG_TOP_N;
        console.log(PREFIX + '');
        console.log(PREFIX + '  📈 WALK-FORWARD (топ-' + n + ' по Score+WF):');
        const sorted = topResults.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0)).slice(0, n);
        sorted.forEach((item, i) => {
            const wf = item._wf || { trainPnl: 0, testPnl: 0, trainTrades: 0, testTrades: 0, stability: 0 };
            const c = item.combo;
            const inv = item.inverted ? ' [INV]' : '';
            console.log(
                PREFIX + '    ' + (i + 1) + '. [' + c.strategy + ' L' + c.fractalL + ' bs' + c.backstep + inv + '] ' +
                ' | ScoreWF=' + (item._scoreWF || 0).toFixed(2) +
                ' | WF: train=' + wf.trainPnl.toFixed(2) + '$ (' + wf.trainTrades + 'сд), ' +
                'test=' + wf.testPnl.toFixed(2) + '$ (' + wf.testTrades + 'сд), ' +
                'stab=' + wf.stability.toFixed(2)
            );
        });
    }

    // ────────────────────────────────────────────────────────────────────────
    // УТИЛИТА: printScaling — вывод масштабирования risk
    // ────────────────────────────────────────────────────────────────────────
    function printScaling(scalingResults, topN) {
        const n = topN || 3;
        console.log(PREFIX + '');
        console.log(PREFIX + '  📈 МАСШТАБИРОВАНИЕ RISK (топ-' + n + '):');
        scalingResults.slice(0, n).forEach(sr => {
            console.log(PREFIX + '    [' + sr.comboName + ']');
            sr.scaling.forEach(s => {
                console.log(
                    PREFIX + '      risk=' + s.risk + '% → P&L=' + (s.pnl >= 0 ? '+' : '') + s.pnl + '$' +
                    ' | DD=' + s.maxDD + '$' +
                    ' | maxLoss=' + s.maxLoss + '$' +
                    ' | ' + s.trades + ' сд.' +
                    (s.linearity !== null ? ' | P&L/risk=' + s.linearity : '')
                );
            });
        });
    }

    // ════════════════════════════════════════════════════════════════════════
    // 🔄 ROLLING WALK-FORWARD — многократная проверка устойчивости
    // ────────────────────────────────────────────────────────────────────────
    // В отличие от runWalkForward (одна train/test проверка),
    // rolling делает N последовательных проверок на расширяющемся окне:
    //
    //   split 1: train=[0..60%],  test=[60..70%]
    //   split 2: train=[0..70%],  test=[70..80%]
    //   split 3: train=[0..80%],  test=[80..90%]
    //   split 4: train=[0..90%],  test=[90..100%]
    //
    // Возвращает массив с полями:
    //   _wf.splits[]            — массив результатов по каждому сплиту
    //   _wf.passCount           — сколько сплитов прошли (testPnl > 0)
    //   _wf.totalSplits         — всего сплитов
    //   _wf.medianTestPnl       — медиана testPnl по сплитам
    //   _wf.meanTestPnl         — средний testPnl
    //   _wf.worstTestPnl        — худший testPnl
    //   _wf.bestTestPnl         — лучший testPnl
    //   _wf.stabilityScore      — сводный балл устойчивости [0..1]
    //   _wf.passed              — true если комбинация считается надёжной
    //
    // Также обновляет _scoreWF для сортировки.
    // ════════════════════════════════════════════════════════════════════════
    function runRollingWalkForward(topResults, fullData, riskPct, opts) {
        if (!topResults || topResults.length === 0) return topResults;
        opts = opts || {};
        
        const splitCount = opts.splitCount || 4;
        const initialTrainRatio = opts.initialTrainRatio || 0.6;
        const testRatio = opts.testRatio || 0.1;
        const minTestTrades = opts.minTestTrades !== undefined ? opts.minTestTrades : 3;
        const requiredPasses = opts.requiredPasses !== undefined
            ? opts.requiredPasses
            : Math.ceil(splitCount / 2);

        const N = fullData.length;

        addLog('Rolling Walk-Forward: ' + splitCount + ' сплитов, ' +
               'initialTrain=' + (initialTrainRatio * 100).toFixed(0) + '%, ' +
               'test=' + (testRatio * 100).toFixed(0) + '% каждый',
               'info');

        topResults.forEach(item => {
            const splits = [];
            let passCount = 0;
            let sumTestPnl = 0;
            let bestTestPnl = -Infinity;
            let worstTestPnl = Infinity;

            for (let s = 0; s < splitCount; s++) {
                const trainRatio = initialTrainRatio + s * testRatio;
                const testStartRatio = trainRatio;
                const testEndRatio = Math.min(1.0, trainRatio + testRatio);

                if (testEndRatio <= testStartRatio) break;

                const trainEnd = Math.floor(N * trainRatio);
                const testStart = Math.floor(N * testStartRatio);
                const testEnd = Math.floor(N * testEndRatio);

                const trainData = fullData.slice(0, trainEnd);
                const testData = fullData.slice(testStart, testEnd);

                if (trainData.length < 20 || testData.length < 10) continue;

                let trainR = null, testR = null;
                try {
                    trainR = runBacktest(item.combo, trainData, riskPct, item.inverted);
                    testR = runBacktest(item.combo, testData, riskPct, item.inverted);
                } catch (e) {
                    continue;
                }

                const split = {
                    idx: s,
                    trainStartRatio: 0,
                    trainEndRatio: trainRatio,
                    testStartRatio: testStartRatio,
                    testEndRatio: testEndRatio,
                    trainPnl: trainR ? trainR.pnl : 0,
                    trainTrades: trainR ? trainR.trades : 0,
                    testPnl: testR ? testR.pnl : 0,
                    testTrades: testR ? testR.trades : 0,
                    stability: (trainR && trainR.pnl !== 0)
                        ? (testR.pnl / trainR.pnl)
                        : (testR && testR.pnl > 0 ? 1 : 0)
                };
                splits.push(split);

                if (split.testPnl > 0 && split.testTrades >= minTestTrades) {
                    passCount++;
                }
                sumTestPnl += split.testPnl;
                if (split.testPnl > bestTestPnl) bestTestPnl = split.testPnl;
                if (split.testPnl < worstTestPnl) worstTestPnl = split.testPnl;
            }

            if (splits.length === 0) {
                item._wf = {
                    splits: [], passCount: 0, totalSplits: 0,
                    medianTestPnl: 0, meanTestPnl: 0,
                    bestTestPnl: 0, worstTestPnl: 0,
                    stabilityScore: 0,
                    passed: false
                };
                item._scoreWF = 0;
                return;
            }

            const sortedTest = splits.map(s => s.testPnl).sort((a, b) => a - b);
            const mid = Math.floor(sortedTest.length / 2);
            const medianTestPnl = sortedTest.length % 2 === 0
                ? (sortedTest[mid - 1] + sortedTest[mid]) / 2
                : sortedTest[mid];
            const meanTestPnl = sumTestPnl / splits.length;

            const passRatio = passCount / splits.length;
            const medianBonus = medianTestPnl > 0 ? 0.3 : 0;
            const stabilityAvg = splits.reduce((acc, s) => {
                const s2 = Math.max(-2, Math.min(2, s.stability || 0));
                return acc + s2;
            }, 0) / splits.length;
            const stabilityBonus = stabilityAvg > 0 ? 0.2 : 0;

            let stabilityScore = passRatio * 0.5 + medianBonus + stabilityBonus;
            stabilityScore = Math.max(0, Math.min(1, stabilityScore));

            const passed = passCount >= requiredPasses && medianTestPnl > 0;

            item._wf = {
                splits: splits,
                passCount: passCount,
                totalSplits: splits.length,
                requiredPasses: requiredPasses,
                medianTestPnl: medianTestPnl,
                meanTestPnl: meanTestPnl,
                bestTestPnl: bestTestPnl,
                worstTestPnl: worstTestPnl,
                stabilityScore: stabilityScore,
                passed: passed
            };

            const baseScore = item._score || (item.pnlDD * Math.log10(Math.max(10, item.trades)));
            const wfMultiplier = passed ? (0.5 + stabilityScore * 0.5) : (stabilityScore * 0.3);
            item._scoreWF = baseScore * wfMultiplier;
        });

        return topResults;
    }

    // ────────────────────────────────────────────────────────────────────────
    // PRINT ROLLING WF — вывод результатов
    // ────────────────────────────────────────────────────────────────────────
    function printRollingWF(topResults, topN) {
        const n = topN || CONFIG.LOG_TOP_N;
        console.log(PREFIX + '');
        console.log(PREFIX + '  📈 ROLLING WALK-FORWARD (топ-' + n + ' по ScoreWF):');
        console.log(PREFIX + '  ─────────────────────────────────────────────────────────────');
        const sorted = topResults.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0)).slice(0, n);
        
        sorted.forEach((item, i) => {
            const wf = item._wf || {};
            const c = item.combo;
            const inv = item.inverted ? ' [INV]' : '';
            const passed = wf.passed ? '✅' : '❌';
            
            console.log(
                PREFIX + '    ' + (i + 1) + '. ' + passed +
                ' [' + c.strategy + ' L' + c.fractalL + ' bs' + c.backstep + inv + ']' +
                ' | ScoreWF=' + (item._scoreWF || 0).toFixed(2) +
                ' | Pass: ' + wf.passCount + '/' + wf.totalSplits +
                ' | median=' + (wf.medianTestPnl || 0).toFixed(2) + '$' +
                ' | mean=' + (wf.meanTestPnl || 0).toFixed(2) + '$' +
                ' | worst=' + (wf.worstTestPnl === Infinity ? '—' : wf.worstTestPnl.toFixed(2) + '$') +
                ' | stabScore=' + (wf.stabilityScore || 0).toFixed(2)
            );
            
            if (i < 3 && wf.splits && wf.splits.length > 0) {
                wf.splits.forEach(s => {
                    console.log(
                        PREFIX + '         split#' + s.idx +
                        ' train=' + s.trainPnl.toFixed(2) + '$ (' + s.trainTrades + 'сд)' +
                        ' test=' + s.testPnl.toFixed(2) + '$ (' + s.testTrades + 'сд)' +
                        ' stab=' + s.stability.toFixed(2)
                    );
                });
            }
        });
        console.log(PREFIX + '  ─────────────────────────────────────────────────────────────');
    }

    // Добавляем утилиты во внутренний API
    Object.assign(__OPT._internal, {
        runWalkForward,
        runRollingWalkForward,
        runScaling,
        printWalkForward,
        printRollingWF,
        printScaling
    });

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ 4: optymize_auto_v2 — L=3-4, TP=1.5-3%, WF + scaling
    // Источник: optymize_test_autosetup_v2.js
    // ────────────────────────────────────────────────────────────────────────
    registerModule('optymize_auto_v2', {
        enabled: false,
        mutates: true,
        requires: [],
        source: 'optymize_test_autosetup_v2.js',
        description: 'L=3-4, TP=1.5-3% + WF + scaling',
        override: {
            MIN_TRADES: 8,
            INVERT_MODE: 'top50',
            WALK_FORWARD: true,
            SCALING: true
        },
        run: fnOptymizeAutoV2
    });

    function fnOptymizeAutoV2() {
        const S = window.__S;
        if (!S) { fail('optymize_auto_v2: window.__S', 'не найден'); return null; }

        const cfg = mergeConfig('optymize_auto_v2');
        const DATA = S.bt.fullData.slice();
        const N = DATA.length;

        // ─── Анализ рынка ─────────────────────────────────────────────────
        const market = analyzeMarket(DATA);
        addLog('Модуль optymize_auto_v2 (L=3-4, TP=1.5-3%, WF+scaling)', 'section');
        addLog('📁 Файл: ' + (S.bt.fileName || 'unknown'), 'info');
        addLog('📊 Баров: ' + N, 'info');
        addLog('🔍 Рынок: ' + market.marketHint, 'info');
        addLog('💰 Депозит: $' + cfg.DEPOSIT + ' | 📐 Риск: ' + cfg.RISK_DEFAULT + '% | 💸 Комиссия: ' +
               (cfg.COMMISSION_RATE * 100).toFixed(3) + '%', 'info');
        addLog('⚙️ WF: ' + (cfg.WALK_FORWARD ? 'ВКЛ' : 'ВЫКЛ') +
               ' | Scaling: ' + (cfg.SCALING ? 'ВКЛ' : 'ВЫКЛ'), 'info');

        // ─── Модифицированный грид: L=3-4, TP=1.5-3% ─────────────────────
        const TP_GRID = [1.5, 2.0, 2.5, 3.0];
        const SL_GRID = [1.0, 1.5, 2.0];
        const MULT_GRID = [1.3, 1.4, 1.5, 1.6];
        const STEPS_GRID = [-2, -3, -4];
        const MM_GRID = ['exclude', 'add'];
        const ADAPTIVE_GRID = [
            { on: true, method: 'atr', mult: 2.0, period: 20 },
            { on: true, method: 'atr', mult: 2.5, period: 20 },
            { on: false }
        ];
        const STRAT_GRID = [
            { name: 'with_fix', L: 3, bs: 3 },
            { name: 'with_fix', L: 3, bs: 4 },
            { name: 'with_fix', L: 4, bs: 3 },
            { name: 'with_fix', L: 4, bs: 4 }
        ];

        addLog('🎯 Грид: L=3,4 | bs=3,4 | TP=' + TP_GRID.join(',') +
               '% | SL=' + SL_GRID.join(',') + '% | timer=20', 'info');

        // ─── Генерация комбинаций ────────────────────────────────────────
        const COMBOS = [];
        const seen = new Set();
        const TIMER = 20;

        for (const strat of STRAT_GRID) {
            for (const mm of MM_GRID) {
                for (const steps of STEPS_GRID) {
                    if (mm === 'off' && steps !== 0) continue;
                    for (const mult of MULT_GRID) {
                        for (const tp of TP_GRID) {
                            for (const sl of SL_GRID) {
                                for (const ad of ADAPTIVE_GRID) {
                                    const key = strat.name + '_' + strat.L + '_' + strat.bs + '_' +
                                                mm + '_' + steps + '_' + mult + '_' + tp + '_' + sl + '_' +
                                                ad.on + '_' + (ad.method || 'off');
                                    if (seen.has(key)) continue;
                                    seen.add(key);
                                    COMBOS.push(buildCombo({
                                        strategy: strat.name,
                                        fractalL: strat.L, backstep: strat.bs,
                                        multiMode: mm, steps, multiplier: mult,
                                        tp, sl,
                                        holdBars: TIMER,
                                        trailing: market.marketType !== 'sideways',
                                        adaptiveSL: ad.on,
                                        slMethod: ad.method || 'atr',
                                        slMultiplier: ad.mult || 1.5,
                                        slPeriod: ad.period || 14,
                                        sameSideRisk: false,
                                        resetLossSeries: true,
                                        excludeOnlyOpposite: true
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // Ограничение MAX_COMBOS (150)
        const MAX_COMBOS = 150;
        if (COMBOS.length > MAX_COMBOS) {
            for (let i = COMBOS.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [COMBOS[i], COMBOS[j]] = [COMBOS[j], COMBOS[i]];
            }
            COMBOS.length = MAX_COMBOS;
        }

        addLog('🧪 Комбинаций: ' + COMBOS.length, 'info');

        // ─── Прогон с инверсией ──────────────────────────────────────────
        const startGlobal = Date.now();
        const results = runCombosWithInversion(COMBOS, DATA, cfg.RISK_DEFAULT, cfg.INVERT_MODE);

        // ─── Отчёт ────────────────────────────────────────────────────────
        printModuleReport('optymize_auto_v2', results, {
            minTrades: cfg.MIN_TRADES,
            topN: cfg.LOG_TOP_N,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        });

        // ─── Rolling Walk-forward ────────────────────────────────────────
        const valid = results.filter(r => r.trades >= cfg.MIN_TRADES);
        let wfResults = null;
        if (cfg.WALK_FORWARD && valid.length >= 10) {
            const top10 = valid.slice().sort((a, b) => b.pnl - a.pnl).slice(0, 10);
            // 🔄 ROLLING: 4 сплита, расширяющееся окно
            wfResults = runRollingWalkForward(top10, DATA, cfg.RISK_DEFAULT, {
                splitCount: 4,
                initialTrainRatio: 0.6,
                testRatio: 0.1,
                minTestTrades: 3,
                requiredPasses: 3
            });
            printRollingWF(wfResults, cfg.LOG_TOP_N);
        }

        // ─── Scaling ─────────────────────────────────────────────────────
        let scalingResults = null;
        if (cfg.SCALING && valid.length >= 5) {
            const top5 = valid.slice().sort((a, b) => b.pnl - a.pnl).slice(0, 5);
            scalingResults = runScaling(top5, DATA, [1, 2, 5, 10]);
            printScaling(scalingResults, 3);
        }

        const durationMs = Date.now() - startGlobal;

        // ─── Выбор лучшей (без авто-UI) ──────────────────────────────────
        // Патч A: авто-загрузка в UI отключена. Только отчёт в консоль.
        // 🔒 Жёсткий фильтр: только комбинации, прошедшие rolling WF
        let best = null;
        if (wfResults && wfResults.length > 0) {
            const passed = wfResults.filter(r => r._wf && r._wf.passed === true);
            if (passed.length > 0) {
                best = passed.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0))[0];
                addLog('✅ Найдено ' + passed.length + ' комбинаций, прошедших rolling WF', 'ok');
            } else {
                addLog('⚠️ Нет комбинаций, прошедших rolling WF — торговать не рекомендуется', 'warn');
                best = wfResults.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0))[0];
            }
        } else {
            best = pickBest(results, cfg.BEST_CRITERION);
        }

        // Патч A: авто-загрузка в UI отключена
        // if (best && cfg.AUTO_APPLY) { ... }
        const applied = false;   // ФИКС: UI не трогаем

        // ─── Итог ────────────────────────────────────────────────────────
        if (best) {
            // Патч #11: полный вывод + Rolling WF
            addLog('🎯 ЛУЧШАЯ КОМБИНАЦИЯ:', 'ok');
            addLog('   ' + formatComboLine(best), 'ok');
            if (best._wf && best._wf.splits) {
                addLog('   🔄 Rolling WF: Pass=' + best._wf.passCount + '/' + best._wf.totalSplits +
                       ' | median=' + best._wf.medianTestPnl.toFixed(2) + '$' +
                       ' | mean=' + best._wf.meanTestPnl.toFixed(2) + '$' +
                       ' | worst=' + (best._wf.worstTestPnl === Infinity ? '—' : best._wf.worstTestPnl.toFixed(2) + '$') +
                       ' | stabScore=' + best._wf.stabilityScore.toFixed(2) +
                       ' | passed=' + (best._wf.passed ? '✅' : '❌'), 'ok');
            }
        } else {
            addLog('⚠️ Нет валидных комбинаций', 'warn');
        }

        return {
            module: 'optymize_auto_v2',
            marketType: market.marketType,
            marketMetrics: {
                rangePct: market.rangePct,
                atrPct: market.atrPct,
                adx: market.adx,
                stdDevPct: market.stdDevPct
            },
            combos: results,
            valid,
            profitable: valid.filter(r => r.pnl > 0),
            wfResults,
            scalingResults,
            best,
            applied,
            inverted: best ? best.inverted : false,
            durationMs,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // МОДУЛЬ 5: optymize_auto_v3 — Адаптив от рынка + WF
    // Источник: optymize_test_autosetup_v3.js
    // ────────────────────────────────────────────────────────────────────────
    registerModule('optymize_auto_v3', {
        enabled: false,
        mutates: true,
        requires: [],
        source: 'optymize_test_autosetup_v3.js',
        description: 'Адаптив от рынка + WF',
        override: {
            MIN_TRADES: 10,
            INVERT_MODE: 'top50',
            WALK_FORWARD: true,
            SCALING: false
        },
        run: fnOptymizeAutoV3
    });

    function fnOptymizeAutoV3() {
        const S = window.__S;
        if (!S) { fail('optymize_auto_v3: window.__S', 'не найден'); return null; }

        const cfg = mergeConfig('optymize_auto_v3');
        const DATA = S.bt.fullData.slice();
        const N = DATA.length;

        // ─── Анализ рынка ─────────────────────────────────────────────────
        const market = analyzeMarket(DATA);
        addLog('Модуль optymize_auto_v3 (адаптив + WF)', 'section');
        addLog('📁 Файл: ' + (S.bt.fileName || 'unknown'), 'info');
        addLog('📊 Баров: ' + N, 'info');
        addLog('🔍 Рынок: ' + market.marketHint, 'info');
        addLog('💰 Депозит: $' + cfg.DEPOSIT + ' | 📐 Риск: ' + cfg.RISK_DEFAULT + '% | 💸 Комиссия: ' +
               (cfg.COMMISSION_RATE * 100).toFixed(3) + '%', 'info');
        addLog('⚙️ WF: ' + (cfg.WALK_FORWARD ? 'ВКЛ' : 'ВЫКЛ'), 'info');

        // ─── Адаптивный грид от типа рынка ───────────────────────────────
        let TP_GRID, SL_GRID, MULT_GRID, STEPS_GRID, MM_GRID, ADAPTIVE_GRID, STRAT_GRID;

        if (market.marketType === 'sideways') {
            const scale = Math.max(0.3, Math.min(3, market.rangePct / 3));
            const baseTP = Math.max(0.5, Math.min(2, 1.5 * scale));
            const baseSL = Math.max(0.5, Math.min(2.5, 1.5 * scale));
            TP_GRID = [baseTP*0.7, baseTP, baseTP*1.3, baseTP*1.7];
            SL_GRID = [baseSL*0.7, baseSL, baseSL*1.3];
            MULT_GRID = [1.3, 1.4, 1.5, 1.6, 1.7];
            STEPS_GRID = [-2, -3, -4, -5];
            MM_GRID = ['exclude', 'add'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 2.0, period: 20 },
                { on: true, method: 'atr', mult: 2.5, period: 20 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 2, bs: 3 },
                { name: 'with_fix', L: 3, bs: 2 }
            ];
        } else if (market.marketType === 'trend') {
            const scale = Math.max(1, Math.min(3, market.rangePct / 10));
            const baseTP = Math.max(2, Math.min(8, 4 * scale));
            const baseSL = Math.max(1, Math.min(4, 2 * scale));
            TP_GRID = [baseTP*0.7, baseTP, baseTP*1.3];
            SL_GRID = [baseSL*0.6, baseSL*0.8, baseSL];
            MULT_GRID = [1.3, 1.5, 1.7];
            STEPS_GRID = [0, -2, 2];
            MM_GRID = ['add', 'exclude', 'off'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 1.5, period: 14 },
                { on: true, method: 'percentile', mult: 2.5, period: 14 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 3, bs: 3 },
                { name: 'without_fix', L: 2, bs: 0 }
            ];
        } else {
            const baseTP = Math.max(1, Math.min(4, market.rangePct / 5));
            const baseSL = Math.max(1, Math.min(3, market.rangePct / 7));
            TP_GRID = [baseTP*0.7, baseTP, baseTP*1.3];
            SL_GRID = [baseSL*0.7, baseSL, baseSL*1.3];
            MULT_GRID = [1.3, 1.5, 1.7];
            STEPS_GRID = [-2, -3, -4, 0, 2];
            MM_GRID = ['exclude', 'add', 'off'];
            ADAPTIVE_GRID = [
                { on: true, method: 'atr', mult: 1.5, period: 14 },
                { on: true, method: 'volatility', mult: 1.5, period: 14 },
                { on: false }
            ];
            STRAT_GRID = [
                { name: 'with_fix', L: 2, bs: 2 },
                { name: 'with_fix', L: 3, bs: 2 },
                { name: 'without_fix', L: 2, bs: 0 }
            ];
        }

        TP_GRID = TP_GRID.map(v => Math.round(Math.max(0.2, Math.min(10, v)) * 100) / 100);
        SL_GRID = SL_GRID.map(v => Math.round(Math.max(0.2, Math.min(8, v)) * 100) / 100);
        MULT_GRID = MULT_GRID.map(v => Math.round(v * 100) / 100);

        addLog('🎯 Грид: TP=' + TP_GRID.map(v => v.toFixed(2)).join(',') +
               '% | SL=' + SL_GRID.map(v => v.toFixed(2)).join(',') + '%', 'info');

        // ─── Генерация комбинаций ────────────────────────────────────────
        const COMBOS = [];
        const seen = new Set();
        const TIMER = 20;

        for (const strat of STRAT_GRID) {
            for (const mm of MM_GRID) {
                for (const steps of STEPS_GRID) {
                    if (mm === 'off' && steps !== 0) continue;
                    if (steps === 0 && mm !== 'off' && mm !== 'add') continue;
                    for (const mult of MULT_GRID) {
                        if (steps === 0 && mult !== MULT_GRID[0]) continue;
                        for (const tp of TP_GRID) {
                            for (const sl of SL_GRID) {
                                for (const ad of ADAPTIVE_GRID) {
                                    const key = strat.name + '_' + strat.L + '_' + strat.bs + '_' +
                                                mm + '_' + steps + '_' + mult + '_' + tp + '_' + sl + '_' +
                                                ad.on + '_' + (ad.method || 'off');
                                    if (seen.has(key)) continue;
                                    seen.add(key);
                                    COMBOS.push(buildCombo({
                                        strategy: strat.name,
                                        fractalL: strat.L, backstep: strat.bs,
                                        multiMode: mm, steps, multiplier: mult,
                                        tp, sl,
                                        holdBars: TIMER,
                                        trailing: market.marketType !== 'sideways',
                                        adaptiveSL: ad.on,
                                        slMethod: ad.method || 'atr',
                                        slMultiplier: ad.mult || 1.5,
                                        slPeriod: ad.period || 14,
                                        sameSideRisk: false,
                                        resetLossSeries: true,
                                        excludeOnlyOpposite: true
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // Ограничение MAX_COMBOS (150)
        const MAX_COMBOS = 150;
        if (COMBOS.length > MAX_COMBOS) {
            for (let i = COMBOS.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [COMBOS[i], COMBOS[j]] = [COMBOS[j], COMBOS[i]];
            }
            COMBOS.length = MAX_COMBOS;
        }

        addLog('🧪 Комбинаций: ' + COMBOS.length, 'info');

        // ─── Прогон с инверсией ──────────────────────────────────────────
        const startGlobal = Date.now();
        const results = runCombosWithInversion(COMBOS, DATA, cfg.RISK_DEFAULT, cfg.INVERT_MODE);

        // ─── Отчёт ────────────────────────────────────────────────────────
        printModuleReport('optymize_auto_v3', results, {
            minTrades: cfg.MIN_TRADES,
            topN: cfg.LOG_TOP_N,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        });

        // ─── Rolling Walk-forward ────────────────────────────────────────
        const valid = results.filter(r => r.trades >= cfg.MIN_TRADES);
        let wfResults = null;
        if (cfg.WALK_FORWARD && valid.length >= 10) {
            const top10 = valid.slice().sort((a, b) => b.pnl - a.pnl).slice(0, 10);
            // 🔄 ROLLING: 4 сплита, расширяющееся окно
            wfResults = runRollingWalkForward(top10, DATA, cfg.RISK_DEFAULT, {
                splitCount: 4,
                initialTrainRatio: 0.6,
                testRatio: 0.1,
                minTestTrades: 3,
                requiredPasses: 3
            });
            printRollingWF(wfResults, cfg.LOG_TOP_N);
        }

        const durationMs = Date.now() - startGlobal;

        // ─── Выбор лучшей (без авто-UI) ──────────────────────────────────
        // Патч A: авто-загрузка в UI отключена. Только отчёт в консоль.
        // 🔒 Жёсткий фильтр: только комбинации, прошедшие rolling WF
        let best = null;
        if (wfResults && wfResults.length > 0) {
            const passed = wfResults.filter(r => r._wf && r._wf.passed === true);
            if (passed.length > 0) {
                best = passed.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0))[0];
                addLog('✅ Найдено ' + passed.length + ' комбинаций, прошедших rolling WF', 'ok');
            } else {
                addLog('⚠️ Нет комбинаций, прошедших rolling WF — торговать не рекомендуется', 'warn');
                best = wfResults.slice().sort((a, b) => (b._scoreWF || 0) - (a._scoreWF || 0))[0];
            }
        } else {
            best = pickBest(results, cfg.BEST_CRITERION);
        }

        // Патч A: авто-загрузка в UI отключена
        // if (best && cfg.AUTO_APPLY) { ... }
        const applied = false;   // ФИКС: UI не трогаем

        // ─── Итог ────────────────────────────────────────────────────────
        if (best) {
            // Патч #11: полный вывод + Rolling WF
            addLog('🎯 ЛУЧШАЯ КОМБИНАЦИЯ:', 'ok');
            addLog('   ' + formatComboLine(best), 'ok');
            if (best._wf && best._wf.splits) {
                addLog('   🔄 Rolling WF: Pass=' + best._wf.passCount + '/' + best._wf.totalSplits +
                       ' | median=' + best._wf.medianTestPnl.toFixed(2) + '$' +
                       ' | mean=' + best._wf.meanTestPnl.toFixed(2) + '$' +
                       ' | worst=' + (best._wf.worstTestPnl === Infinity ? '—' : best._wf.worstTestPnl.toFixed(2) + '$') +
                       ' | stabScore=' + best._wf.stabilityScore.toFixed(2) +
                       ' | passed=' + (best._wf.passed ? '✅' : '❌'), 'ok');
            }
        } else {
            addLog('⚠️ Нет валидных комбинаций', 'warn');
        }

        return {
            module: 'optymize_auto_v3',
            marketType: market.marketType,
            marketMetrics: {
                rangePct: market.rangePct,
                atrPct: market.atrPct,
                adx: market.adx,
                stdDevPct: market.stdDevPct
            },
            combos: results,
            valid,
            profitable: valid.filter(r => r.pnl > 0),
            wfResults,
            best,
            applied,
            inverted: best ? best.inverted : false,
            durationMs,
            deposit: cfg.DEPOSIT,
            risk: cfg.RISK_DEFAULT,
            commission: cfg.COMMISSION_RATE
        };
    }
	    // ════════════════════════════════════════════════════════════════════════
    // ЧАСТЬ 6. ЗАКРЫТИЕ IIFE + ФИНАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
    // ════════════════════════════════════════════════════════════════════════

    // ─── Финальное сообщение о готовности ────────────────────────────────────
    const registeredCount = Object.keys(_state.modules).length;
    const enabledCount = Object.values(_state.modules).filter(m => m.enabled).length;

    console.log('\n' + PREFIX + ' ' + '═'.repeat(70));
    console.log(PREFIX + '  ✅ OPTIMUS-PACK v' + VERSION + ' — ГОТОВ');
    console.log(PREFIX + ' ' + '═'.repeat(70));
    console.log(PREFIX + '  Зарегистрировано модулей: ' + registeredCount + '/' + MODULE_ORDER.length);
    console.log(PREFIX + '  Включено по умолчанию:    ' + enabledCount);
    console.log(PREFIX + '');
    console.log(PREFIX + '  Быстрый старт:');
    console.log(PREFIX + '    __OPT.help()              — справка');
    console.log(PREFIX + '    __OPT.list()              — список модулей');
    console.log(PREFIX + '    __OPT.run("quick")        — fast_v1 + optymize_auto_v2');
    console.log(PREFIX + '    __OPT.run("winner")       — full_onlywin_v3 + optymize_auto_v3');
    console.log(PREFIX + '    __OPT.run("all")          — все 5 модулей');
    console.log(PREFIX + '');
    console.log(PREFIX + '  Псевдонимы run():');
    console.log(PREFIX + '    "all"     → все 5 модулей');
    console.log(PREFIX + '    "winner"  → full_onlywin_v3 + optymize_auto_v3');
    console.log(PREFIX + '    "quick"   → fast_v1 + optymize_auto_v2');
    console.log(PREFIX + '');
    console.log(PREFIX + '  Комиссии: всегда ВКЛ (' + (CONFIG.COMMISSION_RATE * 100).toFixed(3) + '%)');
    console.log(PREFIX + '  Депозит:  $' + CONFIG.DEPOSIT + ' | Риск: ' + CONFIG.RISK_DEFAULT + '%');
    console.log(PREFIX + ' ' + '═'.repeat(70) + '\n');

    // ─── Предупреждение, если не все модули зарегистрированы ─────────────────
    if (registeredCount < MODULE_ORDER.length) {
        const missing = MODULE_ORDER.filter(n => !_state.modules[n]);
        console.warn(PREFIX + ' ⚠️  Не зарегистрированы модули: ' + missing.join(', '));
        console.warn(PREFIX + '     Возможно, некоторые части (1–6) не склеены.');
    }

    // ─── Обновляем финальную версию __OPT ────────────────────────────────────
    window.__OPT.version = VERSION;
    window.__OPT.config = CONFIG;
    window.__OPT.modules = _state.modules;

    // ─── Экспорт вспомогательных данных для отладки ──────────────────────────
    window.__OPT._debug = {
        state: _state,
        logs: function () { return _state.logs.slice(); },
        dump: function () {
            return {
                version: VERSION,
                registeredModules: Object.keys(_state.modules),
                enabledModules: Object.keys(_state.modules).filter(n => _state.modules[n].enabled),
                config: CONFIG,
                lastResult: _state.result
            };
        }
    };

// ════════════════════════════════════════════════════════════════════════════
// ЗАКРЫТИЕ IIFE
// ════════════════════════════════════════════════════════════════════════════
})();

