/* ============================================================================
 * ⚙️ CONFIG-EDITOR v1.2 — Console-утилита для optimus-pack.js
 * ----------------------------------------------------------------------------
 * Возможности:
 *   - LIVE-режим: правки применяются мгновенно в __OPT.config / __OPT.modules
 *   - ОЧЕРЕДЬ: параллельно накапливаются для download() в файл
 *   - REVERT: откат live-правок к дефолту без перезагрузки страницы
 *   - ПРЕСЕТЫ: swing, scalp, conservative (config + override модулей)
 *
 * Быстрый старт (LIVE, без сохранения в файл):
 *   __CFG.help()
 *   __CFG.applyRecommended('swing')
 *   __OPT.run('full_all_v3')
 *
 * Сохранение в файл (опционально, требует локального сервера):
 *   await __CFG.download()          — скачать пропатченный optimus-pack.js
 *   Заменить файл в проекте вручную.
 *
 * Откат:
 *   __CFG.revert()                  — вернуть __OPT.config к дефолту из файла
 *
 * ⚠️ Ограничения:
 *   - download() требует fetch, то есть HTML должен быть открыт с http://
 *     (например, через `python -m http.server 8000`).
 *   - Live-правки не переживают F5 — после перезагрузки применяй заново
 *     (или используй download() + замену файла).
 * ========================================================================== */
