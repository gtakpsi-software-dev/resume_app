const mongoose = require('mongoose');
const { GridFSBucket } = mongoose.mongo;

const BUCKET_NAME = 'photos';

const bucket = () => new GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });

const savePhoto = (buffer, contentType) =>
  new Promise((resolve, reject) => {
    const upload = bucket().openUploadStream('photo', { contentType, metadata: { contentType } });
    upload.on('finish', () => resolve(upload.id));
    upload.on('error', reject);
    upload.end(buffer);
  });

const deletePhoto = async (fileId) => {
  const id = new mongoose.Types.ObjectId(fileId);
  try {
    await bucket().delete(id);
  } catch (error) {
    if (!String(error.message).includes('File not found')) throw error;
    await mongoose.connection.db.collection(`${BUCKET_NAME}.chunks`).deleteMany({ files_id: id });
  }
};

const discardPhoto = (fileId) =>
  deletePhoto(fileId).catch((error) => console.error('Could not remove photo file:', error));

const streamPhoto = (fileId, res) =>
  new Promise((resolve, reject) => {
    let started = false;
    const download = bucket().openDownloadStream(new mongoose.Types.ObjectId(fileId));
    download.once('data', () => {
      started = true;
      resolve(true);
    });
    download.on('error', (error) => {
      if (!started) return resolve(false);
      res.destroy(error);
      reject(error);
    });
    download.pipe(res);
  });

module.exports = { savePhoto, discardPhoto, streamPhoto };
