const {MongoClient} = require('mongodb');
const uri = process.env.MONGO_URI;
if (!uri || typeof uri !== 'string') {
    throw new Error('MONGO_URI is missing or invalid');
}
const client = new MongoClient(uri)

let dbPromise;
async function connectDB() {
    
    if(dbPromise) {
        return dbPromise;
    }
    dbPromise = client.connect()
    .then(() => client.db('zfa'))
    .catch((error) => {
        dbPromise = null;
        throw error;
    })
    return dbPromise;
}
async function closeDB() {
    client.close()
}
module.exports = {connectDB, closeDB}