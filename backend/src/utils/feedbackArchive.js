const { OneOnOne, FeedbackSummary, FeedbackAdjustment, OneOnOneArchive, FeedbackSummaryArchive, Star } = require('../models');

const moveAll = async (Live, Archive, pledgeIds, archivedAt, session) => {
  const docs = await Live.find({ pledge: { $in: pledgeIds } }).session(session).lean();
  if (!docs.length) return 0;
  await Archive.insertMany(
    docs.map((record) => ({ original: record._id, pledge: record.pledge, archivedAt, record })),
    { session }
  );
  await Live.deleteMany({ _id: { $in: docs.map((d) => d._id) } }, { session });
  return docs.length;
};

const archiveFeedbackFor = async (pledgeIds, session, archivedAt = new Date()) => {
  if (!pledgeIds.length) return { oneOnOnes: 0, summaries: 0 };
  const oneOnOnes = await moveAll(OneOnOne, OneOnOneArchive, pledgeIds, archivedAt, session);
  const summaries = await moveAll(FeedbackSummary, FeedbackSummaryArchive, pledgeIds, archivedAt, session);
  await FeedbackAdjustment.deleteMany({ pledge: { $in: pledgeIds } }, { session });
  await Star.deleteMany({ user: { $in: pledgeIds }, kind: 'brother' }, { session });
  return { oneOnOnes, summaries };
};

module.exports = { archiveFeedbackFor };
