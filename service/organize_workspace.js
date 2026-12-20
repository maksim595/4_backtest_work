// organize_workspace.js — подготовка структуры для новой версии (2026-12-20)
// Принципы: явные списки, проверки, лог переносов (обратимость), контроль runtime-файлов.
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const log = [];
function L(m){ log.push(m); console.log(m); }
function ensureDir(d){ if(!fs.existsSync(d)){ fs.mkdirSync(d,{recursive:true}); L('CREATE DIR '+path.relative(ROOT,d)); } }
function move(name, destDir){
  const src = path.join(ROOT,name), dst = path.join(destDir,name);
  if(!fs.existsSync(src)){ L('SKIP (нет источника) '+name); return; }
  if(fs.existsSync(dst)){ L('SKIP (цель уже есть) '+name); return; }
  fs.renameSync(src,dst);
  L('MOVE '+name+' -> '+path.relative(ROOT,dst));
}

const backups=path.join(ROOT,'backups'), archive=path.join(backups,'archive'),
      tests=path.join(ROOT,'tests'), service=path.join(ROOT,'service'), docs=path.join(ROOT,'docs');
[backups,archive,tests,service,docs].forEach(ensureDir);

// Контроль runtime ДО
const html=path.join(ROOT,'fractal_bot_v1.2.html');
const htmlSize=fs.statSync(html).size;
const packs=['analyze-pack.js','config-editor.js','diag-pack.js','optimus-pack.js'];
L('BASELINE fractal_bot_v1.2.html size='+htmlSize);

// backups
['fractal_bot_v1.2.html.bak','fractal_bot_v1.2.html.bak_20261202','fractal_bot_v1.2.html.bak_before_3_4','fractal_bot_v1.2.html.bak_tf_before_revert','.my_skills.bak_20261220'].forEach(n=>move(n,backups));
// tests
move('pro-self-test.js',tests);
// service
['fix_v12_mobile.js','fix_v12_p3_p4.js','merge-json.js'].forEach(n=>move(n,service));
// docs (12 .md)
['ИНСТРУКЦИЯ_v0.9.md','ОТЧЁТ.md','ОТЧЁТ_v0.9.md','ОТЧЁТ_v1.2.md','ОТЧЁТ_ДОП_ИСПРАВЛЕНИЯ.md','РЕКОМЕНДАЦИИ_ПО_РЕДАКТИРОВАНИЮ.md','СИСТЕМА_БЛОКИРОВКИ_ПАРАМЕТРОВ.md','ТЕХЗАДАНИЕ_МУЛЬТИ_v0.7.md','ТЕХЗАДАНИЕ_НАСТРОЙКИ_ПОЗИЦИЙ_v0.8.md','ТЕХЗАДАНИЕ_ПРЕСЕТЫ_v0.8.md','ФИНАЛЬНАЯ_ИНСТРУКЦИЯ_v0.9.md','ФИНАЛЬНЫЙ_ОТЧЁТ_v0.7_v0.9.md'].forEach(n=>move(n,docs));
// archive: старые HTML
['fractal_bot_v0.47_fix.html','fractal_bot_v0.48.html','fractal_bot_v0.49.html','fractal_bot_v0.50 beta but work.html','fractal_bot_v0.50 not work bar timer.html','fractal_bot_v0.50.html','fractal_bot_v0.500.html','fractal_bot_v0.50_5.html','fractal_bot_v0.50_6.html','fractal_bot_v0.50_8.html','fractal_bot_v0.50_9.html','fractal_bot_v0.6.html','fractal_bot_v0.6_FINAL.html','fractal_bot_v0.7.1.html','fractal_bot_v0.7_backtest.html','fractal_bot_v0.7_backtest_FIN.html','fractal_bot_v0.7_backtest_FIX UI_3 .html','fractal_bot_v0.7_backtest_MARTIN_2 FIX_TF MSK2.html','fractal_bot_v0.7_backtest_META.html','fractal_bot_v0.7_backtest_META2_STAT.html','fractal_bot_v0.7_backtest_META_v2.html','fractal_bot_v0.7_backtest_RANGE_FIX.html','fractal_bot_v0.8_predictor21.html','fractal_bot_v0.9.html','fractal_bot_v1.2 fix HTF.html','fractal_bot_v1.2 fix window.html','fractal_bot_v1.2 stat TF.html','Multi_mode_setting2.html','myBot_0v023 detect 012 smart any TF.html','myBot_0v023 detect 0v509 smart any TF.html','myBot_0v023 detect Williams smart any TF.html'].forEach(n=>move(n,archive));
// archive: reserv папки
['29 reserv','30 reserv','31 reserv','32 reserv fix UI','reserv 01','reserv 24 new lock ver','reserv 27 predictor pro fix UI','reserv 28 add tf UI predictor stat'].forEach(n=>move(n,archive));
// archive: zip
['31 reserv.zip','reserv 24 new lock ver.zip','reserv 27 predictor pro fix UI.zip'].forEach(n=>move(n,archive));

// Стартовая копия v1.3
const v13=path.join(ROOT,'fractal_bot_v1.3.html');
if(!fs.existsSync(v13)){ fs.copyFileSync(html,v13); L('COPY fractal_bot_v1.2.html -> fractal_bot_v1.3.html'); }
else L('SKIP v1.3 (уже есть)');

// Контроль runtime ПОСЛЕ
let err=false;
packs.forEach(p=>{ if(!fs.existsSync(path.join(ROOT,p))){ L('ERROR: runtime-пак пропал '+p); err=true; } });
if(!fs.existsSync(html) || fs.statSync(html).size!==htmlSize){ L('ERROR: fractal_bot_v1.2.html повреждён/изменён'); err=true; }
if(fs.existsSync(v13) && fs.statSync(v13).size!==htmlSize){ L('ERROR: v1.3 размер не совпадает'); err=true; }
['.my_skills','.qwen'].forEach(d=>{ if(!fs.existsSync(path.join(ROOT,d))){ L('ERROR: скиллы пропали '+d); err=true; } });

fs.writeFileSync(path.join(service,'move_log_20261220.txt'), log.join('\n'), 'utf8');
L(err?'=== ЗАВЕРШЕНО С ОШИБКАМИ ===':'=== ГОТОВО: структура создана, runtime цел ===');
if(err) process.exit(1);