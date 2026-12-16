// Run with: npm test   (plain Node, no dependencies)
import assert from 'assert';
import {
  buildSession, countTabs, exportSessions, groupPlan, importSessions, isSavableUrl,
} from '../src/sessions.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const chromeWindows = [
  {
    id: 1, type: 'normal', incognito: false,
    tabs: [
      { index: 2, url: 'https://b.example/?q=a,b,c', title: 'B', pinned: false, groupId: 7 },
      { index: 0, url: 'https://mail.example/', title: 'Mail', pinned: true, groupId: -1 },
      { index: 1, url: 'https://a.example/', title: 'A', pinned: false, groupId: 7 },
      { index: 3, url: 'chrome://newtab/', title: 'New Tab', pinned: false, groupId: -1 },
      { index: 4, url: '', pendingUrl: 'https://loading.example/', title: '', pinned: false, groupId: -1 },
    ],
  },
  { id: 2, type: 'popup', tabs: [{ index: 0, url: 'https://popup.example/' }] },
  { id: 3, type: 'normal', tabs: [{ index: 0, url: 'about:blank' }] },
];
const chromeGroups = [
  { id: 7, title: 'Research', color: 'blue', collapsed: true },
  { id: 9, title: 'Unused', color: 'red', collapsed: false },
];

test('isSavableUrl skips blank and internal pages', () => {
  assert.strictEqual(isSavableUrl('https://x.com'), true);
  assert.strictEqual(isSavableUrl('about:blank'), false);
  assert.strictEqual(isSavableUrl('chrome://newtab/'), false);
  assert.strictEqual(isSavableUrl(undefined), false);
});

test('buildSession keeps order, pinned state, groups; drops junk windows', () => {
  const s = buildSession(chromeWindows, chromeGroups, { name: '  Work ', now: 0 });
  assert.strictEqual(s.name, 'Work');
  assert.strictEqual(s.windows.length, 1, 'popup and blank-only windows dropped');
  const [w] = s.windows;
  assert.deepStrictEqual(w.tabs.map((t) => t.url), [
    'https://mail.example/', 'https://a.example/', 'https://b.example/?q=a,b,c', 'https://loading.example/',
  ]);
  assert.strictEqual(w.tabs[0].pinned, true);
  assert.strictEqual(w.tabs[0].groupId, null);
  assert.deepStrictEqual(w.groups, [{ id: 7, title: 'Research', color: 'blue', collapsed: true }]);
  assert.strictEqual(countTabs(s), 4);
});

test('buildSession gives a default name', () => {
  const s = buildSession(chromeWindows, [], { now: new Date(2026, 0, 2, 3, 4).getTime() });
  assert.strictEqual(s.name, 'Session 2026-01-02 03:04');
});

test('groupPlan maps saved groups to tab positions', () => {
  const s = buildSession(chromeWindows, chromeGroups, {});
  const plan = groupPlan(s.windows[0]);
  assert.strictEqual(plan.length, 1);
  assert.deepStrictEqual(plan[0].tabIndexes, [1, 2]);
  assert.strictEqual(plan[0].group.title, 'Research');
});

test('export/import round-trips with fresh ids', () => {
  const s = buildSession(chromeWindows, chromeGroups, { name: 'Work' });
  const [back] = importSessions(exportSessions([s]));
  assert.notStrictEqual(back.id, s.id);
  assert.strictEqual(back.name, 'Work');
  assert.deepStrictEqual(back.windows, s.windows);
});

test('import accepts a plain list of URLs', () => {
  const [s] = importSessions('https://a.example/\n\nabout:blank\nhttps://b.example/\n');
  assert.deepStrictEqual(s.windows[0].tabs.map((t) => t.url), ['https://a.example/', 'https://b.example/']);
});

test('import rejects junk', () => {
  assert.throws(() => importSessions('{"foo": 1}'), /Not a Save Session export/);
  assert.throws(() => importSessions('nothing useful here'), /no sessions or URLs/);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}\n     ${err.message}`);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
