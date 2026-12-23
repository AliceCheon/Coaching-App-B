import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../desktop/index.html', import.meta.url), 'utf8');
assert.match(html, /dashboard-restyling-mix-ab/);
assert.match(html, /linear-gradient\(135deg,#070817/);
assert.match(html, /#pag-dashboard\{font-family:var\(--ff\);font-size:16px/);
assert.match(html, /id="pag-dashboard"/);
assert.match(html, /id="db-diva-carta"/);
console.log('315 dashboard restyling mix AB ok');
