// تخزين بسيط في ملف JSON: التحذيرات + حالة تفعيل كل وضع لكل جروب
const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "..", "data", "db.json");

function loadDB() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = { warnings: {}, groupModes: {}, groupProtection: {} };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}

function saveDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

// ---------- التحذيرات ----------
function getWarnings(groupId, userId) {
  const db = loadDB();
  return (db.warnings[groupId] && db.warnings[groupId][userId]) || 0;
}

function addWarning(groupId, userId) {
  const db = loadDB();
  if (!db.warnings[groupId]) db.warnings[groupId] = {};
  db.warnings[groupId][userId] = (db.warnings[groupId][userId] || 0) + 1;
  saveDB(db);
  return db.warnings[groupId][userId];
}

function resetWarnings(groupId, userId) {
  const db = loadDB();
  if (db.warnings[groupId]) db.warnings[groupId][userId] = 0;
  saveDB(db);
}

function getAllWarnings(groupId) {
  const db = loadDB();
  return db.warnings[groupId] || {};
}

// ---------- تفعيل/تعطيل الأوضاع (العاب، اسئله، قرأن، تسبيحات، تذكيرات، Open ai) ----------
function setMode(groupId, mode, value) {
  const db = loadDB();
  if (!db.groupModes[groupId]) db.groupModes[groupId] = {};
  db.groupModes[groupId][mode] = value;
  saveDB(db);
}

function getMode(groupId, mode) {
  const db = loadDB();
  return (db.groupModes[groupId] && db.groupModes[groupId][mode]) || false;
}

// ---------- حمايه الجروب ----------
function setProtection(groupId, value) {
  const db = loadDB();
  db.groupProtection[groupId] = value;
  saveDB(db);
}

function getProtection(groupId) {
  const db = loadDB();
  return db.groupProtection[groupId] || false;
}

module.exports = {
  getWarnings,
  addWarning,
  resetWarnings,
  getAllWarnings,
  setMode,
  getMode,
  setProtection,
  getProtection,
};
