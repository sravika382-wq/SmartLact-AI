const History = require('../models/History');

const getHistory = async (req, res) => {
  try {
    const { date, prediction } = req.query; // optional filters
    
    let query = { user: req.user.id };

    if (date) {
      const startOfDay = new Date(date);
      const endOfDay = new Date(date);
      endOfDay.setDate(endOfDay.getDate() + 1);

      query.createdAt = {
        $gte: startOfDay,
        $lt: endOfDay
      };
    }

    if (prediction && prediction !== 'All') {
      query.prediction = prediction;
    }

    const history = await History.find(query).sort({ createdAt: -1 });
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch history' });
  }
};

const getStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const allRecords = await History.find({ user: userId }).sort({ createdAt: -1 });

    const totalScans = allRecords.length;
    const completed = allRecords.filter(r => r.status === 'Completed');

    // Class distribution
    const distribution = {};
    completed.forEach(r => {
      distribution[r.prediction] = (distribution[r.prediction] || 0) + 1;
    });

    // Average confidence
    const confidences = completed.map(r => r.confidence).filter(c => c != null);
    const avgConfidence = confidences.length > 0
      ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length * 10) / 10
      : 0;

    // Recent 5
    const recent = allRecords.slice(0, 5).map(r => ({
      _id: r._id,
      prediction: r.prediction,
      confidence: r.confidence,
      status: r.status,
      createdAt: r.createdAt
    }));

    // Weekly count (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weeklyScans = allRecords.filter(r => new Date(r.createdAt) >= weekAgo).length;

    res.json({
      totalScans,
      completedScans: completed.length,
      avgConfidence,
      distribution,
      recent,
      weeklyScans,
      modelAccuracy: 80
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch stats' });
  }
};

const deleteHistory = async (req, res) => {
  try {
    console.log(`Delete request for ID: ${req.params.id} from User: ${req.user.id}`);
    const record = await History.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    
    if (!record) {
      console.log(`Failed to find record ${req.params.id} for user ${req.user.id}`);
      return res.status(404).json({ message: 'Record not found or unauthorized' });
    }

    console.log(`Successfully deleted record: ${req.params.id}`);
    res.json({ message: 'History record deleted successfully' });
  } catch (err) {
    console.error('Delete History Error:', err);
    res.status(500).json({ message: 'Failed to delete history', error: err.message });
  }
};

module.exports = { getHistory, getStats, deleteHistory };
