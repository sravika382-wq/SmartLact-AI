const mongoose = require('mongoose');
const History = require('./models/History');
require('dotenv').config();

const fixDb = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/dairysonogram');
    console.log('Connected to DB');

    const histories = await History.find({});
    let updatedCount = 0;

    for (let h of histories) {
      if (h.prediction && h.prediction.toLowerCase().includes('stage')) {
        const newPred = h.prediction.replace(/ stage/i, '').replace(/stage /i, '');
        h.prediction = newPred;
        await h.save();
        updatedCount++;
      }
    }

    console.log(`Updated ${updatedCount} records by removing the word "stage".`);
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
};

fixDb();
