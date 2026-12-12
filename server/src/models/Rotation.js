const mongoose = require('mongoose');

const rotationSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, unique: true },
    type: { type: String, enum: ['daily', 'weekly'], required: true },
    startAt: { type: Date, required: true },
    memberOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Rotation', rotationSchema);
