# Focus Tracker

## Local development

1. Copy `.env.example` to `.env` and set `MONGODB_URI` to your MongoDB connection string. Keep `.env` private.
2. Install dependencies with `npm install`.
3. Start the API with `npm run server` and the website with `npm run dev` in separate terminals.

The API reads `.env` from the project root. Vite forwards `/api` requests to the API on the configured `PORT` (default `8787`). Set `BACKEND_URL` in `.env` if the API runs at another address.

To try the API without configuring MongoDB, run `npm run server:mem` instead; it uses temporary data that is lost when the process stops.
