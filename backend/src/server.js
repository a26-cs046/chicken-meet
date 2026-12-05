import app from './app.js';

const PORT = process.env.BE_PORT || 4000;
const HOST = process.env.BE_HOST || 'localhost';

app.listen(PORT, () => {
  console.log(`Mercon API is now running on http://${HOST}:${PORT}`);
});
