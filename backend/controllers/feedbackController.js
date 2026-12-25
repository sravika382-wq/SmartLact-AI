const Feedback = require('../models/Feedback');
const path = require('path');

const submitFeedback = async (req, res) => {
  try {
    const { message, historyItemId } = req.body;
    const attachments = [];

    if (req.files && req.files.length > 0) {
      const protocol = req.protocol === 'https' ? 'https' : 'http';
      const host = req.get('host');
      req.files.forEach(file => {
        attachments.push(`${protocol}://${host}/uploads/${file.filename}`);
      });
    }

    const feedback = new Feedback({
      user: req.user.id,
      historyItem: historyItemId || null,
      message,
      attachments
    });

    await feedback.save();
    res.status(201).json({ message: 'Feedback submitted successfully', feedback });
  } catch (err) {
    res.status(500).json({ message: 'Error submitting feedback', error: err.message });
  }
};

const getUserFeedbacks = async (req, res) => {
  try {
    const feedbacks = await Feedback.find({ user: req.user.id })
      .populate('historyItem')
      .populate('replies.admin', 'name email')
      .sort({ createdAt: -1 });
    res.status(200).json(feedbacks);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching feedbacks', error: err.message });
  }
};

const getAllFeedbacks = async (req, res) => {
  try {
    const feedbacks = await Feedback.find()
      .populate('user', 'name email')
      .populate('historyItem')
      .populate('replies.admin', 'name email')
      .sort({ createdAt: -1 });
    res.status(200).json(feedbacks);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching all feedbacks', error: err.message });
  }
};

const replyToFeedback = async (req, res) => {
  try {
    const { feedbackId, message } = req.body;
    const feedback = await Feedback.findById(feedbackId);

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    feedback.replies.push({
      admin: req.user.id,
      message
    });
    feedback.status = 'Replied';

    await feedback.save();
    res.status(200).json({ message: 'Reply sent successfully', feedback });
  } catch (err) {
    res.status(500).json({ message: 'Error replying to feedback', error: err.message });
  }
};

module.exports = {
  submitFeedback,
  getUserFeedbacks,
  getAllFeedbacks,
  replyToFeedback
};
