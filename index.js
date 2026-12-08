const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const path = require("path");

const config = require("./config");
const store = require("./utils/store");
const { isSenderAdmin, isBotAdmin } = require("./utils/isAdmin");
const { isOwner } = require("./utils/isOwner");
const { sendCommandReply } = require("./utils/sendReply");
const groupProtect = require("./commands/groupProtect");
const games = require("./commands/games");
const quran = require("./commands/quran");
const scheduler = require("./utils/scheduler");
const { AZKAR, RIDDLES, QUESTIONS } = require("./data/content");
const { buildMenuText } = require("./commands/menu");
const { withBanner } = require("./utils/banner");

const AUTH_DIR = path.join(__dirname, "auth_info");

// غيّر ده لو عايز تستخدم كود الربط (pairing code) بدل مسح QR
// سيبه true لو شغال على سيرفر بعيد (زي Suga) وصعب تمسح QR من اللوج
const USE_PAIRING_CODE = true;

// بيترد لما حد يحاول ينفذ أمر مش مسموحله بيه (مش أدمن/أونر)
async function denyRequest(sock, groupId, msg) {
  return sendCommandReply(sock, groupId, null, "لا يعمل هذا الطلب❌", { quoted: msg });
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: "silent" }),
    auth: state,
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);

  // لو البوت لسه مش متسجل دخول، اطلب كود ربط بدل الـ QR
  if (USE_PAIRING_CODE && !sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(config.OWNER_NUMBER);
        console.log("====================================");
        console.log("كود الربط بتاعك هو:", code);
        console.log("روح واتساب > الإعدادات > الأجهزة المرتبطة > ربط جهاز > ربط برقم الهاتف بدلاً من ذلك");
        console.log("واكتب الكود ده هناك");
        console.log("====================================");
      } catch (e) {
        console.log("فشل طلب كود الربط:", e.message);
      }
    }, 3000);
  }

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr && !USE_PAIRING_CODE) {
      console.log("امسح الـ QR ده من واتساب (الأجهزة المرتبطة):");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "close") {
      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log("الاتصال اتقفل، إعادة محاولة:", shouldReconnect);
      if (shouldReconnect) startBot();
    } else if (connection === "open") {
      console.log("✅ البوت اشتغل وقفل بنجاح");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const groupId = msg.key.remoteJid;
    const isGroup = groupId.endsWith("@g.us");
    const senderId = isGroup ? msg.key.participant : groupId;

    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      "";

    const mentionedJids =
      msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];

    if (!isGroup) return; // البوت مصمم للجروبات بس في النسخة دي

    // ---------- حماية الجروب: فحص كل رسالة عادية الأول ----------
    const handledByProtection = await groupProtect.checkMessage(
      sock,
      groupId,
      senderId,
      text,
      msg.key
    );
    if (handledByProtection) return;

    const senderIsAdmin = await isSenderAdmin(sock, groupId, senderId).catch(() => false);
    const senderIsOwner = isOwner(senderId);
    const cmd = text.trim();

    // ---------- اوامر (المنيو) ----------
    if (cmd === "اوامر.") {
      return sendCommandReply(sock, groupId, "menu", buildMenuText(), { quoted: msg });
    }

    // ---------- طرد @ ----------
    if (cmd === "طرد." && mentionedJids.length > 0) {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      const botAdmin = await isBotAdmin(sock, groupId).catch(() => false);
      if (!botAdmin) {
        return sock.sendMessage(groupId, { text: "لازم تعملني ادمن الأول 🙏" });
      }
      await sock.groupParticipantsUpdate(groupId, mentionedJids, "remove");
      await sock.sendMessage(groupId, { react: { text: "🖕", key: msg.key } });
      return sendCommandReply(sock, groupId, "kick", "تم طرد @ بنجاح✅", {
        mentions: mentionedJids,
      });
    }

    // ---------- رفع @ (ترقية لادمن) ----------
    if (cmd === "رفع." && mentionedJids.length > 0) {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.groupParticipantsUpdate(groupId, mentionedJids, "promote");
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      return sendCommandReply(sock, groupId, "promote", "تم رفع @ بنجاح ✅", {
        mentions: mentionedJids,
      });
    }

    // ---------- هبوط @ (تنزيل من ادمن) ----------
    if (cmd === "هبوط." && mentionedJids.length > 0) {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.groupParticipantsUpdate(groupId, mentionedJids, "demote");
      return sendCommandReply(
        sock,
        groupId,
        "demote",
        "انزل من الادمن يا جربوع😞💔",
        { mentions: mentionedJids }
      );
    }

    // ---------- تغير بايو ----------
    if (cmd.startsWith("تغير بايو ")) {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      const newBio = cmd.replace("تغير بايو ", "").trim();
      await sock.groupUpdateDescription(groupId, newBio);
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      return sendCommandReply(sock, groupId, "bio", "تم تغير البايو بنجاح✅");
    }

    // ---------- تغير اسم ----------
    if (cmd.startsWith("تغير اسم ")) {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      const newName = cmd.replace("تغير اسم ", "").trim();
      await sock.groupUpdateSubject(groupId, newName);
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      return sendCommandReply(sock, groupId, "name", "تم تغير الاسم بنجاح✅");
    }

    // ---------- تحذيرات (عرض عدد تحذيرات الكل) ----------
    if (cmd === "تحذيرات.") {
      await sock.sendMessage(groupId, { react: { text: "⚠️", key: msg.key } });
      const all = store.getAllWarnings(groupId);
      const entries = Object.entries(all);
      if (entries.length === 0) {
        return sendCommandReply(sock, groupId, "warnings", "مفيش حد عنده تحذيرات لسه ⚠️");
      }
      let listText = "تم الكشف عدد التحذيرات⚠️\n\n";
      const mentions = [];
      for (const [jid, count] of entries) {
        listText += `@${jid.split("@")[0]} : ${count} إنذار\n`;
        mentions.push(jid);
      }
      return sendCommandReply(sock, groupId, "warnings", listText, { mentions });
    }

    // ---------- حمايه الجروب (تفعيل/تعطيل) ----------
    if (cmd === "حمايه الجروب." || cmd === "حماية الجروب.") {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.sendMessage(groupId, { react: { text: "❌", key: msg.key } });
      const current = store.getProtection(groupId);
      store.setProtection(groupId, !current);
      return sendCommandReply(
        sock,
        groupId,
        "protect",
        !current
          ? "ممنوع الشتايم\nممنوع اللينكات\nليكو مهله 3 انذارات\n3 طرد🩸😞"
          : "تم إيقاف حمايه الجروب"
      );
    }

    // ---------- العاب (XO) ----------
    if (cmd === "العاب.") {
      await sock.sendMessage(groupId, { react: { text: "🛝", key: msg.key } });
      store.setMode(groupId, "games", true);
      const startMsg = games.startGame(groupId);
      return sendCommandReply(sock, groupId, "games", `تم تفعيل الالعاب بنجاح✅\n${startMsg}`);
    }
    if (/^[1-9]$/.test(cmd) && games.hasActiveGame(groupId)) {
      const result = games.playMove(groupId, parseInt(cmd, 10));
      return sock.sendMessage(groupId, { text: result });
    }

    // ---------- فزوره ----------
    if (cmd === "فزوره.") {
      const r = RIDDLES[Math.floor(Math.random() * RIDDLES.length)];
      return sendCommandReply(sock, groupId, "riddle", `🧩 فزورة:\n${r.q}`);
    }

    // ---------- كشف (يكشف صورة/صوت اتبعت "مره واحده") ----------
    // استخدامه: اعمل Reply (رد) على الصورة/الصوت المرسل مرة واحدة واكتب "كشف."
    if (cmd === "كشف.") {
      const quoted = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted) {
        return sock.sendMessage(
          groupId,
          { text: "اعمل Reply على الصورة أو الصوت اللي اتبعت مرة واحدة وبعدين اكتب كشف." },
          { quoted: msg }
        );
      }
      const voMessage =
        quoted.viewOnceMessageV2?.message ||
        quoted.viewOnceMessage?.message ||
        quoted.viewOnceMessageV2Extension?.message ||
        null;
      if (!voMessage) {
        return sock.sendMessage(
          groupId,
          { text: "الرسالة اللي رديت عليها مش صورة أو صوت مرسل مرة واحدة" },
          { quoted: msg }
        );
      }
      await sock.sendMessage(groupId, { react: { text: "😂", key: msg.key } });
      try {
        const stubMsg = { key: msg.key, message: voMessage };
        const buffer = await downloadMediaMessage(stubMsg, "buffer", {});
        let payload;
        if (voMessage.videoMessage) {
          payload = { video: buffer, caption: "تم تفعيل وضع الكشف✅" };
        } else if (voMessage.imageMessage) {
          payload = { image: buffer, caption: "تم تفعيل وضع الكشف✅" };
        } else if (voMessage.audioMessage) {
          payload = { audio: buffer, mimetype: "audio/mp4", ptt: true };
        } else {
          return sock.sendMessage(groupId, { text: "نوع الرسالة ده مش مدعوم للكشف" });
        }
        return sock.sendMessage(groupId, payload);
      } catch (e) {
        return sock.sendMessage(groupId, { text: "مقدرتش أكشف الرسالة دي، جرب تاني" });
      }
    }

    // ---------- اسئله ----------
    if (cmd === "اسئله.") {
      await sock.sendMessage(groupId, { react: { text: "😌", key: msg.key } });
      store.setMode(groupId, "questions", true);
      const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
      return sendCommandReply(sock, groupId, "questions", `تم تفعيل وضع الاسئله✅\n\n${q}`);
    }

    // ---------- قرأن ----------
    if (cmd.startsWith("قرأن") || cmd.startsWith("قرآن")) {
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      const reply = await quran.getSurah(cmd);
      return sendCommandReply(sock, groupId, "quran", reply);
    }

    // ---------- تسبيحات ----------
    if (cmd === "تسبيحات.") {
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      const current = store.getMode(groupId, "tasbeeh");
      store.setMode(groupId, "tasbeeh", !current);
      if (!current) {
        scheduler.startTasbeeh(sock, groupId);
        return sendCommandReply(sock, groupId, "tasbeeh", "تم تفعيل وضع التسبيحات✅");
      } else {
        scheduler.stopTasbeeh(groupId);
        return sendCommandReply(sock, groupId, "tasbeeh", "تم إيقاف وضع التسبيحات");
      }
    }

    // ---------- تذكيرات (مواقيت الصلاة) ----------
    if (cmd === "تذكيرات.") {
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      const current = store.getMode(groupId, "prayer");
      store.setMode(groupId, "prayer", !current);
      if (!current) {
        scheduler.startPrayerReminders(sock, groupId);
        return sendCommandReply(sock, groupId, "prayer", "تم تفعيل وضع التذكيرات✅");
      } else {
        scheduler.stopPrayerReminders(groupId);
        return sendCommandReply(sock, groupId, "prayer", "تم إيقاف وضع التذكيرات");
      }
    }

    // ---------- بروفايل (الأونر بس - صورة بروفايله هو) ----------
    if (cmd === "بروفايل.") {
      if (!senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
      try {
        const ppUrl = await sock.profilePictureUrl(senderId, "image");
        return sock.sendMessage(groupId, { image: { url: ppUrl }, caption: "صورتك يا أونر ✅" });
      } catch (e) {
        return sock.sendMessage(groupId, { text: "معنديش صورة بروفايل متاحة" });
      }
    }

    // ---------- وقت الظهور (الأونر بس - آخر ظهور بتاعه هو) ----------
    if (cmd === "وقت الظهور.") {
      if (!senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.sendMessage(groupId, { react: { text: "🕠", key: msg.key } });
      try {
        const status = await sock.fetchStatus(senderId);
        return sock.sendMessage(groupId, {
          text: `آخر تحديث لحالتك: ${JSON.stringify(status)}`,
        });
      } catch (e) {
        return sock.sendMessage(groupId, { text: "مش قادر أجيب المعلومة دي دلوقتي" });
      }
    }

    // ---------- رساله الي جروب اخر ----------
    if (cmd.startsWith("رساله لجروب ")) {
      if (!senderIsOwner && !senderIsAdmin) return denyRequest(sock, groupId, msg);
      // الصيغة: رساله لجروب <معرف الجروب> <الرسالة>
      const rest = cmd.replace("رساله لجروب ", "");
      const [targetGroupId, ...msgParts] = rest.split(" ");
      const bodyText = msgParts.join(" ");
      if (!targetGroupId || !bodyText) {
        return sock.sendMessage(groupId, {
          text: "استخدم الصيغة: رساله لجروب <ايدي الجروب> <الرسالة>",
        });
      }
      try {
        await sock.sendMessage(targetGroupId, {
          text: `${bodyText}\n\n- ${config.SIGNATURE}`,
        });
        await sock.sendMessage(groupId, { react: { text: "✅", key: msg.key } });
        return sendCommandReply(sock, groupId, "forward", "تم تحويل الرساله بنجاح✅", {
          mentions: [senderId],
        });
      } catch (e) {
        return sock.sendMessage(groupId, { text: "مش عارف أوصل للجروب ده" });
      }
    }

    // ---------- تنصيب (رد ثابت بس، مفيهوش ربط حقيقي برقم تاني) ----------
    if (cmd === "تنصيب.") {
      await sock.sendMessage(groupId, { react: { text: "😌", key: msg.key } });
      return sendCommandReply(sock, groupId, "install", "Go to telegram:@Doma_Hakem_Bot\nخش انصب يحب🩸😵");
    }

    // ---------- تست ----------
    if (cmd === "تست.") {
      await sock.sendMessage(groupId, { react: { text: "🩸", key: msg.key } });
      return sendCommandReply(
        sock,
        groupId,
        "test",
        `Hi @${senderId.split("@")[0]}\nWelcome to bot✅\nتحت امرك❤️`,
        { mentions: [senderId] }
      );
    }

    // ---------- قفل البوت ----------
    if (cmd === "قفل.") {
      if (!senderIsOwner) return denyRequest(sock, groupId, msg);
      store.setMode(groupId, "locked", true);
      await sock.sendMessage(groupId, { react: { text: "🔒", key: msg.key } });
      return sendCommandReply(sock, groupId, "lock", "تم قفل البوت🔒\nاستراحه محارب😍💔");
    }

    // ---------- قبول الطلبات ----------
    if (cmd === "قبول الطلبات.") {
      if (!senderIsAdmin && !senderIsOwner) return denyRequest(sock, groupId, msg);
      await sock.sendMessage(groupId, { react: { text: "🩸", key: msg.key } });
      try {
        const requests = await sock.groupRequestParticipantsList(groupId);
        const jids = requests.map((r) => r.jid);
        if (jids.length === 0) {
          return sendCommandReply(sock, groupId, "accept", "مفيش طلبات معلقة دلوقتي");
        }
        await sock.groupRequestParticipantsUpdate(groupId, jids, "approve");
        return sendCommandReply(
          sock,
          groupId,
          "accept",
          "تم قبول الطلبات✅\nايه يعم الطلبات دي بتحوشها بقالك سنه 😂💔"
        );
      } catch (e) {
        return sock.sendMessage(groupId, { text: "مش قادر أجيب أو أقبل الطلبات دلوقتي" });
      }
    }
  });
}

startBot();
