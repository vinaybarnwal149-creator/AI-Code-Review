import { loadEnv } from './config/env.js';
import { createApp } from './app.js';

const env = loadEnv();
const { app, repo } = createApp({ env });

await repo.markInterruptedReviewsFailed();

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
