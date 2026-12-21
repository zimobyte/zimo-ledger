'use strict';
// Turns what the person typed into the one request that may be sent. Only Discord and Telegram.
function phoneRequest(value, text) {
  const v = String(value).trim();
  if (/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(v)) return { url: v, body: { content: text, allowed_mentions: { parse: [] } } };
  const t = /^(\d+:[\w-]{30,})\s+(-?\d+)$/.exec(v);
  return t ? { url: `https://api.telegram.org/bot${t[1]}/sendMessage`, body: { chat_id: t[2], text } } : null;
}
module.exports = { phoneRequest };
