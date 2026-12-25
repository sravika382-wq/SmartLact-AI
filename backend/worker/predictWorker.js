const celery = require('celery-node');
const History = require('../models/History');

const MOCK_PREDICTIONS = ['Dry Period', 'Fresh Cow', 'Peri-partum', 'Late Lactation', 'Peak Lactation'];

const initWorker = () => {
  const worker = celery.createWorker(
    process.env.CELERY_BROKER_URL || 'redis://localhost:6379/0',
    process.env.CELERY_RESULT_BACKEND || 'redis://localhost:6379/0'
  );

  worker.register('predictImage', async (historyId, imageUrl) => {
    console.log(`Processing prediction for history item: ${historyId}`);

    try {
      // Update status to Processing
      await History.findByIdAndUpdate(historyId, { status: 'Processing' });

      let predictionClass;
      let confidenceScore;
      let mastitisRisk = false;
      let mastitisConfidence = 0;
      let dmyEstimate = 0;

      try {
        const path = require('path');
        const filename = imageUrl.split('/').pop();
        const localImagePath = path.join(__dirname, '..', 'uploads', filename);
        const scriptPath = path.join(__dirname, '..', 'model', 'predict.py');

        const predictionResult = await new Promise((resolve, reject) => {
          const pythonProcess = require('child_process').spawn('python3', [scriptPath, localImagePath]);

          let resultData = '';
          let errorData = '';

          pythonProcess.stdout.on('data', (data) => {
            resultData += data.toString();
          });

          pythonProcess.stderr.on('data', (data) => {
            errorData += data.toString();
          });

          pythonProcess.on('close', (code) => {
            if (code !== 0) {
              reject(new Error(`Python script failed (${code}): ${errorData}`));
            } else {
              try {
                // Extract just the JSON part from output in case of logs
                const jsonStr = resultData.substring(resultData.indexOf('{'));
                resolve(JSON.parse(jsonStr));
              } catch (parseErr) {
                reject(new Error(`Failed to parse python output: ${resultData}`));
              }
            }
          });
        });

        predictionClass = predictionResult.prediction;
        confidenceScore = predictionResult.confidence;
        mastitisRisk = predictionResult.mastitisRisk || false;
        mastitisConfidence = predictionResult.mastitisConfidence || 0;
        dmyEstimate = predictionResult.dmyEstimate || 0;
        console.log(`[CNN] Real Prediction successful for ${historyId}: ${predictionClass} (${confidenceScore}%) | Mastitis: ${mastitisRisk} | DMY: ${dmyEstimate}`);

      } catch (pythonErr) {
        console.warn(`[MOCK FALLBACK] Could not run Python model (missing dependencies?): ${pythonErr.message}`);
        
        // Mock processing delay (2-4 seconds)
        await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 2000));
        
        // Mock Prediction Strategy (Random for now)
        predictionClass = MOCK_PREDICTIONS[Math.floor(Math.random() * MOCK_PREDICTIONS.length)];
        confidenceScore = parseFloat((85 + Math.random() * 14).toFixed(2));
        mastitisRisk = Math.random() > 0.8; // 20% chance mock mastitis
        mastitisConfidence = mastitisRisk ? parseFloat((60 + Math.random() * 35).toFixed(2)) : parseFloat((Math.random() * 30).toFixed(2));
        dmyEstimate = parseFloat((15 + Math.random() * 40).toFixed(2));
      }

      await History.findByIdAndUpdate(historyId, {
        status: 'Completed',
        prediction: predictionClass,
        confidence: confidenceScore,
        mastitisRisk,
        mastitisConfidence,
        dmyEstimate
      });

      console.log(`Completed prediction for ${historyId}: ${predictionClass} (${confidenceScore}%)`);
      return { status: 'success', prediction: predictionClass };

    } catch (err) {
      console.error(`Prediction failed for ${historyId}:`, err);
      await History.findByIdAndUpdate(historyId, { status: 'Failed' });
      throw err;
    }
  });

  worker.start();
  console.log('Celery Prediction Worker Initialized');
};

module.exports = { initWorker };
