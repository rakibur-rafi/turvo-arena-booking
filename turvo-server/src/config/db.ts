import { MongoClient } from 'mongodb';
import 'dotenv/config';

const client = new MongoClient(process.env.MONGO_URI as string);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("MongoDB connected successfully");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

export const db = client.db('turvo');