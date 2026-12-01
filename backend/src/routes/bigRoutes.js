const express = require('express');
const { authenticate, isAdmin, canPledgeEd } = require('../middleware/auth');
const { editLimiter, lookupLimiter } = require('../middleware/rateLimit');
const { requireFeature } = require('../utils/features');
const { clearTreeCache } = require('../utils/lineageTree');
const big = require('../controllers/bigController');

const router = express.Router();

const notPledge = (req, res, next) =>
  req.user?.role === 'pledge' ? res.status(404).json({ error: true, message: 'Not found.' }) : next();

const limitChanges = (req, res, next) => (req.method === 'GET' ? next() : editLimiter(req, res, next));

const refreshTree = (req, res, next) => {
  if (req.method !== 'GET') res.on('finish', clearTreeCache);
  next();
};

router.use(authenticate, notPledge, requireFeature('familyTree', 'Not found.'), limitChanges, refreshTree);

router.get('/candidates', lookupLimiter, big.candidates);
router.get('/me', big.mine);
router.put('/me', big.setMine);
router.post('/requests/:id/confirm', big.respond(true));
router.post('/requests/:id/decline', big.respond(false));

router.get('/pledges', canPledgeEd, big.pledgeBigs);
router.put('/pledges', canPledgeEd, big.assignPledgeBigs);

router.get('/queue', isAdmin, big.queue);
router.post('/queue/lineage/:id/approve', isAdmin, big.approveLineage);
router.post('/queue/lineage/:id/reject', isAdmin, big.rejectLineage);
router.post('/queue/users/:id/confirm', isAdmin, big.decideUser(true));
router.post('/queue/users/:id/reject', isAdmin, big.decideUser(false));
router.put('/users/:id', isAdmin, big.setFor('user'));
router.put('/alumni/:id', isAdmin, big.setFor('alumni'));
router.post('/lineage', isAdmin, big.createLineage);
router.patch('/lineage/:id', isAdmin, big.updateLineage);
router.put('/settings', isAdmin, big.updateSettings);

module.exports = router;
