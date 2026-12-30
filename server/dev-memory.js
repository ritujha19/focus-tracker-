// Try accounts without installing MongoDB: starts a temporary in-memory database (data is lost when you stop it).
import { MongoMemoryServer } from 'mongodb-memory-server'
const mem = await MongoMemoryServer.create()
process.env.MONGODB_URI = mem.getUri()
console.log('Temporary in-memory database started. Data disappears when you stop this process.')
await import('./index.js')
