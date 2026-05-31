const mongoose = require('mongoose');

let isConnected = false;

async function connectDB() {
  if (isConnected) return;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI tanımlı değil.');

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB_NAME ?? 'skorio',
  });

  isConnected = true;
  console.log('[MongoDB] Bağlantı kuruldu.');

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('[MongoDB] Bağlantı kesildi. Yeniden deneniyor...');
  });
}

module.exports = { connectDB };
