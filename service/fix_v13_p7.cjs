// fix_v13_p7.cjs — пункт 7: авто-сохранение/восстановление состояния (localStorage + IndexedDB)
const fs = require('fs');
const FILE = 'fractal_bot_v1.3.html';
let c = fs.readFileSync(FILE, 'utf8');
let step = 0;
function ok(m){ step++; console.log('✓ ['+step+'] '+m); }
function fail(m){ console.error('✗ ОШИБКА: '+m); process.exit(1); }
function replaceOnce(oldStr, newStr, label){
    const i = c.indexOf(oldStr);
    if(i===-1) fail('НЕ НАЙДЕНО: '+label);
    if(c.indexOf(oldStr, i+1)!==-1) fail('НЕ УНИКАЛЬНО: '+label);
    c = c.slice(0,i)+newStr+c.slice(i+oldStr.length);
    ok(label);
}

const persistence = `    // === v1.3 (п.7): АВТО-СОХРАНЕНИЕ/ВОССТАНОВЛЕНИЕ СОСТОЯНИЯ ===
    // Настройки — localStorage; большие бары (бэктест + PRO-ТФ) — IndexedDB.
    var STATE_KEY = 'fractal_bot_state_v13';
    var STATE_DB = 'fractal_bot_db';
    var STATE_STORE = 'bars';
    var _stateSaveTimer = null;
    var _lastBarsSig = '';

    function openStateDB(){
        return new Promise(function(resolve, reject){
            if(!window.indexedDB){ reject(new Error('IndexedDB недоступен')); return; }
            var req = indexedDB.open(STATE_DB, 1);
            req.onupgradeneeded = function(e){ var db=e.target.result; if(!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE); };
            req.onsuccess = function(e){ resolve(e.target.result); };
            req.onerror = function(e){ reject(e.target.error); };
        });
    }
    function idbPut(key, val){
        return openStateDB().then(function(db){
            return new Promise(function(resolve, reject){
                var tx=db.transaction(STATE_STORE,'readwrite'); tx.objectStore(STATE_STORE).put(val, key);
                tx.oncomplete=function(){ db.close(); resolve(); };
                tx.onerror=function(e){ db.close(); reject(e.target.error); };
            });
        });
    }

    function collectStateSnapshot(){
        var pv=function(id){ var el=$(id); return el?el.value:''; };
        var pc=function(id){ var el=$(id); return el?el.checked:false; };
        var pinnedPrices=[];
        try{ S.pinnedOverlays.forEach(function(p){ var o=p.ref.options?p.ref.options():null; if(o) pinnedPrices.push({price:o.price,color:o.color,title:o.title}); }); }catch(e){}
        var mods={};
        ['macro','structure','liquidity','trigger','adaptiveWeights','btcCorrelation'].forEach(function(k){ mods[k]={ enabled: !!(S.proAnalysis.modules[k] && S.proAnalysis.modules[k].enabled) }; });
        return {
            version:13, savedAt:Date.now(),
            settings:{
                fractalL:S.fractalL, userBackstep:S.userBackstep, noCandleCheck:S.noCandleCheck, invertSignal:S.invertSignal,
                holdBars:S.holdBars, multiMode:S.multiMode, multiplier:S.multiplier, steps:S.steps, currentStepLevel:S.currentStepLevel,
                activeStrategy:S.activeStrategy, instrument:S.instrument, instrumentTf:pv('instrumentTf'), predictorMode:S.predictorMode,
                predictorSettings:{ period:parseInt(pv('predPeriod'))||5, shift:parseInt(pv('predShift'))||0, minSize:parseFloat(pv('predMinSize'))||0, symmetry:pv('predSymmetry')||'full', paConfirm:pv('predPAConfirm')==='true', htf:parseFloat(pv('predHTF'))||0, wickRatio:parseFloat(pv('predWickRatio'))||0, cluster:parseInt(pv('predCluster'))||0, sessions:pv('predSessions')||'all', threshold:parseInt(pv('predThreshold'))||60 },
                currentStrategyPreset:currentStrategyPreset, currentPresetName:currentPresetName
            },
            risk:S.risk, tp:S.tp, sl:S.sl, flags:S.flags,
            adaptiveSL:{ enabled:S.adaptiveSL, method:S.slMethod, multiplier:S.slMultiplier, period:S.slPeriod },
            trailingEnabled:S.trailingEnabled, locks:S.locks,
            proAnalysis:{ enabled:S.proAnalysis.enabled, overrideTrading:S.proAnalysis.overrideTrading, modules:mods },
            commission:{ enabled:S.commissionEnabled, rate:S.commissionRate },
            deposit:S.initialBalance, balance:S.balance,
            manualLevelValues:S.manualLevelValues||{l1:0,l2:0}, pinnedPrices:pinnedPrices,
            uiState:{ showVolume:pc('showVolume'), showAO:pc('showAO'), showFractals:pc('showFractals'), fractalLInput:parseInt(pv('fractalLInput'))||5, chartHeight:parseInt(pv('chartHeightRange'))||600 },
            dataSettings:{ fileName:S.bt.fileName, fileSize:S.bt.fileSize, timeframe:pv('btTimeframe'), speed:parseInt(pv('btSpeed'))||50, rangeStart:S.bt.rangeStart, rangeEnd:S.bt.rangeEnd }
        };
    }

    function applyStateSnapshot(st){
        if(!st || !st.settings) return;
        isApplyingPreset=true; isApplyingPredictorPreset=true;
        var s=st.settings;
        S.fractalL=s.fractalL; S.userBackstep=s.userBackstep; S.noCandleCheck=s.noCandleCheck; S.invertSignal=s.invertSignal;
        S.holdBars=s.holdBars; S.multiMode=s.multiMode; S.multiplier=s.multiplier; S.steps=s.steps; S.currentStepLevel=s.currentStepLevel||1;
        S.activeStrategy=s.activeStrategy||'with_fix'; S.instrument=s.instrument||'ETHUSDT'; S.predictorMode=s.predictorMode||'with_fractal';
        currentStrategyPreset=s.currentStrategyPreset||'пользовательский'; currentPresetName=s.currentPresetName||'пользовательский';
        if(st.risk) S.risk=st.risk; if(st.tp) S.tp=st.tp; if(st.sl) S.sl=st.sl; if(st.flags) S.flags=st.flags;
        if(st.adaptiveSL){ S.adaptiveSL=st.adaptiveSL.enabled; S.slMethod=st.adaptiveSL.method; S.slMultiplier=st.adaptiveSL.multiplier; S.slPeriod=st.adaptiveSL.period; }
        if(st.trailingEnabled!==undefined) S.trailingEnabled=st.trailingEnabled;
        if(st.locks) S.locks=st.locks;
        if(st.commission){ S.commissionEnabled=st.commission.enabled; S.commissionRate=st.commission.rate; }
        if(st.deposit>0) S.initialBalance=st.deposit; if(st.balance>0) S.balance=st.balance;
        if(st.proAnalysis){ S.proAnalysis.enabled=st.proAnalysis.enabled; S.proAnalysis.overrideTrading=st.proAnalysis.overrideTrading; if(st.proAnalysis.modules){ for(var k in st.proAnalysis.modules){ if(S.proAnalysis.modules[k]) S.proAnalysis.modules[k].enabled=st.proAnalysis.modules[k].enabled; } } }
        var setV=function(id,v){ var el=$(id); if(el&&v!==undefined&&v!==null) el.value=v; };
        var setC=function(id,v){ var el=$(id); if(el) el.checked=!!v; };
        setV('fractalL',S.fractalL); if($('lValue'))$('lValue').textContent=S.fractalL;
        setV('backstepSlider',S.userBackstep); if($('backstepValue'))$('backstepValue').textContent=S.userBackstep;
        setC('noCandleCheck',S.noCandleCheck); setV('invertSignal',S.invertSignal?'true':'false');
        setV('holdBars',S.holdBars||''); setV('multiModeSelect',S.multiMode); setV('multiplierValue',S.multiplier); setV('stepsInput',S.steps);
        setV('riskValue',S.risk.value); setV('riskUnit',S.risk.unit); setV('tpValue',S.tp.value); setV('tpUnit',S.tp.unit); setV('slValue',S.sl.value); setV('slUnit',S.sl.unit);
        setC('checkboxSameRisk',S.flags.sameSideRisk); setC('checkboxResetSeries',S.flags.resetLossSeries); setC('checkboxExcludeOnly',S.flags.excludeOnlyOpposite);
        setV('depositInput',S.initialBalance); setV('instrumentInput',S.instrument); setV('instrumentTf',s.instrumentTf);
        setV('adaptiveSLToggle',S.adaptiveSL?'true':'false'); setV('slMethod',S.slMethod); setV('slMultiplier',S.slMultiplier); setV('slPeriod',S.slPeriod);
        setV('trailingToggle',S.trailingEnabled?'true':'false'); setV('predictorMode',S.predictorMode);
        if(s.predictorSettings){ var ps=s.predictorSettings; setV('predPeriod',ps.period); setV('predShift',ps.shift); setV('predMinSize',ps.minSize); setV('predSymmetry',ps.symmetry); setV('predPAConfirm',ps.paConfirm?'true':'false'); setV('predHTF',ps.htf); setV('predWickRatio',ps.wickRatio); setV('predCluster',ps.cluster); setV('predSessions',ps.sessions); setV('predThreshold',ps.threshold); if($('predThresholdValue'))$('predThresholdValue').textContent=ps.threshold; }
        if(st.commission){ setV('commissionRateInput', S.commissionEnabled&&S.commissionRate>0 ? (S.commissionRate*100).toFixed(2) : ''); }
        if(st.uiState){ setC('showVolume',st.uiState.showVolume); setC('showAO',st.uiState.showAO); setC('showFractals',st.uiState.showFractals); setV('fractalLInput',st.uiState.fractalLInput); S.currentFractalL=st.uiState.fractalLInput; setV('chartHeightRange',st.uiState.chartHeight); if($('chartHeightValue'))$('chartHeightValue').textContent=st.uiState.chartHeight+'px'; }
        if(st.manualLevelValues){ setV('manualLevel1',st.manualLevelValues.l1||0); setV('manualLevel2',st.manualLevelValues.l2||0); }
        setC('proAnalysisEnabled',S.proAnalysis.enabled); setC('proOverrideTrading',S.proAnalysis.overrideTrading);
        if(typeof writeProModulesToUI==='function') writeProModulesToUI();
        isApplyingPreset=false; isApplyingPredictorPreset=false;
        if(typeof renderUI==='function') renderUI();
        if(typeof updatePredictorStatus==='function') updatePredictorStatus();
        if(typeof renderLockIcons==='function') renderLockIcons();
        if(typeof syncProOverrideCheckbox==='function') syncProOverrideCheckbox();
        if(typeof updateProSourcesStatusUI==='function') updateProSourcesStatusUI();
        if(typeof drawManualLevels==='function') drawManualLevels();
        if(st.pinnedPrices && st.pinnedPrices.length && S.candleSeries){ st.pinnedPrices.forEach(function(pp){ try{ var ref=S.candleSeries.createPriceLine({price:pp.price,color:pp.color||'#607d8b',lineWidth:2,lineStyle:0,axisLabelVisible:true,title:pp.title||'📌'}); S.pinnedOverlays.push({ref:ref}); }catch(e){} }); }
    }

    function barsSignature(){
        var n=(S.bt.fullData?S.bt.fullData.length:0);
        var pn=['barsD1','barsH4','barsH1','barsM15','barsM5','barsM1','barsBTC'].map(function(k){ return S.proData[k]?S.proData[k].length:0; }).join(',');
        return n+'|'+pn+'|'+(S.bt.fileName||'');
    }
    function saveState(){
        try{ localStorage.setItem(STATE_KEY, JSON.stringify(collectStateSnapshot())); }catch(e){ console.warn('[saveState] localStorage:', e.message); }
        var sig=barsSignature();
        if(sig!==_lastBarsSig){
            _lastBarsSig=sig;
            var puts=[];
            if(S.bt.fullData && S.bt.fullData.length) puts.push(idbPut('bt_fullData', S.bt.fullData));
            var map={barsD1:'pro_D1',barsH4:'pro_H4',barsH1:'pro_H1',barsM15:'pro_M15',barsM5:'pro_M5',barsM1:'pro_M1',barsBTC:'pro_BTC'};
            for(var k in map){ if(S.proData[k] && S.proData[k].length) puts.push(idbPut(map[k], S.proData[k])); }
            Promise.all(puts).catch(function(e){ console.warn('[saveState] IndexedDB:', e.message); });
        }
    }
    function scheduleStateSave(){ if(_stateSaveTimer) clearTimeout(_stateSaveTimer); _stateSaveTimer=setTimeout(function(){ _stateSaveTimer=null; saveState(); }, 1000); }
    function saveSettingsSync(){ try{ localStorage.setItem(STATE_KEY, JSON.stringify(collectStateSnapshot())); }catch(e){} }

    function restoreState(){
        var raw=null; try{ raw=localStorage.getItem(STATE_KEY); }catch(e){}
        if(!raw) return Promise.resolve({backtest:false});
        var st=null; try{ st=JSON.parse(raw); }catch(e){ return Promise.resolve({backtest:false}); }
        if(!st || st.version!==13) return Promise.resolve({backtest:false});
        applyStateSnapshot(st);
        if(st.dataSettings){ var ds=st.dataSettings; if($('btTimeframe')&&ds.timeframe)$('btTimeframe').value=ds.timeframe; if($('btSpeed')&&ds.speed){$('btSpeed').value=ds.speed; if($('btSpeedRange'))$('btSpeedRange').value=ds.speed; if($('speedValue'))$('speedValue').textContent=ds.speed;} S.bt.rangeStart=ds.rangeStart||0; S.bt.rangeEnd=ds.rangeEnd||100; if($('rangeStart'))$('rangeStart').value=S.bt.rangeStart; if($('rangeEnd'))$('rangeEnd').value=S.bt.rangeEnd; S.bt.fileName=ds.fileName; S.bt.fileSize=ds.fileSize; }
        return openStateDB().then(function(db){
            var keys=['bt_fullData','pro_D1','pro_H4','pro_H1','pro_M15','pro_M5','pro_M1','pro_BTC'];
            return new Promise(function(resolve){
                var tx=db.transaction(STATE_STORE,'readonly'); var store=tx.objectStore(STATE_STORE); var out={};
                keys.forEach(function(k){ var rq=store.get(k); rq.onsuccess=function(){ out[k]=rq.result; }; });
                tx.oncomplete=function(){ db.close(); resolve(out); };
                tx.onerror=function(){ db.close(); resolve(out); };
            });
        }).then(function(data){
            var hasBt=false;
            if(data.bt_fullData && data.bt_fullData.length){
                S.bt.fullData=data.bt_fullData; S.bt.data=data.bt_fullData.slice(); S.bt.loaded=true;
                S.bars=data.bt_fullData.slice(); S.price=S.bars[S.bars.length-1].c;
                S.bt.start=S.bars[0].t; S.bt.end=S.bars[S.bars.length-1].t; hasBt=true;
            }
            var pm={pro_D1:'barsD1',pro_H4:'barsH4',pro_H1:'barsH1',pro_M15:'barsM15',pro_M5:'barsM5',pro_M1:'barsM1',pro_BTC:'barsBTC'};
            for(var k in pm){ if(data[k] && data[k].length){ S.proData[pm[k]]=data[k]; S.proData.sources[pm[k].replace('bars','')]='file'; } }
            if(hasBt && S.chartReady && S.candleSeries){
                var mskOffset=3*60*60*1000;
                var cd=S.bars.map(function(b){ return {time:Math.floor((b.t+mskOffset)/1000),open:b.o,high:b.h,low:b.l,close:b.c}; });
                S.candleSeries.setData(cd); updateIndicators(S.bars); updateFractalsOnChart(S.bars);
                if(S.chart) S.chart.timeScale().fitContent();
                if($('runBotBtn'))$('runBotBtn').disabled=false; if($('applyRangeBtn'))$('applyRangeBtn').disabled=false;
                if(typeof updatePeriodDisplay==='function') updatePeriodDisplay();
                if(typeof updateRangeDisplay==='function') updateRangeDisplay();
            }
            if(typeof detectAvailableTimeframes==='function') detectAvailableTimeframes();
            if(typeof updateProSourcesStatusUI==='function') updateProSourcesStatusUI();
            _lastBarsSig=barsSignature();
            return {backtest:hasBt};
        }).catch(function(e){ console.warn('[restoreState] IndexedDB:', e.message); return {backtest:false}; });
    }

    // триггеры авто-сохранения
    document.addEventListener('change', function(){ scheduleStateSave(); });
    setInterval(function(){ saveState(); }, 8000);

`;

