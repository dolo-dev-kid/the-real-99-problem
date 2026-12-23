# Gbaby booking merge

Gbaby (https://gbaby.onrender.com) is booking/contact host for The Real 99 Problemz.

Render env (the-real-99-problem): `GBABY_SYNC_URL=https://gbaby.onrender.com`; optional `SERVICE_TOKEN` (same shared token as agents, Render env only, never repo/chat) enables POST /api/sync/push task notification on each booking. Without it bookings still save and health reports syncTokenConfigured:false.

Endpoints: GET /api/gbaby, GET /health (gbaby block), POST /api/bookings (host Gbaby).
