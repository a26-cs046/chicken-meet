import app from './app.js';

const PORT = process.env.PORT || process.env.BE_PORT || 4000;
const HOST = process.env.PORT ? '0.0.0.0' : (process.env.BE_HOST || 'localhost');

app.listen(PORT, HOST, () => {
  console.log(`Mercon API is now running on http://${HOST}:${PORT}`);
});
