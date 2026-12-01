const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');

const INDEX_NAME = 'vector_index';
const DIMENSIONS = Number(process.env.VOYAGE_DIMENSIONS || 1024);

const run = async () => {
  await connectDB();
  const db = mongoose.connection.db;
  if (!(await db.listCollections({ name: 'resumes' }).hasNext())) await db.createCollection('resumes');
  const resumes = db.collection('resumes');
  const existing = await resumes.listSearchIndexes(INDEX_NAME).toArray();
  if (existing.length) {
    console.log(`${INDEX_NAME} already exists (${existing[0].status}).`);
    return;
  }
  await resumes.createSearchIndex({
    name: INDEX_NAME,
    type: 'vectorSearch',
    definition: { fields: [{ type: 'vector', path: 'embedding', numDimensions: DIMENSIONS, similarity: 'cosine' }] },
  });
  console.log(`Created ${INDEX_NAME} on resumes.embedding (${DIMENSIONS} dimensions). It takes a minute to become ready.`);
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
