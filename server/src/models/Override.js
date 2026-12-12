const mongoose = require('mongoose');

const overrideSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    from: { type: Date, required: true },
    to: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return this.from == null || value > this.from;
        },
        message: 'to must be after from',
      },
    },
    kind: { type: String, enum: ['leave', 'swap'], required: true },
  },
  { timestamps: true }
);

overrideSchema.index({ teamId: 1, from: 1, to: 1 });

module.exports = mongoose.model('Override', overrideSchema);
