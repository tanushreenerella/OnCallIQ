const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    memberIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Team', teamSchema);
