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
const { authenticate, canEditAlumni } = require('../middleware/auth');
const { searchLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(authenticate);

router.get('/', searchLimiter, listAlumni);
router.get('/export', canEditAlumni, exportAlumni);
router.post('/', canEditAlumni, createAlum);
router.get('/:id', canEditAlumni, getAlum);
router.put('/:id', canEditAlumni, updateAlum);
router.post('/:id/archive', canEditAlumni, archiveAlum);
router.post('/:id/restore', canEditAlumni, restoreAlum);
router.get('/:id/history', canEditAlumni, alumHistory);

module.exports = router;
