const cron = require('node-cron');
const Resume = require('../models/Resume');
const { deleteFile: deleteFromGridFS } = require('../utils/gridfs');

const SCHEDULE = '0 0 * * *';
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const removeResume = async (resume) => {
  let fileDeleted = false;
  if (resume.fileId) {
    try {
      await deleteFromGridFS(resume.fileId);
      fileDeleted = true;
    } catch (error) {
      console.error(`[CleanupJob] Could not delete the file for resume ${resume._id}`, error);
    }
  }
  await Resume.findByIdAndDelete(resume._id);
  return fileDeleted;
};

const runCleanup = async () => {
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const candidates = await Resume.find({ isActive: false, deletedAt: { $lte: cutoff } }).select('_id fileId');

  let deleted = 0;
  let failed = 0;
  for (const resume of candidates) {
    try {
      const fileDeleted = await removeResume(resume);
      deleted += 1;
      if (resume.fileId && !fileDeleted) failed += 1;
    } catch (error) {
      failed += 1;
      console.error(`[CleanupJob] Could not delete resume ${resume._id}`, error);
    }
  }

  console.log(`[CleanupJob] Deleted ${deleted} of ${candidates.length} expired resumes. Failures: ${failed}.`);
  return { found: candidates.length, deleted, failed };
};

const startCleanupJob = () =>
  cron.schedule(SCHEDULE, () => {
    runCleanup().catch((error) => console.error('[CleanupJob] Cleanup run failed', error));
  });

module.exports = { runCleanup, startCleanupJob };
