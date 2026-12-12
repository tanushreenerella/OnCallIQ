const os = require('node:os');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let mongod;

async function connect() {
  mongod = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  // The driver loads 'os' through a dynamic import(), which Jest's sandbox does
  // not support; the handshake then fails with "Missing required sub-document
  // 'driver' in the client metadata document". Injecting the module avoids it.
  await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
}

async function clearDatabase() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany()));
}

async function closeDatabase() {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongod.stop();
}

module.exports = { connect, clearDatabase, closeDatabase };
