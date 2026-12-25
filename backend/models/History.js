const mongoose = require('mongoose');

const HistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  imageUrl: {
    type: String,
    required: true
  },
  prediction: {
    type: String,
    default: 'Pending'
  },
  confidence: {
    type: Number,
    default: 0
  },
  mastitisRisk: {
    type: Boolean,
    default: false
  },
  mastitisConfidence: {
    type: Number,
    default: 0
  },
  dmyEstimate: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['Pending', 'Processing', 'Completed', 'Failed'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('History', HistorySchema);
