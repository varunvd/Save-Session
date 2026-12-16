// Service worker: handles the quick-save keyboard shortcut.
import { captureSession } from './browser.js';

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'quick-save') return;
  try {
    const s = await captureSession({ scope: 'all' });
    flash('✓', '#1a7f37', `Saved "${s.name}"`);
  } catch (err) {
    flash('!', '#cf222e', err.message);
  }
});

function flash(text, color, title) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  chrome.action.setTitle({ title });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
    chrome.action.setTitle({ title: 'Save Session' });
  }, 2500);
}
