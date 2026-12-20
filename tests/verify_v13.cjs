const fs = require('fs');
const { execSync } = require('child_process');
const c = fs.readFileSync('fractal_bot_v1.3.html', 'utf8');
const openDiv = (c.match(/<div\b/g)||[]).length;
const closeDiv = (c.match(/<\/div>/g)||[]).length;
console.log('div: open='+openDiv+' close='+closeDiv+' -> '+(openDiv===closeDiv?'OK':'РАСХОЖДЕНИЕ'));
const s = c.indexOf('<script>\n(function(){');
const e = c.indexOf('})();\n</script>', s);
if(s===-1||e===-1){ console.error('IIFE не найден'); process.exit(1); }
const js = c.slice(s+'<script>\n'.length, e+'})();'.length);
fs.writeFileSync('_tmp_v13.js', js, 'utf8');
try{ execSync('node --check _tmp_v13.js', {stdio:'inherit'}); console.log('Синтаксис JS: OK'); }
catch(err){ console.error('Синтаксис JS: ОШИБКА'); process.exit(1); }
fs.unlinkSync('_tmp_v13.js');