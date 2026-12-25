// test_tf_restore.cjs — эмпирическая проверка восстановления instrument/TF из localStorage при загрузке
const fs = require('fs');
const vm = require('vm');
const c = fs.readFileSync('fractal_bot_v1.3.html', 'utf8');
const s = c.indexOf('<script>\n(function(){');
const e = c.indexOf('})();\n</script>', s);
const js = c.slice(s + '<script>\n'.length, e + '})();'.length);

const ids = new Set();
let m; const re = /id="([^"]+)"/g;
while ((m = re.exec(c)) !== null) ids.add(m[1]);

// кэшированные элементы (один объект на id — состояние сохраняется между вызовами)
const elements = new Map();
const bodyMock = { insertBefore(){}, appendChild(){}, removeChild(){}, style: {} };
function makeEl(id) {
    const store = { value: '', checked: false, textContent: '', innerHTML: '', selectedIndex: 0 };
    const target = {
        id, style: {}, dataset: {},
        classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
        options: [], children: [], files: [],
        clientWidth: 800, clientHeight: 600,
        addEventListener(){}, removeEventListener(){}, dispatchEvent(){},
        appendChild(){}, removeChild(){}, insertBefore(){},
        getBoundingClientRect(){ return { left:0, top:0, right:800, bottom:600, width:800, height:600 }; },
        querySelector(){ return null; }, querySelectorAll(){ return []; },
        focus(){}, click(){}, setAttribute(){}, getAttribute(){ return null; },
        parentNode: bodyMock, nextSibling: null,
    };
    return new Proxy(target, {
        get(t, p) {
            if (p in store) return store[p];
            if (p in t) return t[p];
            if (p === Symbol.toPrimitive) return () => '';
            if (p === 'then') return undefined;
            return function(){};
        },
        set(t, p, v) {
            if (p === 'value' || p === 'checked' || p === 'textContent' || p === 'innerHTML' || p === 'selectedIndex') store[p] = v;
            else t[p] = v;
            return true;
        }
    });
}
function getEl(id) {
    if (!ids.has(id)) return null;
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
}
// дефолт селекта ТФ как в HTML (15m selected)
getEl('instrumentTf').value = '15m';
getEl('instrumentInput').value = 'ETHUSDT';

// сохранённое состояние: instrument=BTCUSDT, TF=3m (режим incomplete — неполный state без multiMode)
const incomplete = process.argv[2] === 'incomplete';
const savedState = incomplete ? {
    version: 13, savedAt: Date.now(),
    settings: { instrument: 'BTCUSDT', instrumentTf: '3m' },
    dataSettings: { timeframe: '3m', speed: 50, rangeStart: 0, rangeEnd: 100 }
} : {
    version: 13, savedAt: Date.now(),
    settings: {
        fractalL: 5, userBackstep: 2, noCandleCheck: false, invertSignal: false, holdBars: null,
        multiMode: 'off', multiplier: 1.5, steps: 2, currentStepLevel: 1, activeStrategy: 'with_fix',
        instrument: 'BTCUSDT', instrumentTf: '3m', predictorMode: 'with_fractal',
        predictorSettings: { period:5, shift:0, minSize:0, symmetry:'full', paConfirm:false, htf:0, wickRatio:0, cluster:0, sessions:'all', threshold:60 },
        currentStrategyPreset: 'пользовательский', currentPresetName: 'пользовательский'
    },
    risk: { value:1, unit:'percent' }, tp: { value:1.5, unit:'percent' }, sl: { value:0.3, unit:'percent' },
    flags: { sameSideRisk:true, resetLossSeries:true, excludeOnlyOpposite:true },
    adaptiveSL: { enabled:false, method:'atr', multiplier:1, period:14 },
    trailingEnabled: false, locks: { strategy:{}, predictor:{} },
    proAnalysis: { enabled:false, overrideTrading:false, modules:{ macro:{enabled:true}, structure:{enabled:true}, liquidity:{enabled:true}, trigger:{enabled:true}, adaptiveWeights:{enabled:true}, btcCorrelation:{enabled:false} } },
    commission: { enabled:false, rate:0 }, deposit: 10000, balance: 10000,
    manualLevelValues: { l1:0, l2:0 }, pinnedPrices: [],
    uiState: { showVolume: true, showAO: false, showFractals: true, fractalLInput: 5, chartHeight: 600 },
    dataSettings: { fileName:'test.json', fileSize:1000, timeframe: '3m', speed: 50, rangeStart: 0, rangeEnd: 100 }
};
const lsStore = { 'fractal_bot_state_v13': JSON.stringify(savedState) };

const noop = () => {};
const documentStub = {
    getElementById: getEl,
    createElement: (tag) => makeEl('created_' + tag),
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener: noop, body: makeEl('body'), readyState: 'complete'
};
const sandbox = {
    console,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
    innerWidth: 1200, innerHeight: 800,
    document: documentStub,
    setTimeout: () => 0, setInterval: () => 0, clearTimeout: noop, clearInterval: noop,
    requestAnimationFrame: noop,
    Promise, Math, Date, JSON, Array, Object, parseInt, parseFloat, isFinite, isNaN,
    String, Number, Boolean, RegExp, Error, TypeError, Symbol, Proxy, Reflect, Map, Set,
    Event: function(){}, CustomEvent: function(){},
    alert: noop, confirm: () => true, prompt: () => '',
    fetch: () => Promise.reject(new Error('offline-stub')),
    performance: { now: () => 0 },
    location: { href: 'file:///test' },
    navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: 'stub' },
    localStorage: { getItem: (k) => (k in lsStore ? lsStore[k] : null), setItem: (k,v) => { lsStore[k]=String(v); }, removeItem: (k) => { delete lsStore[k]; } },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    LightweightCharts: undefined,
    ResizeObserver: function(){ this.observe = noop; this.unobserve = noop; this.disconnect = noop; },
    indexedDB: undefined
};
// LightweightCharts stub (chart creation)
function chartStub() {
    const handler = { get(t,p){ if(p===Symbol.toPrimitive) return ()=>0; if(p==='then') return undefined; return chartStub(); }, apply(){ return chartStub(); }, construct(){ return chartStub(); } };
    return new Proxy(function(){}, handler);
}
sandbox.LightweightCharts = chartStub();
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(new Proxy(sandbox, {
    get(t, p) { if (p in t) return t[p]; return chartStub(); },
    set(t, p, v) { t[p] = v; return true; },
    has() { return true; }
}));
try {
    vm.runInContext(js, ctx, { filename: 'bot-iife.js', timeout: 10000 });
} catch (err) {
    console.log('RUNTIME ERROR:', err && err.message);
    console.log((err && err.stack ? err.stack.split('\n').slice(0, 8).join('\n') : ''));
}
// проверка результата восстановления
const tfVal = getEl('instrumentTf').value;
const instVal = getEl('instrumentInput').value;
const btTfVal = getEl('btTimeframe').value;
console.log('instrumentTf.value после загрузки =', JSON.stringify(tfVal), '(ожидалось "3m")');
console.log('instrumentInput.value после загрузки =', JSON.stringify(instVal), '(ожидалось "BTCUSDT")');
console.log('btTimeframe.value после загрузки =', JSON.stringify(btTfVal), '(ожидалось "3m")');
console.log(tfVal === '3m' && instVal === 'BTCUSDT' ? '✅ TF/instrument ВОССТАНОВЛЕНЫ' : '❌ TF/instrument НЕ восстановлены (остались дефолты)');