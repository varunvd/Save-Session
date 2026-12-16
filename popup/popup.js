import { countTabs, exportSessions, importSessions } from '../src/sessions.js';
import {
  addSessions, captureSession, deleteSession, loadSessions, renameSession, restoreSession,
} from '../src/browser.js';

const $ = (sel) => document.querySelector(sel);
const list = $('#sessions');
const tpl = $('#session-tpl');

function setStatus(text, isError = false) {
  const el = $('#status');
  el.textContent = text;
  el.classList.toggle('error', isError);
  el.hidden = !text;
}

function faviconUrl(pageUrl) {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', pageUrl);
  u.searchParams.set('size', '16');
  return u.toString();
}

function describe(session) {
  const tabs = countTabs(session);
  const wins = session.windows.length;
  const when = new Date(session.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return `${tabs} tab${tabs === 1 ? '' : 's'}` +
    (wins > 1 ? ` · ${wins} windows` : '') + ` · ${when}`;
}

function renderTabs(ol, session) {
  ol.replaceChildren();
  session.windows.forEach((win, i) => {
    if (session.windows.length > 1) {
      const h = document.createElement('li');
      h.className = 'win';
      h.textContent = `Window ${i + 1}${win.incognito ? ' (incognito)' : ''}`;
      ol.append(h);
    }
    for (const tab of win.tabs) {
      const li = document.createElement('li');
      const img = document.createElement('img');
      img.src = faviconUrl(tab.url);
      img.alt = '';
      const a = document.createElement('a');
      a.href = tab.url;
      a.textContent = tab.title;
      a.title = tab.url;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: tab.url });
      });
      li.append(img, a);
      if (tab.pinned) {
        const pin = document.createElement('span');
        pin.className = 'pin';
        pin.textContent = '📌';
        pin.title = 'Pinned';
        li.append(pin);
      }
      ol.append(li);
    }
  });
}

function startRename(nameEl, session) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = session.name;
  nameEl.replaceChildren(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (commit) => {
    if (done) return;
    done = true;
    if (commit && input.value.trim()) await renameSession(session.id, input.value);
    render();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

async function render() {
  const sessions = await loadSessions();
  $('#empty').hidden = sessions.length > 0;
  $('#export').disabled = sessions.length === 0;
  list.replaceChildren(...sessions.map((session) => {
    const li = tpl.content.firstElementChild.cloneNode(true);
    const nameEl = li.querySelector('.name');
    nameEl.textContent = session.name;
    li.querySelector('.sub').textContent = describe(session);

    const toggle = li.querySelector('.toggle');
    const ol = li.querySelector('.tabs');
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      if (open && !ol.childElementCount) renderTabs(ol, session);
      ol.hidden = !open;
    });

    nameEl.addEventListener('dblclick', () => startRename(nameEl, session));

    li.querySelector('.restore').addEventListener('click', async () => {
      try {
        await restoreSession(session);
      } catch (err) {
        setStatus(`Restore failed: ${err.message}`, true);
      }
    });

    li.querySelector('.delete').addEventListener('click', async () => {
      if (!confirm(`Delete "${session.name}"? This cannot be undone.`)) return;
      await deleteSession(session.id);
      setStatus(`Deleted "${session.name}".`);
      render();
    });
    return li;
  }));
}

$('#save-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.submitter || $('#save-form button');
  btn.disabled = true;
  try {
    const s = await captureSession({ name: $('#name').value, scope: $('#scope').value });
    $('#name').value = '';
    setStatus(`Saved "${s.name}" (${countTabs(s)} tabs).`);
    await render();
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    btn.disabled = false;
  }
});

$('#export').addEventListener('click', async () => {
  const blob = new Blob([exportSessions(await loadSessions())], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `save-session-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

$('#import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const imported = importSessions(await file.text());
    await addSessions(imported);
    setStatus(`Imported ${imported.length} session${imported.length === 1 ? '' : 's'}.`);
    render();
  } catch (err) {
    setStatus(err.message, true);
  }
});

render();
