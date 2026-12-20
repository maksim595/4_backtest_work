// fix_v13_p6.cjs — пункт 6.1/6.2 (версия + version-лог) + 6.3 (Manual Level в JSON профиль)
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
let step = 0;
function ok(m){ step++; console.log('✓ ['+step+'] '+m); }
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
function replaceOnce(oldStr, newStr, label){
    const i = c.indexOf(oldStr);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(oldStr, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+newStr+c.slice(i+oldStr.length);
    ok(label);
}

// 6.1 версионные метки UI
replaceOnce('<title>Фрактальный бот v1.2 | LIVE-график + Мартингейл + Предиктор + Бэктест + PRO-LITE</title>',
            '<title>Фрактальный бот v1.3 | LIVE-график + Мартингейл + Предиктор + Бэктест + PRO-LITE</title>',
            '6.1: title → v1.3');
replaceOnce('<h1>📡 Фрактальный бот v1.2</h1>',
            '<h1>📡 Фрактальный бот v1.3</h1>',
            '6.1: h1 → v1.3');
replaceOnce('<footer>v1.2 | LIVE-график + Мартингейл + Предиктор + Бэктест + PRO-LITE</footer>',
            '<footer>v1.3 | LIVE-график + Мартингейл + Предиктор + Бэктест + PRO-LITE</footer>',
            '6.1: footer → v1.3');
replaceOnce('🎯 PRO-АНАЛИЗ v1.2',
            '🎯 PRO-АНАЛИЗ v1.3',
            '6.1: бейдж PRO-АНАЛИЗ → v1.3');

// 6.1 + 6.2 стартовый лог + version-лог
replaceOnce("    addLog('🚀 Фрактальный бот v1.2 запущен (PRO-LITE)', 'info');",
            "    addLog('🚀 Фрактальный бот v1.3 запущен (PRO-LITE)', 'info');\n    addLog('v1.3 готов | UI 1.3 | lightweight-charts v4.1.0 | REST API', 'info');",
            '6.1/6.2: стартовый лог v1.3 + version-лог');

// 6.3 Manual Level в профиль (save)
replaceOnce(
`                        threshold: parseInt($('predThreshold')?.value) || 60
                    }
                    // === v1.0 (Пункт 35.1): predictorStats УДАЛЕНО из settings ===`,
`                        threshold: parseInt($('predThreshold')?.value) || 60
                    },
                    // === v1.3 (п.5/6.3): ручные уровни Manual Level ===
                    manualLevels: {
                        l1: parseFloat($('manualLevel1')?.value) || 0,
                        l2: parseFloat($('manualLevel2')?.value) || 0
                    }
                    // === v1.0 (Пункт 35.1): predictorStats УДАЛЕНО из settings ===`,
    '6.3: manualLevels в saveProfile');

// 6.3 Manual Level в профиль (load)
replaceOnce(
`                            if($('predThresholdValue')) $('predThresholdValue').textContent = ps.threshold || 60;
                        }

                        // ИСПРАВЛЕНО: восстановление агрегированной статистики предиктора`,
`                            if($('predThresholdValue')) $('predThresholdValue').textContent = ps.threshold || 60;
                        }

                        // === v1.3 (п.5/6.3): восстановление ручных уровней ===
                        if(p.settings.manualLevels) {
                            if($('manualLevel1')) $('manualLevel1').value = p.settings.manualLevels.l1 || 0;
                            if($('manualLevel2')) $('manualLevel2').value = p.settings.manualLevels.l2 || 0;
                            if(typeof drawManualLevels === 'function') drawManualLevels();
                        }

                        // ИСПРАВЛЕНО: восстановление агрегированной статистики предиктора`,
    '6.3: manualLevels в loadProfile');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
if(c.indexOf('Фрактальный бот v1.2')!==-1) fail('Остались UI-метки v1.2 (Фрактальный бот)');
console.log('  ✓ UI-метки «Фрактальный бот v1.2» отсутствуют');
console.log('=== ГОТОВО: п.6.1/6.2/6.3 применены ===');