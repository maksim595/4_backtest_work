const fs = require('fs');
const c = fs.readFileSync('fractal_bot_v1.3.html', 'utf8');

// 14 ТФ в селектах
function countOpts(id){
    const s = c.indexOf('id="'+id+'"');
    const e = c.indexOf('</select>', s);
    const block = c.slice(s, e);
    return (block.match(/<option/g)||[]).length;
}
console.log('instrumentTf опций: ' + countOpts('instrumentTf') + ' (ожид. 14)');
console.log('btTimeframe опций: ' + countOpts('btTimeframe') + ' (ожид. 14)');
['3m','30m','2h','6h','12h','3d','1M'].forEach(function(tf){
    const n = c.split('value="'+tf+'"').length-1;
    console.log('  value="'+tf+'" встречается: '+n+' (ожид. 2 — оба селекта)');
});

// R/R вне тела proPanelBody
const bodyClose = c.indexOf('<!-- закрытие proPanelBody -->');
const rr = c.indexOf('id="proRrBlock"');
const wrapClose = c.indexOf('<!-- закрытие proPanelWrapper -->');
console.log('proRrBlock после закрытия тела: ' + (rr>bodyClose ? 'ДА' : 'НЕТ') + '; до закрытия обёртки: ' + (rr<wrapClose ? 'ДА' : 'НЕТ'));

// Тест нормализации (извлекаем функцию из файла)
const fnStart = c.indexOf('function normalizeInstrument(raw){');
const fnEnd = c.indexOf('function isValidInstrument(sym){');
const fnEnd2 = c.indexOf('\n', c.indexOf('return /^[A-Z0-9]{5,20}$/.test(sym);'));
const code = c.slice(fnStart, fnEnd2);
eval(code);
const tests = [['ВТСUSDT','BTCUSDT'],['АДАUSDT','ADAUSDT'],['btcusdt','BTCUSDT'],['ВТСusdt','BTCUSDT'],['ЕТНUSDT','ETHUSDT']];
tests.forEach(function(t){
    const got = normalizeInstrument(t[0]);
    console.log('normalizeInstrument("'+t[0]+'") = "'+got+'" ' + (got===t[1]?'OK':'ОШИБКА (ожид. '+t[1]+')'));
});
console.log('isValidInstrument("BTCUSDT")=' + isValidInstrument('BTCUSDT') + '; isValidInstrument("ВТСUSDT")=' + isValidInstrument('ВТСUSDT'));