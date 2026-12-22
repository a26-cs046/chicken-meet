import { S3Client } from '@aws-sdk/client-s3';

const accessKeyId = process.env.ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;
const region = process.env.AWS_DEFAULT_REGION || process.env.AWS_REGION;
const endpoint = process.env.AWS_ENDPOINT_URL || undefined;

const s3Bucket = new S3Client({
  region,
  ...(endpoint ? { endpoint } : {}),
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
});

const { AWS_S3_BUCKET_NAME } = process.env;
if (!AWS_S3_BUCKET_NAME) {
  throw new Error('Please config the bucket name');
}

export { s3Bucket, AWS_S3_BUCKET_NAME };