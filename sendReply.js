// إرسال رد لأي أمر - لو فيه صورة محفوظة للأمر ده بيتبعت صورة بالكابشن،
// لو مفيش صورة بيتبعت نص عادي بس
const fs = require("fs");
const path = require("path");
const { withBanner } = require("./banner");

const IMAGES_DIR = path.join(__dirname, "..", "data", "images");

// الصيغ المسموحة للصورة
const EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

function findImagePath(commandKey) {
  for (const ext of EXTENSIONS) {
    const p = path.join(IMAGES_DIR, commandKey + ext);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * يبعت رد نصي أو صورة+نص حسب وجود صورة الأمر
 * @param {object} sock - اتصال Baileys
 * @param {string} jid - آيدي الجروب/الشات
 * @param {string} commandKey - اسم الأمر (نفس اسم الصورة من غير امتداد)، مثال: "trod" لأمر طرد
 * @param {string} text - النص اللي هيتبعت (كابشن لو فيه صورة)
 * @param {object} options - { mentions: [jids], quoted: msg }
 */
async function sendCommandReply(sock, jid, commandKey, text, options = {}) {
  const imagePath = commandKey ? findImagePath(commandKey) : null;
  // البانر بيتحط فوق كل رد تلقائي، إلا لو options.noBanner اتبعتت true
  const finalText = options.noBanner ? text : withBanner(text);
  const payload = imagePath
    ? { image: fs.readFileSync(imagePath), caption: finalText, mentions: options.mentions || [] }
    : { text: finalText, mentions: options.mentions || [] };

  return sock.sendMessage(jid, payload, { quoted: options.quoted });
}

module.exports = { sendCommandReply, findImagePath, IMAGES_DIR };
