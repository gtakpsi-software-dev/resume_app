const { Feature, User } = require('../models');
const { AUDIENCES } = require('../models/Feature');
const { FEATURES, BY_KEY, effectiveFeatures, clearFeatureCache, loadAudiences } = require('../utils/features');

const settings = async () => {
  const audiences = await loadAudiences();
  const saved = await Feature.find({ key: { $in: [...BY_KEY.keys()] } }).lean();
  const byKey = new Map(saved.map((f) => [f.key, f]));
  const editorIds = saved.map((f) => f.updatedBy).filter(Boolean);
  const editors = new Map(
    (await User.find({ _id: { $in: editorIds } }).select('firstName lastName').lean()).map((u) => [String(u._id), `${u.firstName} ${u.lastName}`])
  );
  return FEATURES.map((f) => {
    const row = byKey.get(f.key);
    return {
      key: f.key,
      label: f.label,
      description: f.description,
      audience: audiences.get(f.key),
      defaultAudience: f.audience,
      updatedAt: row?.updatedAt || null,
      updatedBy: row?.updatedBy ? editors.get(String(row.updatedBy)) || null : null,
    };
  });
};

const getFeatures = async (req, res) => {
  try {
    const data = { features: await effectiveFeatures(req.user) };
    if (req.user.isOwner) data.settings = await settings();
    res.status(200).json({ error: false, data });
  } catch (error) {
    console.error('Load features error:', error);
    res.status(500).json({ error: true, message: 'Error loading features.' });
  }
};

const updateFeature = async (req, res) => {
  try {
    const { key } = req.params;
    if (!BY_KEY.has(key)) return res.status(404).json({ error: true, message: 'Unknown feature.' });
    const { audience } = req.body;
    if (typeof audience !== 'string' || !AUDIENCES.includes(audience)) {
      return res.status(400).json({ error: true, message: 'Choose off, admins only, or everyone.' });
    }
    await Feature.findOneAndUpdate({ key }, { $set: { audience, updatedBy: req.user.id } }, { upsert: true });
    clearFeatureCache();
    res.status(200).json({ error: false, data: { settings: await settings(), features: await effectiveFeatures(req.user) } });
  } catch (error) {
    console.error('Update feature error:', error);
    res.status(500).json({ error: true, message: 'Error saving that change.' });
  }
};

module.exports = { getFeatures, updateFeature };
