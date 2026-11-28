const express = require('express');
const { getProfile, updateProfile, uploadOwnResume, deleteOwnResume } = require('../controllers/profileController');
const { authenticate, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { profileUploadLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(authenticate, requireRole('pledge'));

router.get('/', getProfile);
router.put('/', updateProfile);
router.post('/resume', profileUploadLimiter, upload.single('file'), uploadOwnResume);
router.delete('/resume', deleteOwnResume);

module.exports = router;
