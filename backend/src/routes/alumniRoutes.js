const express = require('express');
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
const { authenticate, canEditAlumni } = require('../middleware/auth');
const { searchLimiter, editLimiter, exportLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(authenticate);

router.get('/', searchLimiter, listAlumni);

router.use(canEditAlumni, editLimiter);

router.get('/export', exportLimiter, exportAlumni);
router.get('/links', listLinks);
router.post('/links', createLink);
router.post('/links/:id/revoke', revokeLink);
router.post('/links/:id/reject-pending', rejectLinkPending);
router.get('/submissions', listSubmissions);
router.post('/submissions/:id/approve', approveSubmission);
router.post('/submissions/:id/reject', rejectSubmission);
router.post('/', createAlum);
router.get('/:id', getAlum);
router.put('/:id', updateAlum);
router.post('/:id/archive', archiveAlum);
router.post('/:id/restore', restoreAlum);
router.get('/:id/history', alumHistory);

module.exports = router;
