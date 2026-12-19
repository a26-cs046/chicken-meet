import { S3Client } from '@aws-sdk/client-s3';

const s3Bucket = new S3Client({
  region: process.env.AWS_DEFAULT_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL,
  credentials: {
    accessKeyId: process.env.ACCESS_KEY_ID,
    secretAccessKey: process.env.SECRET_ACCESS_KEY,
  },
});

const { AWS_S3_BUCKET_NAME } = process.env;
if (!AWS_S3_BUCKET_NAME) {
  throw new Error('Please config the bucket name');
}

export { s3Bucket, AWS_S3_BUCKET_NAME };