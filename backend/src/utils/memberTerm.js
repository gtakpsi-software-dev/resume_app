const { currentPledgeClass, samePledgeClass } = require('./pledgeClass');

const FALL_START_MONTH = 7;

const currentTerm = (now = new Date()) => currentPledgeClass(now);

const termStart = ({ term, year }) => new Date(year, term === 'Fall' ? FALL_START_MONTH : 0, 1);

const isOpenNow = (user, now = new Date()) => samePledgeClass(user?.oneOnOneOptIn, currentTerm(now));

module.exports = { currentTerm, termStart, isOpenNow };
