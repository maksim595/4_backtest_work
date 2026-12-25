// fix_v13_overlay_init.cjs — ранняя инициализация оверлеев (фикс краша drawProLevels до модуля п.5)
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
const o = `        pendingOrders: []
    };

    // OPT-2: кэш цветов логов`;
const n = `        pendingOrders: []
    };

    // === v1.3 FIX: ранняя инициализация оверлеев (drawProLevels/drawPredictorLevels вызываются до модуля п.5) ===
    S.manualLevels = { l1:null, l2:null };
    S.manualLevelValues = { l1:0, l2:0 };
    S.pinnedOverlays = [];
    S.predictorLines = [];
    S.proLines = [];
    S.fractalLines = [];
    S._axisPick = null;
    S._lastManualFocus = 'l1';

    // OPT-2: кэш цветов логов`;
const i = c.indexOf(o);
if(i===-1) fail('НЕ НАЙДЕНО: конец объекта S');
if(c.indexOf(o, i+1)!==-1) fail('НЕ УНИКАЛЬНО');
c = c.slice(0,i)+n+c.slice(i+o.length);
fs.writeFileSync(FILE, c, 'utf8');
console.log('✓ Ранняя инициализация оверлеев добавлена после определения S');