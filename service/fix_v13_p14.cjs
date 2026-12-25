// fix_v13_p14.cjs — пункт 14: верхний блок крупнее, подсказка «Вход», маркеры Entry/TP/F, PRO-метки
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

// 14.1 верхний блок крупнее
replaceOnce('<input type="text" id="instrumentInput" value="ETHUSDT" style="width:90px">',
            '<input type="text" id="instrumentInput" value="ETHUSDT" style="width:110px;font-size:0.85rem;padding:6px 8px;min-height:40px">',
            '14.1: instrumentInput крупнее');
replaceOnce('<select id="instrumentTf" style="width:80px;font-size:0.7rem;padding:4px 6px">',
            '<select id="instrumentTf" style="width:92px;font-size:0.85rem;padding:6px 8px;min-height:40px">',
            '14.1: instrumentTf крупнее');
replaceOnce('<button id="changeInstrumentBtn" class="primary" style="padding:6px 12px;font-size:0.7rem">OK</button>',
            '<button id="changeInstrumentBtn" class="primary chart-big-btn" style="padding:8px 16px;font-size:0.85rem">OK</button>',
            '14.1: кнопка OK крупнее');
replaceOnce('            #chartContainer{min-width:0!important}',
            '            #chartContainer{min-width:0!important}\n            #instrumentInput{width:120px!important;font-size:0.9rem!important;min-height:44px!important}\n            #instrumentTf{width:96px!important;font-size:0.9rem!important;min-height:44px!important}\n            #changeInstrumentBtn{min-height:44px!important;font-size:0.9rem!important}',
            '14.1: мобильный CSS верхнего блока');

// 14.2 подсказка предиктора
replaceOnce(
`        var tpPct = r.tpPercent ? '('+r.tpPercent+'%)' : '';
        var slPct = r.slPercent ? '('+r.slPercent+'%)' : '';
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center">'+
            '<span style="font-size:1.15rem;font-weight:400;color:#1a2634" title="Текущая цена">'+cur.toFixed(2)+'</span>'+
            '<span style="font-weight:700">'+r.tradeHint+' → <span style="color:'+actionColor+'">'+r.recommendedAction+'</span></span>'+
            '<span style="font-size:1.2rem;font-weight:800;color:'+arrowColor+'" title="Направление к цене пробоя">'+arrow+'</span>'+
            '<span style="font-size:0.7rem">Пробой: <span style="font-size:1.05rem;font-weight:400;color:#1a2634">'+entry.toFixed(2)+'</span></span>'+
            '<span style="font-size:0.7rem">| ТП: <span style="color:#166534;font-weight:700">'+r.tpZone.toFixed(2)+tpPct+'</span></span>'+
            '<span style="font-size:0.7rem">| SL: <span style="color:#991b1b;font-weight:700">'+r.slZone.toFixed(2)+slPct+'</span></span>'+
            '</div>';`,
`        var tpPct = r.tpPercent ? ' ( '+r.tpPercent+'% )' : '';
        var slPct = r.slPercent ? ' ( '+r.slPercent+'% )' : '';
        var lbl = 'font-size:0.8rem';
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center">'+
            '<span style="font-size:1.15rem;font-weight:400;color:#1a2634" title="Текущая цена">'+cur.toFixed(2)+'</span>'+
            '<span style="'+lbl+';font-weight:700">'+r.tradeHint+' → <span style="color:'+actionColor+'">'+r.recommendedAction+'</span></span>'+
            '<span style="font-size:1.1rem;font-weight:800;color:'+arrowColor+'" title="Направление к цене входа">'+arrow+'</span>'+
            '<span style="'+lbl+'">Вход: <span style="font-size:1.15rem;font-weight:400;color:#1a2634">'+entry.toFixed(2)+'</span></span>'+
            '<span style="'+lbl+'">| ТП: <span style="color:#166534;font-weight:700">'+r.tpZone.toFixed(2)+'</span>'+tpPct+'</span>'+
            '<span style="'+lbl+'">| SL: <span style="color:#991b1b;font-weight:700">'+r.slZone.toFixed(2)+'</span>'+slPct+'</span>'+
            '</div>';`,
    '14.2: подсказка «Вход», крупный вход, пробелы в скобках');

// 14.3 маркеры графика
replaceOnce("S.predictorLines.push(mk(r.entryZone,'#f59e0b','Пробой'));",
            "S.predictorLines.push(mk(r.entryZone,'#f59e0b','Entry'));",
            '14.3: маркер Пробой → Entry');
replaceOnce("S.predictorLines.push(mk(r.tpZone,'#166534','ТП'));",
            "S.predictorLines.push(mk(r.tpZone,'#166534','TP'));",
            '14.3: маркер ТП → TP');
replaceOnce("title:'Ф ▲'", "title:'F ▲'", '14.3: Ф ▲ → F ▲');
replaceOnce("title:'Ф ▼'", "title:'F ▼'", '14.3: Ф ▼ → F ▼');

// 14.4 PRO-метки: состояние + функция + вызов
replaceOnce('    S.predictorLines = [];\n    S.fractalLines = [];',
            '    S.predictorLines = [];\n    S.proLines = [];\n    S.fractalLines = [];',
            '14.4: S.proLines состояние');
replaceOnce('    function drawFractalLevels(fractals){',
`    // === v1.3 (п.14.4): метки уровней PRO на графике (при активном сценарии) ===
    function drawProLevels(verdict){
        if(!S.chartReady || !S.candleSeries) return;
        S.proLines.forEach(removeOverlayLine); S.proLines = [];
        if(!S.proAnalysis || !S.proAnalysis.enabled || !verdict || verdict.direction === 'neutral') return;
        var pr = proResultToPredictorFormat(verdict);
        if(!pr || !pr.entryZone || !pr.tpZone || !pr.slZone) return;
        var mk = function(price,color,title){ return S.candleSeries.createPriceLine({ price:price, color:color, lineWidth:1, lineStyle:2, axisLabelVisible:true, title:title }); };
        S.proLines.push(mk(pr.entryZone,'#6366f1','Entry'));
        S.proLines.push(mk(pr.tpZone,'#166534','TP'));
        S.proLines.push(mk(pr.slZone,'#991b1b','SL'));
    }

    function drawFractalLevels(fractals){`,
    '14.4: функция drawProLevels');
replaceOnce(
`        var wrapper = $('proPanel');
        var body = $('proPanelBody');
        if (!wrapper || !body) return;

        if (!S.proAnalysis || !S.proAnalysis.enabled) {`,
`        var wrapper = $('proPanel');
        var body = $('proPanelBody');
        if (!wrapper || !body) return;

        // === v1.3 (п.14.4): метки уровней PRO на графике (при активном сценарии) ===
        if (typeof drawProLevels === 'function') drawProLevels(S.proAnalysis ? S.proAnalysis.verdict : null);

        if (!S.proAnalysis || !S.proAnalysis.enabled) {`,
    '14.4: вызов drawProLevels в renderProPanel');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
if(c.indexOf('function drawProLevels')===-1) fail('drawProLevels не определена');
console.log('=== ГОТОВО: п.14 применён ===');