const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['triggered', 'assigned', 'escalated', 'acknowledged', 'resolved', 'note'], required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, required: true },
    note: { type: String, default: null },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    policyId: { type: mongoose.Schema.Types.ObjectId, ref: 'EscalationPolicy', default: null },
    idempotencyKey: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    title: { type: String, default: undefined },
    metadata: { type: mongoose.Schema.Types.Mixed, default: undefined },
    source: { type: String, enum: ['sandbox', 'api'], default: undefined },
    status: {
      type: String,
      enum: ['triggered', 'acknowledged', 'resolved'],
      default: 'triggered',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    level: { type: Number, required: true, default: 0 },
    escalateAt: { type: Date, default: null },
    pagedMemberIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
    escalationTargets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null }],
    events: { type: [eventSchema], default: [] },
    firedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

incidentSchema.index({ teamId: 1, idempotencyKey: 1 }, { unique: true });
incidentSchema.index({ teamId: 1, status: 1, firedAt: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
