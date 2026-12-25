const History = require('../models/History');
const celery = require('celery-node');

// Initialize Celery Client
const client = celery.createClient(
  process.env.CELERY_BROKER_URL || 'redis://localhost:6379/0',
  process.env.CELERY_RESULT_BACKEND || 'redis://localhost:6379/0'
);
const predictTask = client.createTask('predictImage');

const uploadImage = async (req, res) => {
  console.log(`Upload request received: ${req.files?.length || 0} files. User: ${req.user?.id}`);
  
  try {
    if (!req.files || req.files.length === 0) {
      console.log('No files found in request');
      return res.status(400).json({ message: 'No images provided' });
    }

    const results = [];
    for (const file of req.files) {
      console.log(`Processing file: ${file.originalname} -> ${file.filename}`);
      const protocol = req.protocol === 'https' ? 'https' : 'http';
      const host = req.get('host');
      const imageUrl = `${protocol}://${host}/uploads/${file.filename}`;

      const historyItem = new History({
        user: req.user.id,
        imageUrl: imageUrl,
        status: 'Pending'
      });
      
      try {
        await historyItem.save();
        console.log(`History saved: ${historyItem._id}`);
      } catch (dbErr) {
        console.error('Database save failed:', dbErr);
        throw dbErr;
      }

      // Add job to Celery queue with safety check
      try {
        if (predictTask && typeof predictTask.applyAsync === 'function') {
          predictTask.applyAsync([historyItem._id.toString(), imageUrl]);
          console.log(`Task queued for ${historyItem._id}`);
        } else {
          console.warn('Celery task not properly initialized, upload continuing as Pending');
        }
      } catch (queueErr) {
        console.error('Queue task failed (upload still successful):', queueErr.message);
        // We let the upload succeed but stay as 'Pending' if worker is down
      }
      
      results.push(historyItem._id);
    }

    res.status(200).json({ 
      message: `${req.files.length} images uploaded and queued for prediction`, 
      historyIds: results 
    });
  } catch (err) {
    console.error('GLOBAL UPLOAD ERROR:', err);
    res.status(500).json({ message: 'Error uploading images', error: err.message });
  }
};

module.exports = { uploadImage };
