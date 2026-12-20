import 'dotenv/config';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed.js';

seedIfEmpty();
const port = Number(process.env.PORT) || 4000;
createApp().listen(port, () => {
  console.log(`Amagoso Books API listening on http://localhost:${port}`);
});
