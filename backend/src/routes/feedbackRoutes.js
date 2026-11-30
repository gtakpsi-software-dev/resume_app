const express = require('express');
const { authenticate, isBrother, canPledgeEd } = require('../middleware/auth');
const { editLimiter } = require('../middleware/rateLimit');
const feedback = require('../controllers/feedbackController');
const plan = require('../controllers/feedbackPlanController');
const board = require('../controllers/feedbackDashboardController');
const stars = require('../controllers/feedbackStarController');

const router = express.Router();

const limitChanges = (req, res, next) => (req.method === 'GET' ? next() : editLimiter(req, res, next));

router.use(authenticate, limitChanges);

router.get('/rubric', feedback.rubric);
router.get('/me', feedback.myProgress);
router.get('/met', feedback.metList);
router.get('/stars', stars.listStars);
router.put('/stars/:brotherId', stars.addStar);
router.delete('/stars/:brotherId', stars.removeStar);

router.get('/pledges', isBrother, feedback.listPledges);
router.get('/pledges/:id', canPledgeEd, board.pledgeDetail);
router.get('/week', isBrother, feedback.currentWeek);
router.get('/mine', isBrother, feedback.listMine);
router.post('/', isBrother, feedback.createEntry);

router.get('/terms', canPledgeEd, plan.listTerms);
router.post('/terms', canPledgeEd, plan.createTerm);
router.put('/terms/:id', canPledgeEd, plan.updateTerm);
router.post('/terms/:id/activate', canPledgeEd, plan.activateTerm);

router.get('/weeks', canPledgeEd, plan.listWeeks);
router.post('/weeks', canPledgeEd, plan.createWeeks);
router.put('/weeks/:id', canPledgeEd, plan.updateWeek);
router.delete('/weeks/:id', canPledgeEd, plan.deleteWeek);

router.put('/adjustments', canPledgeEd, plan.setAdjustment);

router.get('/dashboard', canPledgeEd, board.dashboard);
router.get('/virtual', canPledgeEd, board.listVirtual);
router.post('/virtual/:id', canPledgeEd, board.decideVirtual);

router.get('/alumni', canPledgeEd, board.listAlumni);
router.post('/alumni', canPledgeEd, board.logAlumni);
router.delete('/alumni/:id', canPledgeEd, board.deleteAlumni);

router.get('/summaries', canPledgeEd, board.listSummaries);
router.post('/summaries/run', canPledgeEd, board.runSummariesNow);

router.put('/:id', isBrother, feedback.updateEntry);
router.delete('/:id', isBrother, feedback.deleteEntry);

module.exports = router;
