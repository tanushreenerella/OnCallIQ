const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    ownerTeamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    requiredSkill: { type: String, required: true },
    dependsOn: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    runbook: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);
