const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'application/pdf' && path.extname(file.originalname).toLowerCase() === '.pdf') {
    return cb(null, true);
  }
  cb(new Error('Only PDF files are allowed!'));
};

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: (parseInt(process.env.UPLOAD_LIMIT, 10) || 10) * 1024 * 1024,
    files: 1,
    fields: 10,
    fieldSize: 10000,
    parts: 12,
  },
  fileFilter: fileFilter
});

const singlePdf = (req, res, next) =>
  upload.single('file')(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'That file is too big.' : 'Choose a single PDF to upload.';
    res.status(400).json({ error: true, message });
  });

module.exports = upload;
module.exports.singlePdf = singlePdf;
