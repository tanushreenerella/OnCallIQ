const mongoose = require('mongoose');

const overrideSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    kind: { type: String, enum: ['leave', 'swap'], required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Override', overrideSchema);
