const mongoose = require('mongoose');

const levelSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['primary', 'secondary', 'manager'], required: true },
    timeoutMin: { type: Number, required: true },
  },
  { _id: false }
);

const escalationPolicySchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    version: { type: Number, required: true },
    levels: { type: [levelSchema], required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EscalationPolicy', escalationPolicySchema);
