const express = require('express');
const { authenticate } = require('../middleware/auth');
const { editLimiter } = require('../middleware/rateLimit');
const stars = require('../controllers/starController');

const router = express.Router();

const limitChanges = (req, res, next) => (req.method === 'GET' ? next() : editLimiter(req, res, next));

router.use(authenticate, limitChanges);

router.get('/', stars.listStars);
router.put('/:kind/:targetId', stars.addStar);
router.delete('/:kind/:targetId', stars.removeStar);

module.exports = router;
