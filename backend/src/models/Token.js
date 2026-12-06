const mongoose = require('mongoose');
const { TOKEN_STATUS, ACTIVE_TOKEN_STATUSES } = require('../utils/constants');

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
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
    status: {
      type: String,
      enum: Object.values(TOKEN_STATUS),
      default: TOKEN_STATUS.WAITING,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    lastActionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Fast queue ordering and history lookup per department and date
tokenSchema.index({ department: 1, serviceDate: 1, status: 1, sequenceNumber: 1 });
tokenSchema.index({ user: 1, serviceDate: 1, createdAt: -1 });

// Guarantees unique token sequence per department per day
tokenSchema.index(
  { department: 1, serviceDate: 1, sequenceNumber: 1 },
  { unique: true }
);

// Keeps isActive synchronized with token status before save
tokenSchema.pre('save', function syncIsActive(next) {
  this.isActive = ACTIVE_TOKEN_STATUSES.includes(this.status);
  next();
});

// Prevents duplicate active tokens for the same user, department, and service date
tokenSchema.index(
  { user: 1, department: 1, serviceDate: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isActive: true,
    },
  }
);

module.exports = mongoose.model('Token', tokenSchema);
