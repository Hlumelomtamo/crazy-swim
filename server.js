import express from 'express';
import fs from 'fs';
import path from 'path';
import bodyParser from 'body-parser';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Fix __dirname since it's not available in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_FILE = path.join(__dirname, 'db.json');

function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) { return { instructors: [] }; }
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname)); //  serve index.html + assets


// ---------------- Admin Auth ----------------
const ADMIN_PASS = process.env.ADMIN_PASS || 'crazyswim123';
function adminAuth(req, res, next) {
  const pass = req.headers['x-admin-pass'] || '';
  if (pass !== ADMIN_PASS) return res.status(401).json({ error: 'Unauthorised' });
  next();
}

// ---------------- Instructor Routes ----------------
app.get('/api/instructors', (req, res) => {
  const db = readDb();
  res.json(db.instructors);
});

app.get('/api/instructors/:id', (req, res) => {
  const db = readDb();
  const instructor = db.instructors.find(i => i.id === req.params.id);
  if (!instructor) return res.status(404).json({ error: 'Instructor not found' });
  res.json(instructor);
});

app.post('/api/instructors', adminAuth, (req, res) => {
  const db = readDb();
  const payload = req.body;
  payload.id = payload.id || ('i_' + Date.now().toString(36));
  payload.students = [];
  payload.history = [];
  db.instructors.push(payload);
  writeDb(db);
  res.json(payload);
});

app.put('/api/instructors/:id', adminAuth, (req, res) => {
  const db = readDb();
  const idx = db.instructors.findIndex(i => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Instructor not found' });
  db.instructors[idx] = Object.assign(db.instructors[idx], req.body);
  writeDb(db);
  res.json(db.instructors[idx]);
});

app.delete('/api/instructors/:id', adminAuth, (req, res) => {
  const db = readDb();
  db.instructors = db.instructors.filter(i => i.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// ---------------- Student Routes ----------------
app.post('/api/instructors/:id/students', adminAuth, (req, res) => {
  const db = readDb();
  const instructor = db.instructors.find(i => i.id === req.params.id);
  if (!instructor) return res.status(404).json({ error: 'Instructor not found' });

  const student = req.body;
  student.id = student.id || ('s_' + Date.now().toString(36));
  student.bookingDate = student.bookingDate || new Date().toISOString();
  student.duration = student.duration || '3 months';
  student.didAttend = false;
  student.attendance = [];

  // calculate expected contract end date
  const start = new Date(student.bookingDate);
  const months = student.duration.startsWith('6') ? 6 : 3;
  const endDate = new Date(start.setMonth(start.getMonth() + months));
  student.expectedAt = endDate.toISOString();

  instructor.students.push(student);
  writeDb(db);
  res.json(student);
});

// ---------------- Report Route ----------------
app.get('/api/instructors/:id/report', adminAuth, (req, res) => {
  const db = readDb();
  const instructor = db.instructors.find(i => i.id === req.params.id);
  if (!instructor) return res.status(404).json({ error: 'Instructor not found' });

  const range = req.query.range || 'week';
  const now = new Date();
  const start = new Date();

  if (range === '2weeks') start.setDate(now.getDate() - 14);
  else if (range === 'month') start.setMonth(now.getMonth() - 1);
  else if (range === '2months') start.setMonth(now.getMonth() - 2);
  else start.setDate(now.getDate() - 7);

  const records = [...instructor.students, ...(instructor.history || [])]
    .filter(s => s.bookingDate && new Date(s.bookingDate) >= start);

  res.json({ instructor: instructor.name, range, records });
});

// ---------------- Background cleanup ----------------
setInterval(() => {
  const db = readDb();
  const now = new Date();

  db.instructors.forEach(instructor => {
    const remaining = [];
    instructor.students.forEach(s => {
      if (s.expectedAt && new Date(s.expectedAt) < now && !s.didAttend) {
        instructor.history.push({ ...s });
      } else {
        remaining.push(s);
      }
    });
    instructor.students = remaining;
  });

  writeDb(db);
}, 60000); // every 1 min

// ---------------- Start server ----------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
         