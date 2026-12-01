const crypto = require('crypto');
const { Alumni } = require('../models');
const { generateEmbeddings } = require('./voyageService');
const { classLabel } = require('./alumniSearch');

const BATCH_SIZE = 128;
const RATE_LIMITED = 429;
const MAX_RETRIES = 3;
const RETRY_WAIT_MS = 21000;
const QUERY_CACHE_SIZE = 200;
const QUERY_CACHE_TTL_MS = 10 * 60 * 1000;
const QUERY_TIMEOUT_MS = 2500;
const TEXT_FIELDS = 'name altName status position company industry major chapterRoles city region graduation pledgeClass updatedAt embeddingKey';

const isEnabled = () => Boolean(process.env.VOYAGE_API_KEY);

const embeddingText = (a) => {
  const role = [a.position, a.company].filter(Boolean).join(' at ');
  return [
    a.name,
    a.altName && `Also goes by ${a.altName}`,
    role,
    a.industry && `Industry: ${a.industry}`,
    a.major && `Major: ${a.major}`,
    a.chapterRoles && `Chapter roles: ${a.chapterRoles}`,
    [a.city, a.region].filter(Boolean).join(', ') && `Location: ${[a.city, a.region].filter(Boolean).join(', ')}`,
    classLabel(a),
    a.status === 'retired' && 'Retired',
  ]
    .filter(Boolean)
    .join('. ');
};

const embeddingKey = (text) =>
  crypto.createHash('sha256').update(`${process.env.VOYAGE_MODEL || 'voyage-3'}\n${text}`).digest('hex');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const embedTexts = async (texts, attempt = 0) => {
  try {
    return await generateEmbeddings(texts);
  } catch (error) {
    if (error.response?.status !== RATE_LIMITED || attempt >= MAX_RETRIES) throw error;
    await wait(RETRY_WAIT_MS);
    return embedTexts(texts, attempt + 1);
  }
};

const stale = (alumni) =>
  alumni
    .map((a) => {
      const text = embeddingText(a);
      return { alum: a, text, key: embeddingKey(text) };
    })
    .filter(({ alum, key }) => alum.embeddingKey !== key);

const saveEmbeddings = (items, vectors) =>
  Alumni.bulkWrite(
    items.map(({ alum, key }, i) => ({
      updateOne: {
        filter: { _id: alum._id, updatedAt: alum.updatedAt },
        update: { $set: { embedding: vectors[i], embeddingKey: key, embeddedAt: new Date() } },
        timestamps: false,
      },
    })),
    { ordered: false, timestamps: false }
  );

const embedAlumni = async (alumni) => {
  const todo = stale(alumni);
  let embedded = 0;
  for (let i = 0; i < todo.length; i += BATCH_SIZE) {
    const batch = todo.slice(i, i + BATCH_SIZE);
    const vectors = await embedTexts(batch.map((item) => item.text));
    if (!vectors || vectors.length !== batch.length) throw new Error('Voyage returned no embeddings.');
    const result = await saveEmbeddings(batch, vectors);
    embedded += result.modifiedCount;
  }
  return { checked: alumni.length, stale: todo.length, embedded };
};

const embedMissing = async () => {
  if (!isEnabled()) return null;
  const alumni = await Alumni.find().select(TEXT_FIELDS).lean();
  return embedAlumni(alumni);
};

const refreshAlumEmbedding = (id) => {
  if (!isEnabled() || !id) return;
  Alumni.find({ _id: id })
    .select(TEXT_FIELDS)
    .lean()
    .then(embedAlumni)
    .catch((error) => console.error('Alum embedding error:', error.message));
};

const queryCache = new Map();

const withTimeout = (promise) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), QUERY_TIMEOUT_MS).unref())]);

const queryEmbedding = async (q) => {
  if (!isEnabled()) return null;
  const key = q.toLowerCase();
  const cached = queryCache.get(key);
  if (cached && Date.now() - cached.at < QUERY_CACHE_TTL_MS) return cached.vector;
  try {
    const [vector] = (await withTimeout(generateEmbeddings(q))) || [];
    if (!vector) return null;
    queryCache.delete(key);
    queryCache.set(key, { vector, at: Date.now() });
    if (queryCache.size > QUERY_CACHE_SIZE) queryCache.delete(queryCache.keys().next().value);
    return vector;
  } catch {
    return null;
  }
};

module.exports = { embeddingText, embedMissing, refreshAlumEmbedding, queryEmbedding, isEnabled };
