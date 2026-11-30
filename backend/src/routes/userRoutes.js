const express = require('express');
const { listUsers, addUser, importRoster, updateUsers } = require('../controllers/userController');
const { uploadMemberResume, deleteMemberResume } = require('../controllers/profileController');
const { removeUserPhoto } = require('../controllers/photoController');
const { crossoverPreview, crossOver, graduatePreview, graduate } = require('../controllers/lifecycleController');
const { authenticate, isAdmin } = require('../middleware/auth');
const { singlePdf } = require('../middleware/upload');
const { memberUploadLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(authenticate, isAdmin);

router.get('/', listUsers);
router.post('/', addUser);
router.post('/import', importRoster);
router.patch('/', updateUsers);
router.get('/crossover', crossoverPreview);
router.post('/crossover', crossOver);
router.get('/graduate', graduatePreview);
router.post('/graduate', graduate);
router.post('/:id/resume', memberUploadLimiter, singlePdf, uploadMemberResume);
router.delete('/:id/resume', deleteMemberResume);
router.delete('/:id/photo', removeUserPhoto);

module.exports = router;
