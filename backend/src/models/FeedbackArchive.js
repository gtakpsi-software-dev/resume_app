const mongoose = require('mongoose');

const KEEP_DAYS = 365;

const archiveSchema = () => {
  const schema = new mongoose.Schema(
    {
      original: { type: mongoose.Schema.Types.ObjectId, required: true },
      pledge: { type: mongoose.Schema.Types.ObjectId, required: true },
      archivedAt: { type: Date, required: true },
      record: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    { versionKey: false }
  );
  schema.index({ archivedAt: 1 }, { expireAfterSeconds: KEEP_DAYS * 24 * 60 * 60 });
  return schema;
};

const OneOnOneArchive = mongoose.model('OneOnOneArchive', archiveSchema());
const FeedbackSummaryArchive = mongoose.model('FeedbackSummaryArchive', archiveSchema());

module.exports = { OneOnOneArchive, FeedbackSummaryArchive, KEEP_DAYS };
