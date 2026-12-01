const express = require('express');
const { requireFeature } = require('../utils/features');
const { listAlumni } = require('../controllers/alumniController');
const {
  getAlum,
  createAlum,
  updateAlum,
  archiveAlum,
  restoreAlum,
  alumHistory,
  exportAlumni,
} = require('../controllers/alumniEditController');
const {
  listLinks,
  createLink,
  revokeLink,
  listSubmissions,
  approveSubmission,
  rejectSubmission,
  rejectLinkPending,
} = require('../controllers/alumniReviewController');
const { listRounds, createRound, closeRound } = require('../controllers/alumniRoundController');
const { getQueue, claimAlumni, releaseAlumni, verifyAlum } = require('../controllers/alumniVerifyController');
const { authenticate, canEditAlumni } = require('../middleware/auth');
const { searchLimiter, editLimiter, exportLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const linksOn = requireFeature('alumniUpdateLinks', 'Update links are turned off right now.');

const limitChanges = (req, res, next) => (req.method === 'GET' ? next() : editLimiter(req, res, next));

router.use(authenticate);

router.get('/', searchLimiter, listAlumni);

router.use(canEditAlumni, limitChanges);

router.get('/export', exportLimiter, exportAlumni);
router.get('/verify', getQueue);
router.post('/verify/claim', claimAlumni);
router.post('/verify/release', releaseAlumni);
router.get('/links', listLinks);
router.post('/links', linksOn, createLink);
router.post('/links/:id/revoke', revokeLink);
router.post('/links/:id/reject-pending', rejectLinkPending);
router.get('/rounds', listRounds);
router.post('/rounds', linksOn, createRound);
router.post('/rounds/:id/close', closeRound);
router.get('/submissions', listSubmissions);
router.post('/submissions/:id/approve', approveSubmission);
router.post('/submissions/:id/reject', rejectSubmission);
router.post('/', createAlum);
router.get('/:id', getAlum);
router.put('/:id', updateAlum);
router.post('/:id/archive', archiveAlum);
router.post('/:id/restore', restoreAlum);
router.get('/:id/history', alumHistory);
router.post('/:id/verify', verifyAlum);

module.exports = router;
