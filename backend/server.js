require('dotenv').config();
const app = require('./src/app');
const { startBackupScheduler } = require('./src/services/backupScheduler');

const PORT = process.env.PORT || 5000;

startBackupScheduler();

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}/api`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});