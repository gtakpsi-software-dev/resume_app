const express = require('express');
const mongoose = require('mongoose');
const { authenticate } = require('../middleware/auth');
const { lookupLimiter } = require('../middleware/rateLimit');
const { requireFeature } = require('../utils/features');
const { treeFor, lineageFor } = require('../utils/lineageTree');
const { BIG_KINDS } = require('../models/bigRef');
const { alumCard } = require('../controllers/alumniController');

const router = express.Router();

const notPledge = (req, res, next) =>
  req.user?.role === 'pledge' ? res.status(404).json({ error: true, message: 'Not found.' }) : next();

router.use(authenticate, notPledge, requireFeature('familyTree', 'Not found.'));

router.get('/tree', lookupLimiter, async (req, res) => {
  try {
    res.status(200).json({ error: false, data: await treeFor(req.user) });
  } catch (error) {
    console.error('Load family tree error:', error);
    res.status(500).json({ error: true, message: 'Error loading the family tree.' });
  }
});

router.get('/person/:kind/:id', lookupLimiter, async (req, res) => {
  const { kind, id } = req.params;
  if (!BIG_KINDS.includes(kind) || !mongoose.isObjectIdOrHexString(id)) {
    return res.status(404).json({ error: true, message: 'Not found.' });
  }
  try {
    const data = await lineageFor(req.user, kind, id);
    if (!data) return res.status(404).json({ error: true, message: 'Not found.' });
    res.status(200).json({ error: false, data });
  } catch (error) {
    console.error('Load lineage error:', error);
    res.status(500).json({ error: true, message: 'Error loading lineage.' });
  }
});

router.get('/alumni/:id', lookupLimiter, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ error: true, message: 'Not found.' });
  try {
    const data = await alumCard(req.user, req.params.id);
    if (!data) return res.status(404).json({ error: true, message: 'Not found.' });
    res.status(200).json({ error: false, data });
  } catch (error) {
    console.error('Load alum card error:', error);
    res.status(500).json({ error: true, message: 'Error loading that alum.' });
  }
});

module.exports = router;
