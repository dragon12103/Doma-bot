// فحص هل الشخص ادمن في الجروب ولا لأ، وهل البوت نفسه ادمن
async function getGroupAdmins(sock, groupId) {
  const metadata = await sock.groupMetadata(groupId);
  return metadata.participants
    .filter((p) => p.admin === "admin" || p.admin === "superadmin")
    .map((p) => p.id);
}

async function isSenderAdmin(sock, groupId, senderId) {
  const admins = await getGroupAdmins(sock, groupId);
  return admins.includes(senderId);
}

async function isBotAdmin(sock, groupId) {
  const botId = sock.user.id.split(":")[0] + "@s.whatsapp.net";
  const admins = await getGroupAdmins(sock, groupId);
  return admins.some((a) => a.startsWith(botId.split("@")[0]));
}

module.exports = { getGroupAdmins, isSenderAdmin, isBotAdmin };
