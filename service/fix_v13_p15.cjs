// fix_v13_p15.cjs — пункт 15: равномерные кнопки под графиком (без прыжков) + скруглённые центрированные ML/L
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
const anchor = `        #manualLevel1:focus,#manualLevel2:focus,#fractalLInput:focus,#instrumentTf:focus,#instrumentInput:focus{
            border-color:#6366f1;
            box-shadow:0 0 0 2px rgba(99,102,241,0.15);
        }`;
const add = anchor + `
        /* === v1.3 (п.15): кнопки под графиком растягиваются равномерно, без «прыжков» вкл/выкл (как 030) === */
        #chartControlsPanel button{flex:1 1 0;min-width:140px;text-align:center;white-space:nowrap}
        #levelsPanel button{flex:1 1 0;min-width:150px;text-align:center;white-space:nowrap}
        /* === v1.3 (п.15): скруглённые рамки ML1/ML2/L + центрирование значений (как 030) === */
        #manualLevel1,#manualLevel2,#fractalLInput{border-radius:12px;text-align:center}
        @media (max-width:768px){
            #chartControlsPanel button{min-width:120px}
            #levelsPanel button{min-width:120px}
        }`;
const i = c.indexOf(anchor);
if(i===-1) fail('НЕ НАЙДЕН якорь focus-правил');
if(c.indexOf(anchor, i+1)!==-1) fail('НЕ УНИКАЛЬНО');
c = c.slice(0,i)+add+c.slice(i+anchor.length);
fs.writeFileSync(FILE, c, 'utf8');
console.log('✓ п.15: равномерные кнопки + скруглённые центрированные ML/L');