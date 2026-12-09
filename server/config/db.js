const mongoose = require('mongoose');
const dns = require('dns');

dns.setServers(['8.8.8.8', '8.8.4.4']);

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.warn(
      '\n[FashionOrder Server Warning]: MONGODB_URI is not defined in your environment variables.\n' +
      'Please create a server/.env file based on server/.env.example with your MongoDB Atlas connection string.\n'
    );
    return null;
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`[FashionOrder Database]: MongoDB Connected -> ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`[FashionOrder Database Error]: Failed to connect to MongoDB -> ${error.message}`);

    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }

    return null;
  }
};

module.exports = connectDB;