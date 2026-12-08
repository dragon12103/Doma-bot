// جدولة التسبيحات (كل ساعة) وتذكيرات الصلاة (حسب مواقيت الصلاة الفعلية عبر Aladhan API)
const store = require("./store");
const { AZKAR } = require("../data/content");
const { sendCommandReply } = require("./sendReply");

const activeIntervals = {}; // groupId -> { tasbeeh: intervalId, prayer: intervalId }

const PRAYER_NAMES = {
  Fajr: "الفجر",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

// مدينة افتراضية لمواقيت الصلاة - غيّرها زي ما يناسب جروبك
const DEFAULT_CITY = "Cairo";
const DEFAULT_COUNTRY = "Egypt";

function ensureEntry(groupId) {
  if (!activeIntervals[groupId]) activeIntervals[groupId] = {};
  return activeIntervals[groupId];
}

// ---------- تسبيحات كل ساعة ----------
function startTasbeeh(sock, groupId) {
  const entry = ensureEntry(groupId);
  if (entry.tasbeeh) return; // شغالة بالفعل
  entry.tasbeeh = setInterval(() => {
    if (!store.getMode(groupId, "tasbeeh")) return;
    const pick = AZKAR[Math.floor(Math.random() * AZKAR.length)];
    sendCommandReply(sock, groupId, "tasbeeh", pick).catch(() => {});
  }, 60 * 60 * 1000); // كل ساعة
}

function stopTasbeeh(groupId) {
  const entry = ensureEntry(groupId);
  if (entry.tasbeeh) clearInterval(entry.tasbeeh);
  entry.tasbeeh = null;
}

// ---------- تذكير الصلاة حسب المواقيت الفعلية ----------
let lastReminded = {}; // groupId -> اسم آخر صلاة اتذكر بيها

async function checkPrayerTimes(sock, groupId) {
  if (!store.getMode(groupId, "prayer")) return;
  try {
    const res = await fetch(
      `https://api.aladhan.com/v1/timingsByCity?city=${DEFAULT_CITY}&country=${DEFAULT_COUNTRY}&method=5`
    );
    const json = await res.json();
    const timings = json.data.timings;
    const now = new Date();
    const nowStr = now.toTimeString().slice(0, 5); // "HH:MM"

    for (const [key, arabicName] of Object.entries(PRAYER_NAMES)) {
      if (timings[key] === nowStr && lastReminded[groupId] !== key) {
        lastReminded[groupId] = key;
        await sendCommandReply(
          sock,
          groupId,
          "prayer",
          `حان الآن موعد أذان ${arabicName} 🕌\nاللهم تقبل منا ومنكم 🤍`
        );
      }
    }
  } catch (e) {
    // الإنترنت مش متاح دلوقتي، تجاهل المحاولة دي
  }
}

function startPrayerReminders(sock, groupId) {
  const entry = ensureEntry(groupId);
  if (entry.prayer) return;
  entry.prayer = setInterval(() => checkPrayerTimes(sock, groupId), 60 * 1000); // فحص كل دقيقة
}

function stopPrayerReminders(groupId) {
  const entry = ensureEntry(groupId);
  if (entry.prayer) clearInterval(entry.prayer);
  entry.prayer = null;
}

module.exports = { startTasbeeh, stopTasbeeh, startPrayerReminders, stopPrayerReminders };
