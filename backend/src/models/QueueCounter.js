const mongoose = require('mongoose');

const queueCounterSchema = new mongoose.Schema(
  {
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    serviceDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'serviceDate must be YYYY-MM-DD'],
    },
    lastSequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

queueCounterSchema.index({ department: 1, serviceDate: 1 }, { unique: true });

module.exports = mongoose.model('QueueCounter', queueCounterSchema);
