const { Company, Keyword } = require('../models');
const { uploadFile, deleteFile } = require('./gridfs');
const { parseResume } = require('./resumeParser');
const { generateEmbeddings } = require('./voyageService');

const caseInsensitive = { locale: 'en', strength: 2 };
const MAX_TAGS = 100;

const findOrCreateByName = async (Model, names) => {
  const docs = [];
  for (const raw of names || []) {
    const name = String(raw).trim();
    if (!name) continue;
    try {
      docs.push(await Model.findOneAndUpdate({ name }, { $setOnInsert: { name } }, { upsert: true, new: true, collation: caseInsensitive }));
    } catch (error) {
      if (error.code !== 11000) throw error;
      docs.push(await Model.findOne({ name }).collation(caseInsensitive));
    }
  }
  return docs;
};

const findOrCreateCompanies = (names) => findOrCreateByName(Company, names);
const findOrCreateKeywords = (names) => findOrCreateByName(Keyword, names);

const isPdf = (buffer) => Boolean(buffer?.length) && buffer.subarray(0, 4).toString() === '%PDF';

const tags = (list) => [...new Set((list || []).map((item) => String(item).trim()).filter(Boolean))].slice(0, MAX_TAGS);

const embed = async (text) => {
  if (!text?.trim()) return [];
  try {
    const [embedding] = (await generateEmbeddings(text)) || [];
    return embedding || [];
  } catch (error) {
    console.error('Resume embedding failed:', error.message);
    return [];
  }
};

const ingestPdf = async (file) => {
  const baseName = (file.originalname || '').replace(/\.[^/.]+$/, '') || `resume_${Date.now()}`;
  const parsed = await parseResume(file.buffer, baseName);
  const safeName = `${baseName.replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`;
  const { fileId } = await uploadFile(file.buffer, safeName, 'application/pdf');

  try {
    const [companies, keywords] = await Promise.all([
      findOrCreateCompanies(tags(parsed.companies)),
      findOrCreateKeywords(tags(parsed.keywords)),
    ]);
    return {
      fileId,
      parsed,
      companies: companies.map((c) => c._id),
      keywords: keywords.map((k) => k._id),
      rawText: parsed.rawText || '',
      embedding: await embed(parsed.rawText),
    };
  } catch (error) {
    await deleteFile(fileId).catch((cleanupError) => console.error('Could not remove uploaded resume file:', cleanupError));
    throw error;
  }
};

module.exports = { ingestPdf, isPdf, findOrCreateCompanies, findOrCreateKeywords };
