// diag_runtime.cjs — исполняет IIFE бота с DOM-заглушкой, ловит runtime-ошибку инициализации
const fs = require('fs');
const vm = require('vm');
const c = fs.readFileSync('fractal_bot_v1.3.html', 'utf8');
const s = c.indexOf('<script>\n(function(){');
const e = c.indexOf('})();\n</script>', s);
const js = c.slice(s + '<script>\n'.length, e + '})();'.length);

// все ID из HTML
const ids = new Set();
let m; const re = /id="([^"]+)"/g;
while ((m = re.exec(c)) !== null) ids.add(m[1]);

// permissive stub (callable, object-like)
function makeAny() {
    const t = function () {};
    t._style = {};
    const h = {
        get(tt, prop) {
            if (prop === Symbol.toPrimitive) return () => 0;
            if (prop === 'then') return undefined;
            if (prop === 'style') return tt._style;
            if (prop === 'classList') return { add(){}, remove(){}, contains(){ return false; }, toggle(){} };
            if (prop === 'length') return 0;
            if (prop === 'checked') return true;
            if (prop === 'value') return '';
            if (prop === 'clientWidth') return 800;
            if (prop === 'clientHeight') return 600;
            if (prop === 'files') return [];
            if (prop === 'options') return [];
            if (prop === 'selectedIndex') return 0;
            if (prop === 'parentNode') return makeAny();
            return makeAny();
        },
        set(tt, prop, val) { tt[prop] = val; return true; },
        apply() { return makeAny(); },
        construct() { return makeAny(); }
    };
    return new Proxy(t, h);
}
const any = makeAny();
const noop = () => {};
const documentStub = {
    getElementById: (id) => ids.has(id) ? makeAny() : null,
    createElement: () => makeAny(),
    querySelector: () => makeAny(),
    querySelectorAll: () => [],
    addEventListener: noop,
    body: makeAny(),
    readyState: 'complete'
};
const timers = [];
const sandbox = {
    console,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
    innerWidth: 1200, innerHeight: 800,
    document: documentStub,
    setTimeout: (fn) => { return 0; },   // не выполняем отложенное — только синхронную инициализацию
    setInterval: () => 0,
    clearTimeout: noop, clearInterval: noop,
    requestAnimationFrame: noop,
    Promise, Math, Date, JSON, Array, Object, parseInt, parseFloat, isFinite, isNaN,
    String, Number, Boolean, RegExp, Error, TypeError, Symbol, Proxy, Reflect, Map, Set,
    Event: function(){}, CustomEvent: function(){},
    alert: noop, confirm: () => true, prompt: () => '',
    fetch: () => Promise.reject(new Error('offline-stub')),
    performance: { now: () => 0 },
    location: { href: 'file:///test' },
    navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: 'stub' },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    LightweightCharts: makeAny(),
    ResizeObserver: function(){ this.observe = noop; this.unobserve = noop; this.disconnect = noop; },
    indexedDB: undefined
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
// неизвестные глобалы → permissive stub
const ctx = vm.createContext(new Proxy(sandbox, {
    get(t, prop) { if (prop in t) return t[prop]; return makeAny(); },
    set(t, prop, val) { t[prop] = val; return true; },
    has() { return true; }
}));
try {
    vm.runInContext(js, ctx, { filename: 'bot-iife.js', timeout: 10000 });
    console.log('IIFE выполнился БЕЗ синхронных ошибок.');
} catch (err) {
    console.log('RUNTIME ERROR:', err && err.message);
    console.log(err && err.stack ? err.stack.split('\n').slice(0, 6).join('\n') : '');
}