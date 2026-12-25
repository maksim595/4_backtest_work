// fix_v13_p16.cjs — пункт 16: плавающий toast копирования цены (как 030) + убрать «v1.2» из PRO-бейджа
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

// 16.1 убрать inline-span toast из levelsPanel (чтобы не двигал кнопки)
replaceOnce('        <span id="axisPickToast" style="font-size:0.7rem;color:#166534;font-weight:600"></span>\n', '',
    '16.1: убран inline-span axisPickToast из панели');

// 16.2 плавающий toast (как 030 _axisToast) перед initAxisPick
replaceOnce('    function initAxisPick(){',
`    // === v1.3 (п.16): плавающий toast копирования цены (как 030) — не двигает кнопки ===
    function showAxisToast(text){
        var old = document.getElementById('axisPickToastFloat');
        if(old && old.parentNode) old.parentNode.removeChild(old);
        var d = document.createElement('div');
        d.id = 'axisPickToastFloat';
        d.style.cssText = 'position:fixed;z-index:9999;background:#0f2b3d;color:#fff;padding:8px 14px;border-radius:12px;font-size:0.78rem;box-shadow:0 2px 10px rgba(0,0,0,.25);max-width:80vw';
        var cont = document.getElementById('chartContainer');
        if(cont && cont.getBoundingClientRect){
            var r = cont.getBoundingClientRect();
            d.style.left = Math.max(8, (r.right || 320) - 300) + 'px';
            d.style.top = ((r.top || 0) + 8) + 'px';
        } else { d.style.right = '12px'; d.style.top = '12px'; }
        d.textContent = text;
        document.body.appendChild(d);
        setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 3000);
    }

    function initAxisPick(){`,
    '16.2: функция showAxisToast (плавающий toast)');

// 16.3 заменить inline-toast на плавающий
replaceOnce(
`            var toast = $('axisPickToast');
            if(toast){ toast.textContent = '📋 Цена ' + price.toFixed(2) + ' скопирована' + (exact ? ' (точно)' : ''); setTimeout(function(){ if(toast) toast.textContent=''; }, 2500); }`,
`            showAxisToast('📋 Цена ' + price.toFixed(2) + ' скопирована' + (exact ? ' (точно)' : ' (≈ по координате)'));`,
    '16.3: вызов showAxisToast вместо inline-span');

// 16.4 убрать «v1.2» из PRO-бейджа (полный вердикт → «full»)
replaceOnce("            partialBadge.textContent = v.partial ? 'beta' : 'v1.2';",
            "            partialBadge.textContent = v.partial ? 'beta' : 'full';",
    '16.4: PRO-бейдж v1.2 → full');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
if(c.indexOf('function showAxisToast')===-1) fail('showAxisToast не определена');
if(c.indexOf("'v1.2'")!==-1) console.log('  ⚠ ещё есть строковые v1.2 (проверить, не UI ли)');
console.log('=== ГОТОВО: п.16 применён ===');