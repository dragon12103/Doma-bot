// البانر اللي بيتحط فوق كل رد على أي أمر
const config = require("../config");

function buildBanner() {
  const now = new Date().toLocaleString("ar-EG", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    `· · ────── · · 𓏺 𝗗𝗢𝗠𝗔 𝗘𝗟𝗛𝗔𝗞𝗘𝗠🩸😵 · · ────── · ·\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `┏━─━─━─━─━─━─━─━─━─━┓\n` +
    `┃ 𝗗𝗲𝘃𝗲𝗹𝗼𝗽 : ${config.OWNER_NUMBER} ┃\n` +
    `┃ 𝗢𝘄𝗻𝗲𝗿 : ${config.OWNER_NUMBER}  ┃\n` +
    `┃ 𝗧𝗶𝗺𝗲 : ${now}  ┃\n` +
    `┃Assistant: ${config.ASSISTANT_NUMBER}\n` +
    `┗━─━─━─━─━─━─━─━─━─━┛\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`
  );
}

/**
 * يحط البانر فوق أي نص رد
 */
function withBanner(text) {
  return `${buildBanner()}\n\n${text}`;
}

module.exports = { buildBanner, withBanner };
