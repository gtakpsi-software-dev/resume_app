const express = require('express');
const { getProfile, updateProfile, uploadOwnResume, deleteOwnResume } = require('../controllers/profileController');
const { authenticate, requireRole } = require('../middleware/auth');
const { singlePdf } = require('../middleware/upload');
const { profileUploadLimiter, photoUploadLimiter, correctionLimiter, editLimiter } = require('../middleware/rateLimit');
const { imageUpload } = require('../middleware/imageUpload');
const { uploadPhoto, removeOwnPhoto } = require('../controllers/photoController');
const { listOwn, createOwn } = require('../controllers/correctionController');
const { setOneOnOnes } = require('../controllers/memberController');

const router = express.Router();

router.use(authenticate, requireRole('pledge'));

router.get('/', getProfile);
router.put('/', updateProfile);
router.post('/resume', profileUploadLimiter, singlePdf, uploadOwnResume);
router.delete('/resume', deleteOwnResume);
router.put('/photo', photoUploadLimiter, imageUpload, uploadPhoto);
router.delete('/photo', removeOwnPhoto);
router.get('/corrections', listOwn);
router.post('/corrections', correctionLimiter, createOwn);
router.put('/one-on-ones', editLimiter, setOneOnOnes);

module.exports = router;
