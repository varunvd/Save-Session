// Pure session logic: no chrome.* calls, so it can be unit-tested in Node.
//
// A session looks like:
// {
//   id: string, name: string, createdAt: number (ms),
//   windows: [{
//     incognito: boolean,
//     tabs:   [{ url, title, pinned, groupId|null }],
//     groups: [{ id, title, color, collapsed }]
//   }]
// }

export const SCHEMA_VERSION = 1;

// URLs that are pointless to save (blank pages) or that extensions are not
// allowed to open.
const SKIP_PREFIXES = [
  'about:blank',
  'chrome://newtab',
  'edge://newtab',
  'chrome-search://',
  'javascript:',
];

export function isSavableUrl(url) {
  if (typeof url !== 'string' || url.length === 0) return false;
  return !SKIP_PREFIXES.some((p) => url.startsWith(p));
}

export function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `Session ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Build a session from chrome.windows.getAll({populate: true}) output plus the
 * tab groups from chrome.tabGroups.query({}).
 */
export function buildSession(chromeWindows, chromeGroups = [], { name, now = Date.now() } = {}) {
  const windows = [];
  for (const win of chromeWindows) {
    if (win.type && win.type !== 'normal') continue;
    const tabs = (win.tabs || [])
      .slice()
      .sort((a, b) => a.index - b.index)
      // pendingUrl covers tabs that are still loading.
      .map((t) => ({ ...t, url: t.url || t.pendingUrl }))
      .filter((t) => isSavableUrl(t.url))
      .map((t) => ({
        url: t.url,
        title: t.title || t.url,
        pinned: Boolean(t.pinned),
        groupId: typeof t.groupId === 'number' && t.groupId >= 0 ? t.groupId : null,
      }));
    if (tabs.length === 0) continue;

    const usedGroups = new Set(tabs.map((t) => t.groupId).filter((g) => g !== null));
    const groups = chromeGroups
      .filter((g) => usedGroups.has(g.id))
      .map((g) => ({ id: g.id, title: g.title || '', color: g.color || 'grey', collapsed: Boolean(g.collapsed) }));

    windows.push({ incognito: Boolean(win.incognito), tabs, groups });
  }
  return {
    id: makeId(),
    name: (name && name.trim()) || defaultName(new Date(now)),
    createdAt: now,
    windows,
  };
}

export function countTabs(session) {
  return session.windows.reduce((n, w) => n + w.tabs.length, 0);
}

/** Group a window's tabs by saved group id, preserving order. */
export function groupPlan(win) {
  const byGroup = new Map();
  win.tabs.forEach((tab, index) => {
    if (tab.groupId === null) return;
    if (!byGroup.has(tab.groupId)) byGroup.set(tab.groupId, []);
    byGroup.get(tab.groupId).push(index);
  });
  return [...byGroup.entries()].map(([groupId, tabIndexes]) => ({
    tabIndexes,
    group: win.groups.find((g) => g.id === groupId) || { title: '', color: 'grey', collapsed: false },
  }));
}

/** Serialize sessions for export. */
export function exportSessions(sessions) {
  return JSON.stringify({ app: 'save-session', version: SCHEMA_VERSION, sessions }, null, 2);
}

/**
 * Parse an export file. Accepts the current format and also a bare list of
 * URLs (one per line), which is what the original extension stored.
 * Returns sessions with fresh ids so imports never clobber existing ones.
 */
export function importSessions(text, { now = Date.now() } = {}) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    const urls = text.split(/\r?\n/).map((s) => s.trim())
      .filter((s) => /^[a-z][a-z0-9+.-]*:\S+$/i.test(s) && isSavableUrl(s));
    if (urls.length === 0) throw new Error('File contains no sessions or URLs.');
    return [{
      id: makeId(),
      name: `Imported ${defaultName(new Date(now)).replace('Session ', '')}`,
      createdAt: now,
      windows: [{ incognito: false, groups: [], tabs: urls.map((url) => ({ url, title: url, pinned: false, groupId: null })) }],
    }];
  }
  const list = Array.isArray(data) ? data : data && data.sessions;
  if (!Array.isArray(list)) throw new Error('Not a Save Session export file.');
  return list.map(validateSession).map((s) => ({ ...s, id: makeId() }));
}

function validateSession(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.windows)) {
    throw new Error('Malformed session in import file.');
  }
  return {
    name: String(s.name || 'Imported session'),
    createdAt: Number(s.createdAt) || Date.now(),
    windows: s.windows.map((w) => ({
      incognito: Boolean(w.incognito),
      groups: Array.isArray(w.groups) ? w.groups : [],
      tabs: (Array.isArray(w.tabs) ? w.tabs : [])
        .filter((t) => t && isSavableUrl(t.url))
        .map((t) => ({
          url: t.url,
          title: String(t.title || t.url),
          pinned: Boolean(t.pinned),
          groupId: typeof t.groupId === 'number' ? t.groupId : null,
        })),
    })).filter((w) => w.tabs.length > 0),
  };
}
