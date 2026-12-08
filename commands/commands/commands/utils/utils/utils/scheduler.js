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

f
