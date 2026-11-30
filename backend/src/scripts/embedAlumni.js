const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');
const { embedMissing, isEnabled } = require('../utils/alumniEmbedding');

const run = async () => {
  if (!isEnabled()) throw new Error('Set VOYAGE_API_KEY to embed alumni for search.');
  await connectDB();
  const { checked, stale, embedded } = await embedMissing();
  console.log(`Alumni checked: ${checked}, needed embedding: ${stale}, embedded: ${embedded}`);
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
