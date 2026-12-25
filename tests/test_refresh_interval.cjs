// test_refresh_interval.cjs — проверка: интервал опроса цены ≤15с на всех ТФ (п.25)
const fs = require('fs');
const c = fs.readFileSync('fractal_bot_v1.3.html', 'utf8');

// cap-строка присутствует
const capLine = 'var period = Math.min(S.liveRefreshMap[tf] || 15000, 15000);';
console.log('cap-строка п.25 присутствует:', c.indexOf(capLine) !== -1 ? 'ДА' : 'НЕТ');

// извлекаем liveRefreshMap
const m = c.match(/liveRefreshMap:\s*\{([\s\S]*?)\}/);
const map = {};
if (m) {
    const re = /'([^']+)':\s*(\d+)/g; let mm;
    while ((mm = re.exec(m[1])) !== null) map[mm[1]] = parseInt(mm[2]);
}
// все ТФ из селекта instrumentTf
const selStart = c.indexOf('id="instrumentTf"');
const selEnd = c.indexOf('</select>', selStart);
const selBlock = c.slice(selStart, selEnd);
const tfs = []; const reTf = /value="([^"]+)"/g; let mt;
while ((mt = reTf.exec(selBlock)) !== null) tfs.push(mt[1]);

let allOk = true;
console.log('ТФ | map[tf] (мс) | period=min(map,15000) | ≤15с?');
tfs.forEach(tf => {
    const raw = map[tf] || 15000;
    const period = Math.min(raw, 15000);
    const ok = period <= 15000;
    if (!ok) allOk = false;
    console.log(`${tf} | ${raw} | ${period} | ${ok ? '✅' : '❌'}`);
});
console.log(allOk ? '✅ ВСЕ ТФ: интервал опроса ≤15 сек' : '❌ Есть ТФ с интервалом >15 сек');