import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import router from './routes/api.js';
import notFoundHandler from './middleware/notfound.js';
import errorHandler from './errors/error.js';
import dotenv from 'dotenv';

dotenv.config();
const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/v1', router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
