// Thin layer over chrome.* APIs: storage, capturing open tabs, restoring.
import { buildSession, groupPlan } from './sessions.js';

const KEY = 'sessions';

export async function loadSessions() {
  const { [KEY]: sessions = [] } = await chrome.storage.local.get(KEY);
  return sessions;
}

async function saveSessions(sessions) {
  await chrome.storage.local.set({ [KEY]: sessions });
}

export async function addSessions(newSessions) {
  const sessions = await loadSessions();
  await saveSessions([...newSessions, ...sessions]);
}

export async function deleteSession(id) {
  await saveSessions((await loadSessions()).filter((s) => s.id !== id));
}

export async function renameSession(id, name) {
  const sessions = await loadSessions();
  const s = sessions.find((x) => x.id === id);
  if (s && name.trim()) s.name = name.trim();
  await saveSessions(sessions);
}

/** Capture open tabs. scope: 'all' windows or the 'current' one. */
export async function captureSession({ name, scope = 'all' } = {}) {
  const windows = scope === 'current'
    ? [await chrome.windows.getLastFocused({ populate: true })]
    : await chrome.windows.getAll({ populate: true });
  const groups = chrome.tabGroups ? await chrome.tabGroups.query({}) : [];
  const session = buildSession(windows, groups, { name });
  if (session.windows.length === 0) throw new Error('No tabs worth saving.');
  await addSessions([session]);
  return session;
}

/** Re-open a session, one new browser window per saved window. */
export async function restoreSession(session) {
  for (const win of session.windows) {
    const created = await chrome.windows.create({
      url: win.tabs.map((t) => t.url),
      incognito: win.incognito,
      focused: true,
    }).catch(() =>
      // Incognito needs the user to allow the extension there; fall back.
      chrome.windows.create({ url: win.tabs.map((t) => t.url), focused: true }));

    const tabs = (await chrome.tabs.query({ windowId: created.id })).sort((a, b) => a.index - b.index);
    if (tabs.length !== win.tabs.length) continue; // some URLs refused; skip extras

    await Promise.all(win.tabs.map((t, i) =>
      t.pinned ? chrome.tabs.update(tabs[i].id, { pinned: true }) : null));

    if (!chrome.tabGroups) continue;
    for (const { tabIndexes, group } of groupPlan(win)) {
      const groupId = await chrome.tabs.group({
        tabIds: tabIndexes.map((i) => tabs[i].id),
        createProperties: { windowId: created.id },
      });
      await chrome.tabGroups.update(groupId, {
        title: group.title, color: group.color, collapsed: group.collapsed,
      });
    }
  }
}