const newInit = `    // ===== ЗАПУСК LIVE-ГРАФИКА ПРИ СТАРТЕ (v1.3 п.7: сначала восстановление) =====
    function startLiveInit(){
        var initInstrument = ($('instrumentInput')?.value || 'ETHUSDT').toUpperCase();
        var initTf = $('instrumentTf')?.value || '1m';
        S._lastLiveInstrument = initInstrument;
        S._lastLiveTf = initTf;
        loadHistoryForChart(initTf, 1000).then(function() {
            startLiveAutoRefresh();
        }).catch(function() {
            startLiveAutoRefresh();
        });
    }
    restoreState().then(function(restored){
        if(restored && restored.backtest){
            addLog('💾 Состояние восстановлено: данные бэктеста загружены (прогон остановлен)', 'info');
            return;
        }
        setTimeout(startLiveInit, 300);
    }).catch(function(e){
        console.warn('[restore] ошибка:', e);
        setTimeout(startLiveInit, 300);
    });`;

replaceOnce(
`    // ===== ЗАПУСК LIVE-ГРАФИКА ПРИ СТАРТЕ =====
    setTimeout(function(){
        var initInstrument = ($('instrumentInput')?.value || 'ETHUSDT').toUpperCase();
        var initTf = $('instrumentTf')?.value || '1m';
        S._lastLiveInstrument = initInstrument;
        S._lastLiveTf = initTf;
        loadHistoryForChart(initTf, 1000).then(function() {
            startLiveAutoRefresh();
        }).catch(function() {
            startLiveAutoRefresh();
        });
    }, 700);`,
persistence + newInit,
    '7: модуль persistence + восстановление перед live-стартом');

replaceOnce(
`    window.addEventListener('beforeunload', function() {
        // Автофиксация live-сессии (если не зафиксирована вручную)`,
`    window.addEventListener('beforeunload', function() {
        // === v1.3 (п.7): финальное сохранение настроек ===
        if(typeof saveSettingsSync === 'function') saveSettingsSync();
        // Автофиксация live-сессии (если не зафиксирована вручную)`,
    '7: сохранение настроек в beforeunload');

fs.writeFileSync(FILE, c, 'utf8');
ok('Файл сохранён в UTF-8');
['openStateDB','idbPut','collectStateSnapshot','applyStateSnapshot','saveState','scheduleStateSave','saveSettingsSync','restoreState','startLiveInit'].forEach(function(fn){
    if(c.indexOf('function '+fn)===-1) fail('Функция '+fn+' не определена');
    console.log('  ✓ '+fn);
});
console.log('=== ГОТОВО: п.7 применён ===');