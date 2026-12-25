// fix_v13_p24.cjs — пункт 24: точное копирование цены по линии (как 030 _axisLabelHits), не только по последней цене свечей
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
const o = `    function initAxisPick(){
        var cont = $('chartContainer'); if(!cont) return;
        cont.addEventListener('click', function(ev){
            if(!S.chart || !S.candleSeries) return;
            var rect = cont.getBoundingClientRect();
            var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
            if(x < rect.width - 80) return; // только правая ценовая шкала
            var price = null, exact = false;
            try{
                if(S.bars && S.bars.length){
                    var lastClose = S.bars[S.bars.length-1].c;
                    var yc = S.candleSeries.priceToCoordinate(lastClose);
                    if(yc !== null && Math.abs(yc - y) <= 12){ price = lastClose; exact = true; }
                }
                if(price === null) price = S.candleSeries.coordinateToPrice(y);
            }catch(e){ price = null; }
            if(price === null || !isFinite(price)) return;
            price = Math.round(price * 100) / 100;
            S._axisPick = { price:price, exact:exact, at:Date.now() };
            try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(price)).catch(function(){}); }catch(e){}
            showAxisToast('📋 Цена ' + price.toFixed(2) + ' скопирована' + (exact ? ' (точно)' : ' (≈ по координате)'));
        });
    }`;
const n = `    // === v1.3 (п.24): кандидаты точных цен — все линии (как 030 _axisLabelHits) ===
    function axisLabelHits(){
        var hits = [];
        if(!S.chart || !S.candleSeries) return hits;
        var add = function(price, label){
            if(price == null || !isFinite(price)) return;
            try{ var yy = S.candleSeries.priceToCoordinate(price); if(yy != null) hits.push({ y:yy, price:price, label:label }); }catch(e){}
        };
        if(S.bars && S.bars.length) add(S.bars[S.bars.length-1].c, 'Цена');
        if(S.manualLevelValues){ if(S.manualLevelValues.l1 > 0) add(S.manualLevelValues.l1, 'ML1'); if(S.manualLevelValues.l2 > 0) add(S.manualLevelValues.l2, 'ML2'); }
        var collect = function(arr){ (arr||[]).forEach(function(ref){ try{ var o = ref && ref.options ? ref.options() : null; if(o) add(o.price, o.title || 'линия'); }catch(e){} }); };
        collect(S.predictorLines); collect(S.proLines); collect(S.fractalLines);
        (S.pinnedOverlays||[]).forEach(function(p){ collect([p.ref]); });
        if(S.manualLevels) collect([S.manualLevels.l1, S.manualLevels.l2]);
        return hits;
    }

    function initAxisPick(){
        var cont = $('chartContainer'); if(!cont) return;
        cont.addEventListener('click', function(ev){
            if(!S.chart || !S.candleSeries) return;
            var rect = cont.getBoundingClientRect();
            var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
            if(x < rect.width - 80) return; // только правая ценовая шкала
            var price = null, exact = false, label = 'шкала';
            try{
                // === v1.3 (п.24): ближайшая линия в пределах 12px → точная цена (как 030) ===
                var hits = axisLabelHits(), best = null;
                for(var i=0;i<hits.length;i++){ var d = Math.abs(hits[i].y - y); if(d <= 12 && (!best || d < best.d)) best = { d:d, hit:hits[i] }; }
                if(best){ price = best.hit.price; exact = true; label = best.hit.label; }
                else { price = S.candleSeries.coordinateToPrice(y); }
            }catch(e){ price = null; }
            if(price === null || !isFinite(price)) return;
            price = Math.round(price * 100) / 100;
            S._axisPick = { price:price, exact:exact, label:label, at:Date.now() };
            try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(price)).catch(function(){}); }catch(e){}
            showAxisToast('📋 ' + price.toFixed(2) + (exact ? ' (' + label + ', точно)' : ' (≈ по координате)'));
        });
    }`;
const i = c.indexOf(o);
if(i===-1) fail('НЕ НАЙДЕНО: initAxisPick');
if(c.indexOf(o, i+1)!==-1) fail('НЕ УНИКАЛЬНО');
c = c.slice(0,i)+n+c.slice(i+o.length);
fs.writeFileSync(FILE, c, 'utf8');
console.log('✓ п.24: точное копирование цены по линии (axisLabelHits + выбор ближайшей ≤12px)');