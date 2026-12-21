'use strict';
// What to warn about when the clipboard changes. Nothing is stored or sent.
function checkClip(raw, seen) {
  const text = String(raw).trim();
  const words = text.split(/\s+/);
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(text) || ([12, 15, 18, 21, 24].includes(words.length) && words.every((w) => /^[a-z]{3,8}$/.test(w)))) {
    return 'You copied what looks like a seed phrase or private key. Never paste it into a website or chat.';
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(text)) return null;
  const a = text.toLowerCase();
  if (seen.includes(a)) return null;
  const twin = seen.some((b) => b.slice(0, 5) === a.slice(0, 5) && b.slice(-4) === a.slice(-4));
  if (twin) return 'Careful: this address only looks like one you copied before. Check every character.';
  seen.push(a);
  return null;
}
module.exports = { checkClip };
