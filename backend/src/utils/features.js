const { Feature } = require('../models');

const FEATURES = [
  {
    key: 'familyTree',
    label: 'Family tree',
    description: 'Bigs and littles on profiles and the family tree on Brothers. Pledges never see it.',
    audience: 'admins',
  },
  {
    key: 'aiSummaries',
    label: 'AI summaries',
    description: 'Weekly AI summaries of 1:1 feedback for pledges and pledge eds.',
    audience: 'everyone',
  },
  {
    key: 'alumniUpdateLinks',
    label: 'Alumni update links',
    description: 'The public alumni update form and making new shared or personal links.',
    audience: 'everyone',
  },
  {
    key: 'signups',
    label: 'New sign-ups',
    description: 'Claiming an account with an emailed code. Signing in and password resets keep working.',
    audience: 'everyone',
  },
  {
    key: 'semanticSearch',
    label: 'Meaning-based search',
    description: 'Search by meaning on Brothers and Alumni. Off falls back to keyword search.',
    audience: 'everyone',
  },
];

const BY_KEY = new Map(FEATURES.map((f) => [f.key, f]));
const CACHE_MS = 30 * 1000;

let cache = null;

const loadAudiences = async () => {
  if (cache && cache.expires > Date.now()) return cache.audiences;
  const saved = await Feature.find({ key: { $in: [...BY_KEY.keys()] } }).lean();
  const audiences = new Map(FEATURES.map((f) => [f.key, f.audience]));
  saved.forEach((f) => audiences.set(f.key, f.audience));
  cache = { audiences, expires: Date.now() + CACHE_MS };
  return audiences;
};

const clearFeatureCache = () => {
  cache = null;
};

const allows = (audience, user) => audience === 'everyone' || (audience === 'admins' && user?.role === 'admin');

const isEnabled = async (key, user) => {
  if (!BY_KEY.has(key)) throw new Error(`Unknown feature: ${key}`);
  return allows((await loadAudiences()).get(key), user);
};

const effectiveFeatures = async (user) => {
  const audiences = await loadAudiences();
  return Object.fromEntries(FEATURES.map((f) => [f.key, allows(audiences.get(f.key), user)]));
};

const requireFeature = (key, message = 'This feature is turned off right now.') => async (req, res, next) => {
  try {
    if (await isEnabled(key, req.user)) return next();
    return res.status(404).json({ error: true, message });
  } catch (error) {
    return next(error);
  }
};

module.exports = { FEATURES, BY_KEY, isEnabled, effectiveFeatures, requireFeature, clearFeatureCache, loadAudiences };
