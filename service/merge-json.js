/* ============================================================================
 * 📎 MERGE-JSON — склейка нескольких JSON-файлов статистики в один
 * ----------------------------------------------------------------------------
 * Использование:
 *   mergeJSON.help()                    — справка
 *   mergeJSON.pickAndMerge()            — открыть диалог выбора файлов
 *   mergeJSON.mergeFromArray([...])     — склеить из массива объектов
 *   mergeJSON.mergeFromJSON([...])      — склеить из массива JSON-строк
 *
 * Формат файлов: { meta: {...}, data: [{timestamp, open, high, low, close, volume}, ...] }
 * Результат: { meta: {...}, data: [...объединённые бары...] }
 * ========================================================================== */
(function () {
    'use strict';

    const PREFIX = '📎 [MERGE]';

    function log(msg, type) {
        const t = type || 'info';
        const p = PREFIX + ' ';
        if (t === 'ok')         console.log(p + '✅ ' + msg);
        else if (t === 'warn')  console.warn(p + '⚠️  ' + msg);
        else if (t === 'error') console.error(p + '❌ ' + msg);
        else                    console.log(p + '   ' + msg);
    }

    function section(title) {
        console.log('\n' + PREFIX + ' ' + '─'.repeat(70));
        console.log(PREFIX + '   ' + title);
        console.log(PREFIX + ' ' + '─'.repeat(70));
    }

    // ────────────────────────────────────────────────────────────────────────
    // ЯДРО: склейка массива профилей в один
    // ────────────────────────────────────────────────────────────────────────
    // Принимает массив объектов { meta, data }.
    // Возвращает объединённый объект { meta, data }.
    // ────────────────────────────────────────────────────────────────────────
    function mergeProfiles(profiles) {
        if (!Array.isArray(profiles) || profiles.length === 0) {
            return { error: 'Пустой список профилей' };
        }

        section('Склейка ' + profiles.length + ' файлов');

        // ─── Проверка структуры каждого профиля ─────────────────────────────
        const validProfiles = [];
        profiles.forEach(function (p, i) {
            if (!p || typeof p !== 'object') {
                log('Профиль #' + (i + 1) + ': не объект — пропущен', 'warn');
                return;
            }
            if (!p.meta) {
                log('Профиль #' + (i + 1) + ': нет meta — пропущен', 'warn');
                return;
            }
            if (!Array.isArray(p.data)) {
                log('Профиль #' + (i + 1) + ': нет data[] — пропущен', 'warn');
                return;
            }
            if (p.data.length === 0) {
                log('Профиль #' + (i + 1) + ': пустой data — пропущен', 'warn');
                return;
            }
            validProfiles.push(p);
        });

        if (validProfiles.length === 0) {
            return { error: 'Нет валидных профилей для склейки' };
        }

        log('Валидных профилей: ' + validProfiles.length, 'ok');

        // ─── Сбор всех баров ────────────────────────────────────────────────
        let allBars = [];
        validProfiles.forEach(function (p) {
            log('  Профиль: ' + (p.meta.instrument || '?') + ' | ' +
                (p.meta.timeframe || '?') + ' | ' + p.data.length + ' баров | ' +
                new Date(p.data[0].timestamp).toISOString().slice(0, 16) + ' → ' +
                new Date(p.data[p.data.length - 1].timestamp).toISOString().slice(0, 16));

            p.data.forEach(function (b) {
                allBars.push({
                    timestamp: b.timestamp,
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                    volume: b.volume || 0
                });
            });
        });

        log('Всего баров до очистки: ' + allBars.length, 'info');

        // ─── Сортировка по timestamp ────────────────────────────────────────
        allBars.sort(function (a, b) { return a.timestamp - b.timestamp; });

        // ─── Удаление дубликатов (один timestamp — один бар) ────────────────
        const uniqueBars = [];
        const seen = new Set();
        let dupCount = 0;

        allBars.forEach(function (b) {
            if (seen.has(b.timestamp)) {
                dupCount++;
                return;
            }
            seen.add(b.timestamp);
            uniqueBars.push(b);
        });

        if (dupCount > 0) {
            log('Удалено дубликатов: ' + dupCount, 'warn');
        } else {
            log('Дубликатов нет', 'ok');
        }

        log('Баров после очистки: ' + uniqueBars.length, 'ok');

        // ─── Анализ разрывов ────────────────────────────────────────────────
        const tfMap = { '1m': 60000, '5m': 300000, '15m': 900000, '1h': 3600000 };
        const tfStr = validProfiles[0].meta.timeframe || '1m';
        const tfMs = tfMap[tfStr] || 60000;

        let gaps = 0;
        let maxGap = 0;
        let totalGapMs = 0;

        for (let i = 1; i < uniqueBars.length; i++) {
            const diff = uniqueBars[i].timestamp - uniqueBars[i - 1].timestamp;
            if (diff > tfMs * 1.5) {
                gaps++;
                if (diff > maxGap) maxGap = diff;
                totalGapMs += diff;
            }
        }

        if (gaps > 0) {
            log('Разрывов: ' + gaps + ' (макс ' + (maxGap / tfMs).toFixed(0) + ' бар, всего ' +
                (totalGapMs / 3600000).toFixed(1) + ' ч)', 'warn');
        } else {
            log('Разрывов нет', 'ok');
        }

        // ─── Формирование meta ──────────────────────────────────────────────
        const mergedMeta = {
            instrument: validProfiles[0].meta.instrument || 'UNKNOWN',
            timeframe: tfStr,
            source: 'merged',
            barsCount: uniqueBars.length,
            startTime: uniqueBars[0].timestamp,
            endTime: uniqueBars[uniqueBars.length - 1].timestamp,
            generated: new Date().toISOString(),
            version: '0.7',
            mergedFrom: validProfiles.map(function (p) {
                return {
                    instrument: p.meta.instrument,
                    timeframe: p.meta.timeframe,
                    barsCount: p.meta.barsCount,
                    startTime: p.meta.startTime,
                    endTime: p.meta.endTime
                };
            })
        };

        // ─── Итог ───────────────────────────────────────────────────────────
        section('РЕЗУЛЬТАТ');
        log('Инструмент: ' + mergedMeta.instrument, 'ok');
        log('Таймфрейм: ' + mergedMeta.timeframe, 'ok');
        log('Баров: ' + mergedMeta.barsCount, 'ok');
        log('Период: ' + new Date(mergedMeta.startTime).toISOString().slice(0, 16) + ' → ' +
            new Date(mergedMeta.endTime).toISOString().slice(0, 16), 'ok');
        log('Длительность: ' + ((mergedMeta.endTime - mergedMeta.startTime) / 3600000).toFixed(1) + ' ч', 'ok');

        return {
            meta: mergedMeta,
            data: uniqueBars
        };
    }

    // ────────────────────────────────────────────────────────────────────────
    // Сохранение результата в файл
    // ────────────────────────────────────────────────────────────────────────
    function saveToFile(merged) {
        if (!merged || !merged.data || merged.data.length === 0) {
            log('Нечего сохранять', 'error');
            return false;
        }

        const json = JSON.stringify(merged, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const start = new Date(merged.meta.startTime).toISOString().slice(0, 10);
        const end = new Date(merged.meta.endTime).toISOString().slice(0, 10);
        const filename = merged.meta.instrument + '_' + merged.meta.timeframe +
                         '_MERGED_' + start + '_to_' + end + '.json';

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        log('Файл сохранён: ' + filename, 'ok');
        return true;
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: pickAndMerge — открыть диалог выбора файлов и склеить
    // ────────────────────────────────────────────────────────────────────────
    function pickAndMerge() {
        return new Promise(function (resolve, reject) {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            input.multiple = true;   // ← МНОЖЕСТВЕННЫЙ выбор
            input.style.display = 'none';

            input.onchange = function (e) {
                const files = Array.from(e.target.files || []);
                if (files.length === 0) {
                    log('Файлы не выбраны', 'warn');
                    reject(new Error('Файлы не выбраны'));
                    return;
                }

                log('Выбрано файлов: ' + files.length, 'info');

                let remaining = files.length;
                const profiles = [];
                let readError = null;

                files.forEach(function (file, idx) {
                    const reader = new FileReader();
                    reader.onload = function (ev) {
                        try {
                            const profile = JSON.parse(ev.target.result);
                            profiles.push(profile);
                            log('  [' + (idx + 1) + '/' + files.length + '] ' + file.name +
                                ' — OK (' + (profile.data ? profile.data.length : 0) + ' баров)', 'ok');
                        } catch (err) {
                            log('  [' + (idx + 1) + '/' + files.length + '] ' + file.name +
                                ' — ошибка: ' + err.message, 'error');
                            readError = err;
                        }
                        remaining--;
                        if (remaining === 0) {
                            if (profiles.length === 0) {
                                log('Ни один файл не прочитан', 'error');
                                reject(new Error('Ни один файл не прочитан'));
                                return;
                            }
                            // Порядок: сортируем профили по времени начала
                            profiles.sort(function (a, b) {
                                return (a.meta.startTime || 0) - (b.meta.startTime || 0);
                            });
                            const merged = mergeProfiles(profiles);
                            if (merged.error) {
                                reject(new Error(merged.error));
                                return;
                            }
                            saveToFile(merged);
                            resolve(merged);
                        }
                    };
                    reader.onerror = function () {
                        log('  [' + (idx + 1) + '] ' + file.name + ' — ошибка чтения', 'error');
                        remaining--;
                        if (remaining === 0 && profiles.length > 0) {
                            const merged = mergeProfiles(profiles);
                            if (!merged.error) saveToFile(merged);
                            resolve(merged);
                        }
                    };
                    reader.readAsText(file);
                });
            };

            document.body.appendChild(input);
            input.click();

            // Уборка через 60 секунд
            setTimeout(function () {
                if (input.parentNode) input.parentNode.removeChild(input);
            }, 60000);
        });
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: mergeFromArray — склеить из массива готовых объектов
    // ────────────────────────────────────────────────────────────────────────
    function mergeFromArray(profiles, save) {
        if (!Array.isArray(profiles)) {
            log('mergeFromArray: ожидается массив', 'error');
            return { error: 'Ожидается массив профилей' };
        }
        const merged = mergeProfiles(profiles);
        if (!merged.error && save !== false) {
            saveToFile(merged);
        }
        return merged;
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: mergeFromJSON — склеить из массива JSON-строк
    // ────────────────────────────────────────────────────────────────────────
    function mergeFromJSON(jsonStrings, save) {
        if (!Array.isArray(jsonStrings)) {
            log('mergeFromJSON: ожидается массив строк', 'error');
            return { error: 'Ожидается массив JSON-строк' };
        }
        const profiles = [];
        jsonStrings.forEach(function (s, i) {
            try {
                profiles.push(typeof s === 'string' ? JSON.parse(s) : s);
            } catch (e) {
                log('Строка #' + (i + 1) + ' — ошибка парсинга: ' + e.message, 'warn');
            }
        });
        return mergeFromArray(profiles, save);
    }

    // ────────────────────────────────────────────────────────────────────────
    // API: help
    // ────────────────────────────────────────────────────────────────────────
    function help() {
        section('📖 СПРАВКА MERGE-JSON');
        console.log(PREFIX + '  Инструмент склейки JSON-файлов статистики');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Основные команды:');
        console.log(PREFIX + '    mergeJSON.pickAndMerge()        — выбрать файлы и склеить');
        console.log(PREFIX + '    mergeJSON.mergeFromArray(arr)   — склеить из массива объектов');
        console.log(PREFIX + '    mergeJSON.mergeFromJSON(strs)   — склеить из массива JSON-строк');
        console.log(PREFIX + '    mergeJSON.help()                — эта справка');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Пример использования:');
        console.log(PREFIX + '    mergeJSON.pickAndMerge();');
        console.log(PREFIX + '    // → откроется диалог выбора файлов');
        console.log(PREFIX + '    // → выбери несколько JSON-файлов (Ctrl+A или Ctrl+Click)');
        console.log(PREFIX + '    // → результат сохранится автоматически');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Что делает:');
        console.log(PREFIX + '    - Сортирует бары по timestamp');
        console.log(PREFIX + '    - Удаляет дубликаты timestamp');
        console.log(PREFIX + '    - Анализирует разрывы');
        console.log(PREFIX + '    - Обновляет meta с новыми параметрами');
        console.log(PREFIX + '    - Сохраняет результат как {SYMBOL}_{TF}_MERGED_{start}_to_{end}.json');
        console.log(PREFIX + '');
        console.log(PREFIX + '  Формат файла:');
        console.log(PREFIX + '    {');
        console.log(PREFIX + '      "meta": { instrument, timeframe, ... },');
        console.log(PREFIX + '      "data": [ { timestamp, open, high, low, close, volume }, ... ]');
        console.log(PREFIX + '    }');
    }

    // ────────────────────────────────────────────────────────────────────────
    // Экспорт
    // ────────────────────────────────────────────────────────────────────────
    window.mergeJSON = {
        pickAndMerge,
        mergeFromArray,
        mergeFromJSON,
        mergeProfiles,
        saveToFile,
        help
    };

    console.log('\n' + PREFIX + ' ' + '═'.repeat(60));
    console.log(PREFIX + '  ✅ MERGE-JSON готов');
    console.log(PREFIX + ' ' + '═'.repeat(60));
    console.log(PREFIX + '  mergeJSON.help()              — справка');
    console.log(PREFIX + '  mergeJSON.pickAndMerge()      — выбрать файлы и склеить');
    console.log(PREFIX + ' ' + '═'.repeat(60) + '\n');
})();