const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  historyItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'History',
    required: false
  },
  message: {
    type: String,
    required: true
  },
  attachments: [{
    type: String
  }],
  replies: [{
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    message: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  status: {
    type: String,
    enum: ['Pending', 'Replied'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('Feedback', FeedbackSchema);
