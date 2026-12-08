const config = require("../config");

// فحص هل الرقم ده هو رقم الأونر (صاحب البوت)
function isOwner(senderId) {
  const number = senderId.split("@")[0].split(":")[0];
  return number === config.OWNER_NUMBER;
}

module.exports = { isOwner };
