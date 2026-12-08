// حمايه الجروب: مسح اللينكات والشتايم + نظام إنذارات (3 إنذارات ثم طرد)
const config = require("../config");
const store = require("../utils/store");
const { sendCommandReply } = require("../utils/sendReply");

const LINK_REGEX = /(https?:\/\/|www\.|chat\.whatsapp\.com)/i;

// قائمة كلمات مسيئة بسيطة - زوّد عليها زي ما يناسبك
const BAD_WORDS = ["كلمة1", "كلمة2"]; // استبدلها بالكلمات اللي عايز تمنعها فعليًا

function containsLink(text) {
  return LINK_REGEX.test(text || "");
}

function containsBadWord(text) {
  if (!text) return false;
  return BAD_WORDS.some((w) => w && text.includes(w));
}

/**
 * يتفحص رسالة عادية (مش أمر) لو فيها مخالفة، ويمسحها ويدي إنذار
 * بيرجع true لو اتعمل فيها حاجة (مسح/إنذار/طرد)
 */
async function checkMessage(sock, groupId, senderId, messageText, messageKey) {
  if (!store.getProtection(groupId)) return false;

  const violated = containsLink(messageText) || containsBadWord(messageText);
  if (!violated) return false;

  // رياكت على الرسالة المخالفة
  try {
    await sock.sendMessage(groupId, { react: { text: "❌", key: messageKey } });
  } catch (e) {}

  // امسح الرسالة
  try {
    await sock.sendMessage(groupId, { delete: messageKey });
  } catch (e) {
    // ممكن البوت مش ادمن فيفشل المسح، كمل برضو على الإنذار
  }

  const count = store.addWarning(groupId, senderId);
  const reason = containsLink(messageText) ? "ممنوع اللينكات" : "ممنوع الشتايم";

  if (count >= config.MAX_WARNINGS) {
    try {
      await sock.groupParticipantsUpdate(groupId, [senderId], "remove");
    } catch (e) {}
    store.resetWarnings(groupId, senderId);
    await sendCommandReply(
      sock,
      groupId,
      "protect",
      `${reason}\nليكو مهله ${config.MAX_WARNINGS} انذارات\n${config.MAX_WARNINGS} طرد🩸😞`,
      { mentions: [senderId] }
    );
  } else {
    await sendCommandReply(
      sock,
      groupId,
      "protect",
      `${reason}\nإنذار رقم ${count} من ${config.MAX_WARNINGS} ⚠️`,
      { mentions: [senderId] }
    );
  }
  return true;
}

module.exports = { checkMessage };
