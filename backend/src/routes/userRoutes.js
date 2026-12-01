const express = require('express');
const { listUsers, addUser, importRoster, updateUsers } = require('../controllers/userController');
const { uploadMemberResume, deleteMemberResume } = require('../controllers/profileController');
const { removeUserPhoto } = require('../controllers/photoController');
const { crossoverPreview, crossOver, graduatePreview, graduate } = require('../controllers/lifecycleController');
const { importDirectory, getMemberDirectory, updateMemberDirectory, semesterCheck } = require('../controllers/directoryController');
const { listAll, approve, reject, markCopied } = require('../controllers/correctionController');
const { authenticate, isAdmin } = require('../middleware/auth');
const { singlePdf } = require('../middleware/upload');
const { memberUploadLimiter, editLimiter, lookupLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(authenticate, isAdmin);

router.get('/', listUsers);
router.post('/', addUser);
router.post('/import', importRoster);
router.post('/directory/import', editLimiter, importDirectory);
router.get('/semester-check', semesterCheck);
router.get('/corrections', listAll);
router.post('/corrections/:id/approve', editLimiter, approve);
router.post('/corrections/:id/reject', editLimiter, reject);
router.post('/corrections/:id/copied', editLimiter, markCopied);
router.get('/:id/directory', lookupLimiter, getMemberDirectory);
router.patch('/:id/directory', editLimiter, updateMemberDirectory);
router.patch('/', updateUsers);
router.get('/crossover', crossoverPreview);
router.post('/crossover', crossOver);
router.get('/graduate', graduatePreview);
router.post('/graduate', graduate);
router.post('/:id/resume', memberUploadLimiter, singlePdf, uploadMemberResume);
router.delete('/:id/resume', deleteMemberResume);
router.delete('/:id/photo', removeUserPhoto);

module.exports = router;
