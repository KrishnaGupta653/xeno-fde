require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');

const authRoutes = require('./src/routes/auth');
const shopifyRoutes = require('./src/routes/shopify');
const insightsRoutes = require('./src/routes/insights');
const { syncAllTenants } = require('./src/controllers/shopifyController');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/shopify', shopifyRoutes);
app.use('/api/insights', insightsRoutes);

// Sync data every hour
cron.schedule('0 * * * *', async () => {
  console.log('Running scheduled Shopify sync...');
  await syncAllTenants();
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});