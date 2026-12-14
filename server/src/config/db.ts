import { MongoClient, Db } from 'mongodb'
import dotenv from 'dotenv'

dotenv.config()

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017'
const client = new MongoClient(uri)

let db: Db 

export const connectDB = async () => {
    await client.connect()
    db = client.db('messenger_app')
    console.log('MongoDB connected successfully')
}

export const getDB = (): Db => {
    if(!db) {
        throw new Error('Databas not initialized')
    }
    return db
}