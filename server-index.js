const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, '../data/submissions.json');
const CONFIG_FILE = path.join(__dirname, '../data/form-config.json');

// ── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use('/admin', express.static(path.join(__dirname, '../admin')));
app.use('/', express.static(path.join(__dirname, '../public')));

// ── Helpers ─────────────────────────────────────────────────
function readData() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function readConfig() {
  if (!fs.existsSync(CONFIG_FILE)) return getDefaultConfig();
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); }
  catch { return getDefaultConfig(); }
}

function writeConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
}

function getDefaultConfig() {
  return {
    ganName: 'הגן הקסום',
    managerName: 'הילה בוהדנה',
    associationName: 'עמותת הילה / ילדי רחל ברכה',
    year: 'תשפ"ו',
    yearDates: 'ספט׳ 2025 — אוג׳ 2026',
    workingHours: '07:30 — 16:00',
    workingHoursFriday: '07:30 — 12:00',
    contractText: `עבודה בימי חול:
בימים א׳ — ה׳ בין השעות 7:30 — 16:00
ובימי שישי בין השעות 07:30 — 12:00

בימי שבת וחג וכל יום המוגדר כשבתון במשק — אין פעילות בגן. בערבי חג הגן סגור.

ביטוח:
כל ילד מובטח מרגע כניסתו לגן הילדים ועד צאתו ממנו. איסור מוחלט לתת את הילד באמצע הדרך לאחת המטפלות — אין ביטוח מחוץ לגן.

איחורים:
הצוות עובד במסירות. בסיום יום הלימודים אבקש להגיע 5 דקות קודם.

תשלומים:
12 המחאות דחויות, ראשון לכל חודש. יש להשאיר את סעיף המוטב ריק.

הפסקת פעילות:
יש להודיע בכתב חודש מראש. לא יינתן החזר על חודש הביטול.

אופי הגן:
הגן הוא גן חרדי ואבקש להתאים את אופי הלבוש וההתנהגות לרוח הגן.`,
    holidays: [
      { name: 'ערב ראש השנה', dates: '22.9.25 — 25.9.25', notes: '' },
      { name: 'ערב יום כיפור', dates: '1.10.25 — 3.10.25', notes: '' },
      { name: 'ערב חג סוכות', dates: '6.10.25 — 16.10.25', notes: '' },
      { name: 'חנוכה', dates: '19.12.25 — 23.12.25', notes: '' },
      { name: 'תענית אסתר', dates: '2.3.26', notes: 'מסיימים 12:00, חוזרים 5.3.26' },
      { name: 'פסח', dates: '26.3.26 — 10.4.26', notes: '' },
      { name: 'יום הזיכרון', dates: '21.4.26', notes: 'מסיימים 13:00, חוזרים 23.4.26' },
      { name: 'שבועות', dates: '21.5.26 — 24.5.26', notes: '' },
      { name: 'צום י"ז בתמוז', dates: '2.7.26', notes: 'מסיימים 13:00' },
      { name: 'צום ט׳ באב', dates: '22.7.26 — 24.7.26', notes: '' },
      { name: 'סוף שנה', dates: '10.8.26', notes: '' }
    ],
    adminPassword: 'hila2025'
  };
}

// ── API Routes ───────────────────────────────────────────────

// GET form config (public)
app.get('/api/config', (req, res) => {
  const config = readConfig();
  // Don't send password to public
  const { adminPassword, ...publicConfig } = config;
  res.json(publicConfig);
});

// POST submit form
app.post('/api/submit', (req, res) => {
  try {
    const data = readData();
    const submission = {
      id: uuidv4(),
      submittedAt: new Date().toISOString(),
      ...req.body
    };
    data.push(submission);
    writeData(data);
    res.json({ success: true, id: submission.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── ADMIN AUTH middleware ─────────────────────────────────────
function adminAuth(req, res, next) {
  const token = req.headers['x-admin-token'];
  const config = readConfig();
  if (token === config.adminPassword) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// GET all submissions (admin)
app.get('/api/admin/submissions', adminAuth, (req, res) => {
  res.json(readData());
});

// GET single submission (admin)
app.get('/api/admin/submissions/:id', adminAuth, (req, res) => {
  const data = readData();
  const item = data.find(s => s.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

// DELETE submission (admin)
app.delete('/api/admin/submissions/:id', adminAuth, (req, res) => {
  const data = readData();
  const filtered = data.filter(s => s.id !== req.params.id);
  writeData(filtered);
  res.json({ success: true });
});

// GET config (admin)
app.get('/api/admin/config', adminAuth, (req, res) => {
  res.json(readConfig());
});

// PUT config (admin)
app.put('/api/admin/config', adminAuth, (req, res) => {
  try {
    const current = readConfig();
    const updated = { ...current, ...req.body };
    writeConfig(updated);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Init data dir ─────────────────────────────────────────────
if (!fs.existsSync(path.join(__dirname, '../data'))) {
  fs.mkdirSync(path.join(__dirname, '../data'));
}
if (!fs.existsSync(DATA_FILE)) writeData([]);
if (!fs.existsSync(CONFIG_FILE)) writeConfig(getDefaultConfig());

// ── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🌟 גן הקסום — Server running on http://localhost:${PORT}`);
  console.log(`📋 Parent form: http://localhost:${PORT}/`);
  console.log(`🔐 Admin panel: http://localhost:${PORT}/admin/`);
  console.log(`🔑 Default password: hila2025\n`);
});
