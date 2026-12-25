// fix_v13_p20.cjs — пункт 20: PRO-линии рисуются по тому же условию, что R/R-блок (rrData), без гейта direction=neutral
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
const o = `        if(!S.proAnalysis || !S.proAnalysis.enabled || !verdict || verdict.direction === 'neutral') return;
        // === v1.3 (п.19): уровни из verdict.rrData напрямую (как R/R-блок), БЕЗ порога confidence ===
        var rr = verdict.rrData;
        if(!rr || rr.entryZone == null || rr.tpZone == null || rr.slZone == null) return;
        var mk = function(price,color,title){ return S.candleSeries.createPriceLine({ price:price, color:color, lineWidth:1, lineStyle:2, axisLabelVisible:true, title:title }); };
        S.proLines.push(mk(rr.entryZone,'#6366f1','Entry'));
        S.proLines.push(mk(rr.tpZone,'#166534','TP'));
        S.proLines.push(mk(rr.slZone,'#991b1b','SL'));`;
const n = `        if(!S.proAnalysis || !S.proAnalysis.enabled || !verdict) return;
        // === v1.3 (п.20): то же условие, что R/R-блок (наличие rrData), БЕЗ гейта direction/confidence ===
        var rr = verdict.rrData;
        if(!rr || rr.entryZone == null || rr.tpZone == null || rr.slZone == null) return;
        var mk = function(price,color,title){ return S.candleSeries.createPriceLine({ price:price, color:color, lineWidth:1, lineStyle:2, axisLabelVisible:true, title:title }); };
        S.proLines.push(mk(rr.entryZone,'#6366f1','Entry'));
        S.proLines.push(mk(rr.tpZone,'#166534','TP'));
        S.proLines.push(mk(rr.slZone,'#991b1b','SL'));
        var nowPL = Date.now();
        if(!S._lastProLinesLog || (nowPL - S._lastProLinesLog > 15000)){
            S._lastProLinesLog = nowPL;
            addLog('🎯 PRO-линии на графике: Entry ' + rr.entryZone.toFixed(2) + ' | TP ' + rr.tpZone.toFixed(2) + ' | SL ' + rr.slZone.toFixed(2), 'info');
        }`;
const i = c.indexOf(o);
if(i===-1) fail('НЕ НАЙДЕНО: тело drawProLevels');
if(c.indexOf(o, i+1)!==-1) fail('НЕ УНИКАЛЬНО');
c = c.slice(0,i)+n+c.slice(i+o.length);
fs.writeFileSync(FILE, c, 'utf8');
console.log('✓ п.20: drawProLevels без гейта direction + throttled-лог отрисовки');