import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AWS_S3_BUCKET_NAME, s3Bucket } from '../config/storage.js';

class StorageService {
  constructor() {
    this._S3 = s3Bucket;
    this._bucket = AWS_S3_BUCKET_NAME;
  }
  
  async writeFile(file) {
    const objKey = `QRIS/${ Date.now()}-${ file.originalname }`;
    const cmd = new PutObjectCommand({
      Bucket: AWS_S3_BUCKET_NAME,
      Key: objKey,
      Body: file.buffer,
    });

    await this._S3.send(cmd);
    
    return objKey;
  }

  createViewLink({ key }) {
    const command = new GetObjectCommand({ Bucket: this._bucket, Key: key });
    return getSignedUrl(this._S3, command, { expiresIn: 3600 });
  }
}

export default new StorageService();