const express = require('express');
const { listUsers, addUser, importRoster, updateUsers } = require('../controllers/userController');
const { authenticate, isAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, isAdmin);

router.get('/', listUsers);
router.post('/', addUser);
router.post('/import', importRoster);
router.patch('/', updateUsers);

module.exports = router;