(function () {
    'use strict';

    const PREFIX = '[CFG]';
    const VERSION = '1.2';
    const SOURCE_URL = 'optimus-pack.js';
    const DEFAULT_OUTPUT_NAME = 'optimus-pack.js';

    // ─────────────────────────────────────────────────────────────────────
    // СОСТОЯНИЕ
    // ─────────────────────────────────────────────────────────────────────
    const _state = {
        sourceText: null,           // кэш исходника optimus-pack.js (для download)
        pendingConfig: {},          // очередь правок CONFIG
        pendingModules: {},         // очередь правок override модулей
        lastGenerated: null,        // последний сгенерированный текст
        // Снимок оригинального CONFIG / override — для revert()
        originalConfig: null,
        originalOverrides: null
    };

    // ─────────────────────────────────────────────────────────────────────
    // ЗАГРУЗКА ИСХОДНИКА (только для download)
    // ─────────────────────────────────────────────────────────────────────
    async function loadSource() {
        if (_state.sourceText) return _state.sourceText;
        try {
            const resp = await fetch(SOURCE_URL, { cache: 'no-store' });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            _state.sourceText = await resp.text();
            console.log(PREFIX + ' ✅ Исходник загружен: ' + _state.sourceText.length + ' символов');
            return _state.sourceText;
        } catch (e) {
            console.error(PREFIX + ' ❌ Не удалось загрузить ' + SOURCE_URL + ':', e.message);
            console.error(PREFIX + '    download() требует http://. Запусти локальный сервер:');
            console.error(PREFIX + '      python -m http.server 8000');
            console.error(PREFIX + '    Затем открой: http://localhost:8000/fractal_bot_v0.9.html');
            return null;
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // LIVE-ПРИМЕНЕНИЕ
    // ─────────────────────────────────────────────────────────────────────
    function applyLiveConfig(key, value) {
        if (typeof window.__OPT === 'undefined' || !window.__OPT.config) return false;
        if (key === 'TIMER_GRID' && value && typeof value === 'object') {
            Object.assign(window.__OPT.config.TIMER_GRID, value);
        } else {
            window.__OPT.config[key] = value;
        }
        return true;
    }

    function applyLiveModule(moduleName, key, value) {
        if (typeof window.__OPT === 'undefined' || !window.__OPT.modules) return false;
        var mod = window.__OPT.modules[moduleName];
        if (!mod) return false;
        if (!mod.override) mod.override = {};
        mod.override[key] = value;
        return true;
    }

    // Снимок оригинального состояния (для revert)
    function snapshotOriginal() {
        if (typeof window.__OPT === 'undefined') return;
        if (_state.originalConfig !== null) return;   // снимок уже сделан
        try {
            _state.originalConfig = JSON.parse(JSON.stringify(window.__OPT.config));
            _state.originalOverrides = {};
            Object.keys(window.__OPT.modules || {}).forEach(function (name) {
                var mod = window.__OPT.modules[name];
                _state.originalOverrides[name] = mod.override
                    ? JSON.parse(JSON.stringify(mod.override))
                    : null;
            });
        } catch (e) {
            console.warn(PREFIX + ' ⚠️ Не удалось сделать снимок:', e.message);
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // ПУБЛИЧНЫЙ API: set / setBulk / setModule / setModuleBulk
    // ─────────────────────────────────────────────────────────────────────
    function set(key, value) {
        snapshotOriginal();
        _state.pendingConfig[key] = value;
        var live = applyLiveConfig(key, value);
        var tag = live ? ' ✅ (live)' : ' ⏳ (в очередь — __OPT не загружен)';
        console.log(PREFIX + tag + ' CONFIG.' + key + ' = ' + serializeValue(value));
    }

    function setBulk(obj) {
        snapshotOriginal();
        var keys = Object.keys(obj);
        var liveCount = 0;
        keys.forEach(function (k) {
            _state.pendingConfig[k] = obj[k];
            if (applyLiveConfig(k, obj[k])) liveCount++;
        });
        var liveTag = (liveCount === keys.length) ? ' (все live)' : ' (' + liveCount + '/' + keys.length + ' live)';
        console.log(PREFIX + ' ✅ ' + keys.length + ' правок CONFIG' + liveTag);
    }

    function setModule(moduleName, key, value) {
        snapshotOriginal();
        if (!_state.pendingModules[moduleName]) _state.pendingModules[moduleName] = {};
        _state.pendingModules[moduleName][key] = value;
        var live = applyLiveModule(moduleName, key, value);
        var tag = live ? ' ✅ (live)' : ' ⏳ (в очередь)';
        console.log(PREFIX + tag + ' ' + moduleName + '.' + key + ' = ' + serializeValue(value));
    }

    function setModuleBulk(moduleName, obj) {
        snapshotOriginal();
        if (!_state.pendingModules[moduleName]) _state.pendingModules[moduleName] = {};
        var keys = Object.keys(obj);
        var liveCount = 0;
        keys.forEach(function (k) {
            _state.pendingModules[moduleName][k] = obj[k];
            if (applyLiveModule(moduleName, k, obj[k])) liveCount++;
        });
        var liveTag = (liveCount === keys.length) ? ' (live)' : ' (' + liveCount + '/' + keys.length + ' live)';
        console.log(PREFIX + ' ✅ ' + moduleName + ': ' + keys.length + ' правок' + liveTag);
    }

    // ─────────────────────────────────────────────────────────────────────
    // ПРЕСЕТЫ
    // ─────────────────────────────────────────────────────────────────────

    // ─── CONFIG: swing (3 часа) ───────────────────────────────────────
    const PRESET_CONFIG_SWING = {
        MIN_TRADES: 10,
        RISK_DEFAULT: 0.5,
        DEPOSIT: 10000,
        BEST_CRITERION: 'pnlDD',
        AUTO_APPLY_FALLBACK: 'pnlDD',
        INVERT_MODE: 'top50',
        AUTO_APPLY: false,
        AUTO_APPLY_SKIP_UNPROFITABLE: true,
        COMMISSION_ENABLED: true,
        COMMISSION_RATE: 0.0004,
        WALK_FORWARD: true,
        SCALING: false,
        LOG_LEVEL: 'short',
        LOG_TOP_N: 5,
        LOG_SHOW_DEPOSIT_RISK: true,
        MAX_COMBOS_WARN: 200,
        TIMER_GRID: {
            default:      [30, 40],
            with_fix:     [60, 90, 120],
            without_fix:  [15, 20, 30],
            no_candle:    [60, 90, 120],
            add:          [60, 90, 120],
            counter:      [30, 45, 60],
            martingale:   [45, 60, 90]
        }
    };

    // ─── CONFIG: scalp (30–60 мин) ────────────────────────────────────
    const PRESET_CONFIG_SCALP = {
        MIN_TRADES: 8,
        RISK_DEFAULT: 0.5,
        DEPOSIT: 10000,
        BEST_CRITERION: 'pnlDD',
        AUTO_APPLY_FALLBACK: 'pnlDD',
        INVERT_MODE: 'top10',
        AUTO_APPLY: false,
        AUTO_APPLY_SKIP_UNPROFITABLE: true,
        COMMISSION_ENABLED: true,
        COMMISSION_RATE: 0.0004,
        WALK_FORWARD: true,
        SCALING: false,
        LOG_LEVEL: 'short',
        LOG_TOP_N: 5,
        LOG_SHOW_DEPOSIT_RISK: true,
        MAX_COMBOS_WARN: 200,
        TIMER_GRID: {
            default:      [15, 20],
            with_fix:     [30, 45, 60],
            without_fix:  [10, 15, 20],
            no_candle:    [30, 45, 60],
            add:          [30, 45, 60],
            counter:      [15, 25, 35],
            martingale:   [25, 35, 45]
        }
    };

    // ─── CONFIG: conservative ─────────────────────────────────────────
    const PRESET_CONFIG_CONSERVATIVE = {
        MIN_TRADES: 15,
        RISK_DEFAULT: 0.25,
        DEPOSIT: 10000,
        BEST_CRITERION: 'pnlDD',
        AUTO_APPLY_FALLBACK: 'pnlDD',
        INVERT_MODE: 'top10',
        AUTO_APPLY: false,
        AUTO_APPLY_SKIP_UNPROFITABLE: true,
        COMMISSION_ENABLED: true,
        COMMISSION_RATE: 0.0004,
        WALK_FORWARD: true,
        SCALING: false,
        LOG_LEVEL: 'short',
        LOG_TOP_N: 5,
        LOG_SHOW_DEPOSIT_RISK: true,
        MAX_COMBOS_WARN: 100,
        TIMER_GRID: {
            default:      [20, 30],
            with_fix:     [60, 90],
            without_fix:  [15, 25],
            no_candle:    [60, 90],
            add:          [60, 90],
            counter:      [30, 45],
            martingale:   [45, 60]
        }
    };

    // ─── Модули: swing ────────────────────────────────────────────────
    const PRESET_MODULES_SWING = {
        fast_v1: {
            MIN_TRADES: 8,
            INVERT_MODE: 'top10',
            WALK_FORWARD: false
        },
        full_all_v3: {
            MIN_TRADES: 12,
            INVERT_MODE: 'top50',
            WALK_FORWARD: false
        },
        full_onlywin_v3: {
            MIN_TRADES: 15,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        },
        optymize_auto_v2: {
            MIN_TRADES: 12,
            INVERT_MODE: 'top50',
            WALK_FORWARD: true,
            SCALING: false
        },
        optymize_auto_v3: {
            MIN_TRADES: 15,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        }
    };

    // ─── Модули: scalp ────────────────────────────────────────────────
    const PRESET_MODULES_SCALP = {
        fast_v1: {
            MIN_TRADES: 6,
            INVERT_MODE: 'top10',
            WALK_FORWARD: false
        },
        full_all_v3: {
            MIN_TRADES: 8,
            INVERT_MODE: 'top10',
            WALK_FORWARD: false
        },
        full_onlywin_v3: {
            MIN_TRADES: 10,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        },
        optymize_auto_v2: {
            MIN_TRADES: 10,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true,
            SCALING: false
        },
        optymize_auto_v3: {
            MIN_TRADES: 10,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        }
    };

    // ─── Модули: conservative (те же, что swing, но строже) ──────────
    const PRESET_MODULES_CONSERVATIVE = {
        fast_v1: {
            MIN_TRADES: 10,
            INVERT_MODE: 'top10',
            WALK_FORWARD: false
        },
        full_all_v3: {
            MIN_TRADES: 15,
            INVERT_MODE: 'top10',
            WALK_FORWARD: false
        },
        full_onlywin_v3: {
            MIN_TRADES: 20,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        },
        optymize_auto_v2: {
            MIN_TRADES: 15,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true,
            SCALING: false
        },
        optymize_auto_v3: {
            MIN_TRADES: 20,
            INVERT_MODE: 'top10',
            WALK_FORWARD: true
        }
    };

    // ─── Применить рекомендованный пресет ─────────────────────────────
    function applyRecommended(mode) {
        var m = mode || 'swing';
        var configPreset = {
            swing:        PRESET_CONFIG_SWING,
            scalp:        PRESET_CONFIG_SCALP,
            conservative: PRESET_CONFIG_CONSERVATIVE
        }[m];
        var modulesPreset = {
            swing:        PRESET_MODULES_SWING,
            scalp:        PRESET_MODULES_SCALP,
            conservative: PRESET_MODULES_CONSERVATIVE
        }[m];

        if (!configPreset || !modulesPreset) {
            console.warn(PREFIX + ' ⚠️ Режим "' + m + '" неизвестен. Доступно: swing, scalp, conservative');
            return;
        }

        console.log(PREFIX + ' ▶️ Применение пресета "' + m + '"...');
        setBulk(configPreset);
        Object.keys(modulesPreset).forEach(function (mod) {
            setModuleBulk(mod, modulesPreset[mod]);
        });
        console.log(PREFIX + ' ✅ Пресет "' + m + '" применён');
        console.log(PREFIX + '    CONFIG: ' + Object.keys(configPreset).length + ' параметров');
        console.log(PREFIX + '    Модулей: ' + Object.keys(modulesPreset).length);
        console.log(PREFIX + '    Запускай: __OPT.run("full_all_v3") или __OPT.run("all")');
    }

    // ─────────────────────────────────────────────────────────────────────
    // ОЧЕРЕДЬ / СНИМОК / ОТКАТ
    // ─────────────────────────────────────────────────────────────────────
    function showPending() {
        console.log(PREFIX + ' ═══ Очередь правок ═══');
        var configKeys = Object.keys(_state.pendingConfig);
        if (configKeys.length) {
            console.log(PREFIX + ' CONFIG (' + configKeys.length + '):');
            configKeys.forEach(function (k) {
                console.log('    ' + k + ' = ' + serializeValue(_state.pendingConfig[k]));
            });
        }
        var modNames = Object.keys(_state.pendingModules);
        if (modNames.length) {
            modNames.forEach(function (mod) {
                console.log(PREFIX + ' Модуль ' + mod + ':');
                Object.keys(_state.pendingModules[mod]).forEach(function (k) {
                    console.log('    override.' + k + ' = ' + serializeValue(_state.pendingModules[mod][k]));
                });
            });
        }
        if (!configKeys.length && !modNames.length) {
            console.log('    (пусто)');
        }
    }

    function reset() {
        _state.pendingConfig = {};
        _state.pendingModules = {};
        console.log(PREFIX + ' 🔄 Очередь правок очищена (live-значения не тронуты)');
    }

    // Откат live-правок к снимку
    function revert() {
        if (!_state.originalConfig) {
            console.warn(PREFIX + ' ⚠️ Снимок не сделан — нечего откатывать');
            return;
        }
        if (typeof window.__OPT === 'undefined') {
            console.warn(PREFIX + ' ⚠️ __OPT не загружен');
            return;
        }
        try {
            // Восстановить CONFIG
            Object.keys(_state.originalConfig).forEach(function (k) {
                if (k === 'TIMER_GRID') {
                    window.__OPT.config.TIMER_GRID = JSON.parse(JSON.stringify(_state.originalConfig.TIMER_GRID));
                } else {
                    window.__OPT.config[k] = _state.originalConfig[k];
                }
            });
            // Восстановить override модулей
            Object.keys(_state.originalOverrides || {}).forEach(function (name) {
                var mod = window.__OPT.modules[name];
                if (!mod) return;
                var snap = _state.originalOverrides[name];
                mod.override = snap ? JSON.parse(JSON.stringify(snap)) : {};
            });
            _state.pendingConfig = {};
            _state.pendingModules = {};
            console.log(PREFIX + ' ↩️ Откат к снимку выполнен');
        } catch (e) {
            console.error(PREFIX + ' ❌ Ошибка отката:', e.message);
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // DOWNLOAD (для сохранения в файл)
    // ─────────────────────────────────────────────────────────────────────
    function escapeRegex(s) {
        return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function serializeValue(v) {
        if (typeof v === 'string') return "'" + v.replace(/'/g, "\\'") + "'";
        if (Array.isArray(v)) return '[' + v.map(serializeValue).join(', ') + ']';
        if (v && typeof v === 'object') {
            return '{\n            ' +
                Object.keys(v).map(function (k) {
                    return '        ' + k + ': ' + serializeValue(v[k]);
                }).join(',\n            ') +
                '\n        }';
        }
        return String(v);
    }

    function patchConfigLine(source, key, newValue) {
        var regex = new RegExp('(\\b' + escapeRegex(key) + '\\s*:\\s*)([^,\\n\\}]+)', 'm');
        var before = source;
        var result = source.replace(regex, '$1' + serializeValue(newValue));
        if (result === before) {
            console.warn(PREFIX + ' ⚠️ CONFIG.' + key + ' — не найдено, пропущено');
            return source;
        }
        return result;
    }

    function patchNestedBlock(source, parentKey, patchObj) {
        var startRegex = new RegExp('\\b' + escapeRegex(parentKey) + '\\s*:\\s*\\{', 'm');
        var startMatch = source.match(startRegex);
        if (!startMatch) {
            console.warn(PREFIX + ' ⚠️ CONFIG.' + parentKey + ' — не найдено, пропущено');
            return source;
        }
        var startIdx = startMatch.index + startMatch[0].length;
        var depth = 1;
        var endIdx = startIdx;
        while (endIdx < source.length && depth > 0) {
            var ch = source[endIdx];
            if (ch === '{') depth++;
            else if (ch === '}') depth--;
            endIdx++;
        }
        var blockEnd = endIdx - 1;

        var innerLines = Object.keys(patchObj).map(function (k) {
            return '            ' + k + ': ' + serializeValue(patchObj[k]);
        }).join(',\n');
        var newBlock = '{\n' + innerLines + '\n        }';

        return source.substring(0, startMatch.index + startMatch[0].length) +
               newBlock.substring(1) +
               source.substring(blockEnd);
    }

    function patchModuleOverride(source, moduleName, patchObj) {
        var callRegex = new RegExp(
            "registerModule\\s*\\(\\s*['\"]" + escapeRegex(moduleName) + "['\"]\\s*,\\s*\\{",
            'm'
        );
        var callMatch = source.match(callRegex);
        if (!callMatch) {
            console.warn(PREFIX + ' ⚠️ registerModule("' + moduleName + '") не найден');
            return source;
        }
        var searchStart = callMatch.index + callMatch[0].length;
        var searchEnd = source.indexOf('registerModule', searchStart);
        if (searchEnd === -1) searchEnd = source.length;
        var scope = source.substring(searchStart, searchEnd);

        var overrideMatch = scope.match(/override\s*:\s*\{/);
        if (!overrideMatch) {
            console.warn(PREFIX + ' ⚠️ override{} не найден в модуле "' + moduleName + '"');
            return source;
        }

        var overrideStartAbs = searchStart + overrideMatch.index + overrideMatch[0].length;
        var depth = 1;
        var endAbs = overrideStartAbs;
        while (endAbs < source.length && depth > 0) {
            var ch = source[endAbs];
            if (ch === '{') depth++;
            else if (ch === '}') depth--;
            endAbs++;
        }
        var overrideEndAbs = endAbs - 1;

        var currentOverrideText = source.substring(overrideStartAbs, overrideEndAbs);
        var currentFields = parseOverrideFields(currentOverrideText);
        Object.keys(patchObj).forEach(function (k) {
            currentFields[k] = patchObj[k];
        });

        var lines = Object.keys(currentFields).map(function (k) {
            return '            ' + k + ': ' + serializeValue(currentFields[k]);
        }).join(',\n');
        var newOverrideBlock = ' {\n' + lines + '\n        }';

        return source.substring(0, searchStart + overrideMatch.index) +
               'override:' + newOverrideBlock +
               source.substring(overrideEndAbs + 1);
    }

    function parseOverrideFields(text) {
        var result = {};
        var regex = /(\w+)\s*:\s*([^,\n]+)/g;
        var m;
        while ((m = regex.exec(text)) !== null) {
            var key = m[1];
            var rawValue = m[2].trim().replace(/,$/, '');
            result[key] = parseLiteral(rawValue);
        }
        return result;
    }

    function parseLiteral(s) {
        s = s.trim();
        if (s === 'true') return true;
        if (s === 'false') return false;
        if (s === 'null') return null;
        if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
        if (/^'.*'$/.test(s) || /^".*"$/.test(s)) return s.slice(1, -1);
        return s;
    }

    async function download(outputName) {
        var src = await loadSource();
        if (!src) return false;

        var patched = src;
        var configApplied = 0;
        var modulesApplied = 0;

        Object.keys(_state.pendingConfig).forEach(function (key) {
            var value = _state.pendingConfig[key];
            var before = patched;
            if (key === 'TIMER_GRID' && typeof value === 'object') {
                patched = patchNestedBlock(patched, 'TIMER_GRID', value);
            } else {
                patched = patchConfigLine(patched, key, value);
            }
            if (patched !== before) configApplied++;
        });

        Object.keys(_state.pendingModules).forEach(function (mod) {
            var before = patched;
            patched = patchModuleOverride(patched, mod, _state.pendingModules[mod]);
            if (patched !== before) modulesApplied++;
        });

        _state.lastGenerated = patched;

        var blob = new Blob([patched], { type: 'application/javascript' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = outputName || DEFAULT_OUTPUT_NAME;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        console.log(PREFIX + ' 💾 Скачано: ' + (outputName || DEFAULT_OUTPUT_NAME));
        console.log(PREFIX + '    CONFIG правок: ' + configApplied);
        console.log(PREFIX + '    Модулей пропатчено: ' + modulesApplied);
        console.log(PREFIX + ' ⚠️ Замени файл в проекте вручную!');
        return true;
    }

    function preview() {
        var src = _state.lastGenerated || _state.sourceText;
        if (!src) { console.warn(PREFIX + ' Сначала вызови download()'); return; }
        var match = src.match(/const CONFIG\s*=\s*\{[\s\S]*?\n    \};/);
        if (match) console.log(match[0]);
        else console.warn(PREFIX + ' CONFIG не найден');
    }

    // ─────────────────────────────────────────────────────────────────────
    // HELP
    // ─────────────────────────────────────────────────────────────────────
    function help() {
        console.log('\n[CFG] ═══════════════════════════════════════════════════════');
        console.log('[CFG]  ⚙️ CONFIG-EDITOR v' + VERSION);
        console.log('[CFG] ═══════════════════════════════════════════════════════');
        console.log('[CFG]  Быстрый старт (LIVE — без сохранения в файл):');
        console.log('[CFG]    __CFG.applyRecommended("swing")     — 3 часа');
        console.log('[CFG]    __CFG.applyRecommended("scalp")     — 30–60 мин');
        console.log('[CFG]    __CFG.applyRecommended("conservative")');
        console.log('[CFG]    __OPT.run("full_all_v3")           — запуск модуля');
        console.log('[CFG]');
        console.log('[CFG]  Сохранение в файл (требует http://):');
        console.log('[CFG]    await __CFG.download()             — скачать optimus-pack.js');
        console.log('[CFG]    Заменить файл вручную, F5.');
        console.log('[CFG]');
        console.log('[CFG]  Ручное управление:');
        console.log('[CFG]    __CFG.set("MIN_TRADES", 10)         — 1 параметр CONFIG');
        console.log('[CFG]    __CFG.setBulk({...})                — много CONFIG');
        console.log('[CFG]    __CFG.setModule("fast_v1", "MIN_TRADES", 8)');
        console.log('[CFG]    __CFG.setModuleBulk("fast_v1", {...})');
        console.log('[CFG]    __CFG.showPending()                 — что в очереди');
        console.log('[CFG]    __CFG.reset()                       — очистить очередь');
        console.log('[CFG]    __CFG.revert()                      — откат к снимку');
        console.log('[CFG]    __CFG.preview()                     — показать CONFIG');
        console.log('[CFG]');
        console.log('[CFG]  Модули: fast_v1, full_all_v3, full_onlywin_v3,');
        console.log('[CFG]          optymize_auto_v2, optymize_auto_v3');
        console.log('[CFG] ═══════════════════════════════════════════════════════\n');
    }

    // ─────────────────────────────────────────────────────────────────────
    // ЭКСПОРТ
    // ─────────────────────────────────────────────────────────────────────
    window.__CFG = {
        version: VERSION,
        // Управление
        set: set,
        setBulk: setBulk,
        setModule: setModule,
        setModuleBulk: setModuleBulk,
        applyRecommended: applyRecommended,
        // Очередь / откат
        showPending: showPending,
        reset: reset,
        revert: revert,
        // Сохранение в файл
        download: download,
        preview: preview,
        // Справка
        help: help,
        // Пресеты (для ручного доступа)
        presets: {
            config: {
                swing:        PRESET_CONFIG_SWING,
                scalp:        PRESET_CONFIG_SCALP,
                conservative: PRESET_CONFIG_CONSERVATIVE
            },
            modules: {
                swing:        PRESET_MODULES_SWING,
                scalp:        PRESET_MODULES_SCALP,
                conservative: PRESET_MODULES_CONSERVATIVE
            }
        },
        _state: _state
    };

    console.log('[CFG] ⚙️ CONFIG-EDITOR v' + VERSION + ' готов. Введи __CFG.help()');
})();