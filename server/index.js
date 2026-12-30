import './env.js'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { Session, SyncDoc, User } from './models.js'

const mongoUri = process.env.MONGODB_URI
if (!mongoUri) {
  throw new Error('MONGODB_URI is required. Add it to the project root .env file or run "npm run server:mem".')
}

const port = Number(process.env.PORT || 8787)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a whole number between 1 and 65535.')
}

await mongoose.connect(mongoUri)
await Promise.all([User.init(), Session.init(), SyncDoc.init()])

const server = createApp().listen(port, '0.0.0.0', () => {
  console.log(`Focus Tracker API listening on http://localhost:${port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await mongoose.disconnect()
      process.exit(0)
    })
  })
}
