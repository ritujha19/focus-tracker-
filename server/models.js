import mongoose from 'mongoose'
const { Schema, model, models } = mongoose
mongoose.set('sanitizeFilter', true) // second layer against operator injection

export const User = models.User || model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, default: '', maxlength: 80 },
  passwordHash: { type: String, required: true },
  resetHash: String,          // SHA-256 of the emailed reset token
  resetExpires: Date,
}, { timestamps: true }))

export const Session = models.Session || model('Session', new Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true }, // checked on every request; a MongoDB expiry index (see index.js) also tidies old ones up
}))

// One document per user. The planner data is stored as a JSON string, so user-supplied keys can never act as database operators.
export const SyncDoc = models.SyncDoc || model('SyncDoc', new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true },
  rev: { type: Number, default: 0 },
  payload: { type: String, default: '' },
}, { timestamps: true }))
