const express = require('express');
const {
  uploadResume,
  searchResumes,
  getResumeById,
  getResumeFile,
  updateResume,
  deleteResume,
  deleteAllResumes,
  backfillResumeContacts,
} = require('../controllers/resumeController');
const { authenticate, isAdmin } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { searchLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/search', authenticate, searchLimiter, searchResumes);
router.get('/:id/file', authenticate, getResumeFile);
router.get('/:id', authenticate, getResumeById);

router.post('/', authenticate, isAdmin, upload.single('file'), uploadResume);
router.put('/:id', authenticate, isAdmin, updateResume);
router.delete('/:id', authenticate, isAdmin, deleteResume);
router.delete('/all/delete', authenticate, isAdmin, deleteAllResumes);
router.post('/backfill/contacts', authenticate, isAdmin, backfillResumeContacts);

module.exports = router; 