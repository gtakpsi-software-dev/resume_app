const multer = require('multer');

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const parse = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: (req, file, cb) => cb(null, ACCEPTED.includes(file.mimetype)),
}).single('photo');

const imageUpload = (req, res, next) =>
  parse(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Photos must be 2 MB or smaller.' : "Couldn't read that upload.";
    res.status(400).json({ error: true, message });
  });

const SIGNATURES = [
  { type: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/png', test: (b) => b.length > 8 && b.subarray(0, 8).equals(PNG_MAGIC) },
  { type: 'image/webp', test: (b) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
];

const imageType = (buffer) => SIGNATURES.find(({ test }) => test(buffer))?.type || null;

module.exports = { imageUpload, imageType };
