// Export all Mongoose models
const User = require('./User');
const Resume = require('./Resume');
const Company = require('./Company');
const Keyword = require('./Keyword');
const Experience = require('./Experience');
const Alumni = require('./Alumni');
const AlumniChange = require('./AlumniChange');
const AlumniUpdateLink = require('./AlumniUpdateLink');
const AlumniSubmission = require('./AlumniSubmission');
const EmailCode = require('./EmailCode');
const UpdateRound = require('./UpdateRound');
const Setting = require('./Setting');
const FeedbackTerm = require('./FeedbackTerm');
const FeedbackWeek = require('./FeedbackWeek');
const FeedbackAdjustment = require('./FeedbackAdjustment');
const OneOnOne = require('./OneOnOne');
const FeedbackSummary = require('./FeedbackSummary');
const { OneOnOneArchive, FeedbackSummaryArchive } = require('./FeedbackArchive');
const BrotherStar = require('./BrotherStar');

module.exports = {
  User,
  Resume,
  Company,
  Keyword,
  Experience,
  Alumni,
  AlumniChange,
  AlumniUpdateLink,
  AlumniSubmission,
  EmailCode,
  UpdateRound,
  Setting,
  FeedbackTerm,
  FeedbackWeek,
  FeedbackAdjustment,
  OneOnOne,
  FeedbackSummary,
  OneOnOneArchive,
  FeedbackSummaryArchive,
  BrotherStar
};
