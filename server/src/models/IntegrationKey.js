const mongoose = require('mongoose');

const integrationKeySchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    environment: { type: String, enum: ['sandbox', 'production'], required: true },
    keyHash: { type: String, required: true, unique: true, select: false },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

integrationKeySchema.index({ teamId: 1, createdAt: -1 });

module.exports = mongoose.model('IntegrationKey', integrationKeySchema);
