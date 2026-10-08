const mongoose = require('mongoose');

const VALID_STATUSES = [
  'Applied',
  'Under Review',
  'Interview',
  'Offer',
  'Rejected',
];

const applicationSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: 120,
    },
    role: {
      type: String,
      required: [true, 'Role title is required'],
      trim: true,
      maxlength: 140,
    },
    status: {
      type: String,
      enum: VALID_STATUSES,
      default: 'Applied',
    },
    appliedDate: {
      type: String,
      required: [true, 'Applied date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Applied date must be YYYY-MM-DD'],
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true }
);

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, VALID_STATUSES };
