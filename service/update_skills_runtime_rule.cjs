// update_skills_runtime_rule.cjs — добавляет правило runtime-smoke + порядок инициализации в скиллы
const fs = require('fs');
const path = require('path');
const BASE = path.join(__dirname, '..', '.my_skills');

// 1. safe-edit: append секция 3 (верификация статика + runtime)
const safeFile = path.join(BASE, 'safe-edit', 'SKILL.md');
let safe = fs.readFileSync(safeFile, 'utf8');
if (safe.indexOf('RUNTIME smoke-тест') === -1) {
    safe += `

### 3. ПОСЛЕ правок — ОБЯЗАТЕЛЬНАЯ верификация (статика + RUNTIME)
- [ ] Синтаксис: \`node --check\` извлечённого IIFE.
- [ ] Баланс \`<div>\`/\`</div>\` и \`{}\`.
- [ ] Уникальность новых ID/маркеров.
- [ ] **RUNTIME smoke-тест (критично!):** исполнить IIFE с DOM-заглушкой (\`tests/diag_runtime.cjs\`: \`getElementById\`→null для отсутствующих ID, permissive Proxy для неизвестных глобалов, \`setTimeout\` no-op → только синхронный init). Ожидается «IIFE выполнился БЕЗ синхронных ошибок».
- [ ] **Порядок инициализации для новых call-site:** если добавлен вызов функции в render/init-путь (\`renderProPanel\`, \`renderUI\`, \`updatePredictorUI\` и т.п.) — проверить, что ВСЁ состояние, которое она использует, инициализируется РАНЬШЕ первого вызова (не в позднем модуле). Трассировать последовательность init.
- [ ] Браузерный/визуальный тест перед «готово» для правок init/render/UI.

**Почему runtime обязателен:** статика (\`node --check\` / баланс / ID) НЕ видит порядок исполнения и обращение к ещё не инициализированному состоянию.

**Урок (2026-12-23):** статика была зелёной, но runtime-краш (\`S.proLines undefined\` в \`drawProLevels\` из раннего \`renderProPanel\`) обрывал IIFE → панели не раскрывались, предиктор не рендерился. Массивы оверлеев инициализировались в позднем модуле, а вызов добавлен в ранний render. Ловится ТОЛЬКО runtime smoke-тестом + проверкой порядка инициализации.
`;
    fs.writeFileSync(safeFile, safe, 'utf8');
    console.log('✓ safe-edit: добавлена секция 3 (runtime + init-order)');
} else { console.log('⏭ safe-edit: правило уже есть'); }

// 2. critical-review-before-edit: bullet в шаг 5 + правило 7
const crFile = path.join(BASE, 'critical-review-before-edit', 'SKILL.md');
let cr = fs.readFileSync(crFile, 'utf8');
const crAnchor = '- [ ] Нужен ли бэкап (см. backup-first) и проверка после (safe-edit, utf8-check, json-check).';
if (cr.indexOf(crAnchor) !== -1 && cr.indexOf('Порядок инициализации') === -1) {
    cr = cr.replace(crAnchor, crAnchor + '\n- [ ] **Порядок инициализации:** для новых вызовов в render/init-путь — всё используемое состояние инициализировано ДО первого вызова? После правки — runtime smoke-тест (safe-edit §3), не только статика.');
    const ruleAnchor = '6. Сохранять текущую логику: не противоречить ей без явного обоснования; соблюдать общую цель по ТЗ; не ломать логику и здравый смысл; не реализовывать абсурдные решения по ошибке.';
    if (cr.indexOf(ruleAnchor) !== -1) {
        cr = cr.replace(ruleAnchor, ruleAnchor + '\n7. После правки — runtime smoke-тест (исполнение init), а не только синтаксис/баланс; для новых call-site в init/render проверять порядок инициализации зависимостей.');
    }
    fs.writeFileSync(crFile, cr, 'utf8');
    console.log('✓ critical-review-before-edit: добавлены проверка порядка инициализации + правило 7');
} else { console.log('⏭ critical-review-before-edit: правило уже есть или якорь не найден'); }

// 3. CHANGELOGs
function appendChangelog(skill, text) {
    const f = path.join(BASE, skill, 'CHANGELOG.md');
    let c = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ('# CHANGELOG — ' + skill + '\n');
    if (c.indexOf('2026-12-23') === -1) {
        c += '\n## 2026-12-23\n' + text + '\n';
        fs.writeFileSync(f, c, 'utf8');
        console.log('✓ ' + skill + ' CHANGELOG обновлён');
    }
}
appendChangelog('safe-edit', '- Добавлена секция 3: обязательная верификация статика + RUNTIME smoke-тест (tests/diag_runtime.cjs) + проверка порядка инициализации для новых call-site в render/init. Урок: статика не ловит runtime init-order краш.');
appendChangelog('critical-review-before-edit', '- Шаг 5: проверка порядка инициализации зависимостей для новых вызовов в render/init. Правило 7: runtime smoke-тест после правки, не только статика.');
console.log('=== ГОТОВО ===');