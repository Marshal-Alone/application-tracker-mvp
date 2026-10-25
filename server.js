require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Application, VALID_STATUSES } = require('./models/Application');

const app = express();
const PORT = process.env.PORT || 3001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/application_tracker';

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/dashboard', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

let connectPromise = null;
function ensureDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connectPromise) {
    connectPromise = mongoose.connect(MONGODB_URI).catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  return connectPromise;
}

app.use('/api', async (req, res, next) => {
  try {
    await ensureDB();
    next();
  } catch (err) {
    res.status(503).json({ success: false, error: 'Database connection failed' });
  }
});

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET all applications (with optional ?search= and ?status= filters)
app.get('/api/applications', async (req, res) => {
  try {
    const filter = {};
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { company: pattern },
        { role: pattern },
        { location: pattern },
        { notes: pattern },
      ];
    }

    const applications = await Application.find(filter)
      .sort({ appliedDate: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, applications });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch applications' });
  }
});

// POST create a new application
app.post('/api/applications', async (req, res) => {
  try {
    const { company, role, status, appliedDate, location, notes } = req.body;
    if (!company || !role || !appliedDate) {
      return res.status(400).json({
        success: false,
        error: 'Company, role, and appliedDate are required.',
      });
    }

    const application = await Application.create({
      company: String(company).trim(),
      role: String(role).trim(),
      status: VALID_STATUSES.includes(status) ? status : 'Applied',
      appliedDate: String(appliedDate).trim(),
      location: location ? String(location).trim() : '',
      notes: notes ? String(notes).trim() : '',
    });

    res.status(201).json({ success: true, application });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message || 'Failed to create application' });
  }
});

// PUT update an application
app.put('/api/applications/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid application ID' });
    }

    const allowed = ['company', 'role', 'status', 'appliedDate', 'location', 'notes'];
    const updates = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        updates[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
      }
    }

    const application = await Application.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    if (!application) {
      return res.status(404).json({ success: false, error: 'Application not found' });
    }
    res.json({ success: true, application });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message || 'Failed to update application' });
  }
});

// DELETE an application
app.delete('/api/applications/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid application ID' });
    }

    const deleted = await Application.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Application not found' });
    }
    res.json({ success: true, message: 'Application deleted' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete application' });
  }
});

if (!process.env.VERCEL) {
  ensureDB()
    .then(() => {
      console.log('Connected to MongoDB');
      app.listen(PORT, () => {
        console.log(`ApplicationTracker running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err);
      process.exit(1);
    });
}

module.exports = app;
