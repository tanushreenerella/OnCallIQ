const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    skills: { type: [String], default: [] },
    timezone: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Member', memberSchema);
