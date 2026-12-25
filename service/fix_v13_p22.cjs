// fix_v13_p22.cjs — пункт 22: robust-восстановление (дефолты полей + защита renderUI от undefined multiMode)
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

// 22.1 дефолты отсутствующим полям в applyStateSnapshot
replaceOnce(
`        S.fractalL=s.fractalL; S.userBackstep=s.userBackstep; S.noCandleCheck=s.noCandleCheck; S.invertSignal=s.invertSignal;
        S.holdBars=s.holdBars; S.multiMode=s.multiMode; S.multiplier=s.multiplier; S.steps=s.steps; S.currentStepLevel=s.currentStepLevel||1;`,
`        // === v1.3 (п.22): дефолты отсутствующим полям — restore не обрывается на неполном state ===
        S.fractalL=s.fractalL||5; S.userBackstep=(s.userBackstep!=null?s.userBackstep:2); S.noCandleCheck=!!s.noCandleCheck; S.invertSignal=!!s.invertSignal;
        S.holdBars=s.holdBars; S.multiMode=s.multiMode||'off'; S.multiplier=s.multiplier||1.5; S.steps=s.steps||2; S.currentStepLevel=s.currentStepLevel||1;`,
    '22.1: дефолты полей в applyStateSnapshot');

// 22.2 защита renderUI multiModeStatus
replaceOnce(
"        if(mmEl) mmEl.textContent = S.multiMode !== 'off' ? S.multiMode.toUpperCase() : 'OFF';",
"        if(mmEl) mmEl.textContent = (S.multiMode && S.multiMode !== 'off') ? S.multiMode.toUpperCase() : 'OFF';",
    '22.2: защита multiModeStatus');

// 22.3 защита renderUI statusMultiMode
replaceOnce(
"        $('statusMultiMode').textContent = '⚡ мульти: ' + (S.multiMode !== 'off' ? '🟢 ' + S.multiMode.toUpperCase() : '⚪ OFF');",
"        $('statusMultiMode').textContent = '⚡ мульти: ' + ((S.multiMode && S.multiMode !== 'off') ? '🟢 ' + S.multiMode.toUpperCase() : '⚪ OFF');",
    '22.3: защита statusMultiMode');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
console.log('=== ГОТОВО: п.22 применён ===');