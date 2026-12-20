# Nirogix — Digital Healthcare Platform

Backend foundation for Nirogix, a digital healthcare platform.

## Stack
- Node.js
- Express.js
- MongoDB
- Mongoose
- JavaScript

## Scripts
- `npm install`
- `npm start`
- `npm run dev`

## Environment
Copy `.env.example` to `.env` and update the values if needed.

For Render, set `CLIENT_URL` to the exact Vercel frontend origin. The deployed primary
frontend `https://health-system-2p76.vercel.app` is explicitly allowed. If you use more than one
frontend domain, separate the origins with commas (for example, the production domain and
the current preview deployment domain). Set Vercel's `VITE_API_BASE_URL` to
`https://healthsystem-xe2t.onrender.com/api`.

New patient and administrator accounts must verify their email before signing in. Password
recovery and email changes use six-digit, single-use OTP codes delivered through Gmail SMTP.
Configure `GMAIL_USER` and `GMAIL_APP_PASSWORD` in the backend environment; the latter must
be a Google App Password. `EMAIL_FROM` is an optional sender email address and defaults
to `GMAIL_USER`; the inbox sender display name is always `Nirogix X`. Set
`CLIENT_URL` to the frontend origin for the website's normal API requests.
Signed-in users can change their email from their profile after confirming their current
password and entering the code delivered to the new address. Codes expire after 5 minutes
and are limited to five verification attempts.

## Initial Super Admin
Set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` in the backend environment to create the first Super Admin automatically. The password is hashed and stored in MongoDB. Leave both variables empty to skip bootstrap.

## Current Scope
Authentication, administrator creation, RBAC, audit logging, and initial Super Admin provisioning are included.

## Emergency support request workflow
Emergency support requests are an internal, administrator-reviewed workflow; they do not dispatch an ambulance or guarantee a response. The frontend keeps the official 999 and Health Batayon 16263 call actions available for immediate help.

- `POST /api/emergency/requests` — authenticated patient submits a request type, broad area labels, location type, and callback phone with explicit consent.
- `GET /api/emergency/requests/mine` — authenticated patient reads only their own recent request statuses.
- `GET /api/admin/emergency/requests` and `GET /api/admin/emergency/requests/:id` — administrators with `emergency.read` review records; callback phone is returned only by the detail endpoint and only when consent was recorded.
- `PATCH /api/admin/emergency/requests/:id/status` — administrators with `emergency.manage` advance the existing audited request workflow.

The intake rejects unrecognized fields, precise coordinates, and free-text medical details. Before adding real dispatch, integrate only with a contracted provider behind a dedicated backend adapter with explicit acknowledgement, retry/idempotency rules, access controls, and operational monitoring; do not treat an internal request status as a dispatch confirmation.

The emergency location form uses the pinned Bangladesh administrative hierarchy at
`GET /api/locations/bangladesh` (8 divisions, 64 districts, 495 upazilas). Service-area
choices are still loaded from verified ambulance providers and filtered by the selected
division, district, and upazila. The hierarchy is based on
[nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode/tree/c4b950b5cd2a65d42d75b12f7fad459e12777df6),
licensed under MIT; the source commit is recorded with the local dataset.

## AI assistant diagnostics
The authenticated `/api/ai/chat` endpoint streams screened responses from the configured Gemini model. Backend logs include request-ID-correlated `ai_request_timing` and `gemini_timing` events; the frontend logs request-to-first-visible-text and total response time. These measurements contain durations and request IDs only, not chat text or user data.

The local Vite server runs on port 5173 and proxies `/api` to the backend at `http://localhost:5000/api` by default. The backend connects to MongoDB once during startup; chat requests do not read or write MongoDB. Configure `GEMINI_MODEL` and `GEMINI_API_KEY` in the backend environment. Provider model/credential failures are surfaced as `AI_MODEL_UNAVAILABLE` or `AI_PROVIDER_AUTH_FAILED`; generation requests time out after 30 seconds and are not automatically retried.

## Personal health QR and temporary sharing
Authenticated users can manage an emergency QR at `GET /api/health/qr`,
`POST /api/health/qr/generate`, `PATCH /api/health/qr/settings`, and
`PATCH /api/health/qr/revoke`. Public QR overviews are served by
`GET /api/public/health/qr/:token`; the token is random and only its SHA-256 hash is stored.
QR sharing fields are disabled by default, and the public response never includes medical
documents or timeline records.

Temporary profile-only links are created with `POST /api/health/share`, listed with
`GET /api/health/share`, revoked with `DELETE /api/health/share/:id`, and viewed at
`GET /api/public/health/share/:token`. They have a maximum seven-day lifetime and independent
permissions from the emergency QR. Public access is rate-limited, no-cache/no-index, and
logged in the owner's health access history.
