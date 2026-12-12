const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['triggered', 'acknowledged', 'resolved'], required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    idempotencyKey: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    status: {
      type: String,
      enum: ['triggered', 'acknowledged', 'resolved'],
      default: 'triggered',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    events: { type: [eventSchema], default: [] },
    firedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

incidentSchema.index({ teamId: 1, idempotencyKey: 1 }, { unique: true });
incidentSchema.index({ teamId: 1, status: 1, firedAt: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
