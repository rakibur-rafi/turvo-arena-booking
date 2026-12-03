import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { betterAuth } from "better-auth"
import { MongoClient } from "mongodb"

const mongoUri = process.env.MONGO_URI
const secret = process.env.BETTER_AUTH_SECRET

if (!mongoUri) {
  throw new Error("MONGO_URI is not set")
}

if (!secret) {
  throw new Error("BETTER_AUTH_SECRET is not set")
}

const globalForMongo = globalThis as typeof globalThis & {
  turvoMongoClient?: MongoClient
}

const client = globalForMongo.turvoMongoClient ?? new MongoClient(mongoUri)

if (process.env.NODE_ENV !== "production") {
  globalForMongo.turvoMongoClient = client
}

export const auth = betterAuth({
  database: mongodbAdapter(client.db("turvo"), { client }),
  secret,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },
    },
  },
})
