# Rich McCain — 99 Problemz Legacy App Instructions (DRAFT, do not send until Wesley confirms recipient)

Rich, your legacy app is built: stand-up booking + merch in one place, Legendary Legacy style.

- Public app: [LIVE URL after Render deploy]
- Admin panel: [LIVE URL]/admin
- Admin PIN: Wesley will give it to you privately — it lives only in Render Environment as ADMIN_PIN, never in chat/repo.

## Daily use
1. Open /admin, enter PIN.
2. Bookings = new show requests (name/email/city/date/venue/budget). Reply by email, confirm deposit before holding a date.
3. Orders = merch requests awaiting payment confirmation. Confirm payment first, then fulfill. No auto-charge is wired yet.
4. Shows are added through admin API / Wesley until a show form is added.

## Public findings used
- YouTube channel: A&R Entertainment, @thereal99problemz — 14,768 subscribers / 5.0M views in Dec 22, 2026 analytics screenshot (A&R logo matches Rich McCain's Dec 1 promo post for @thereal99problemz under A&R Entertainment, then 9,120+ subscribers / 3.0M+ views). Latest creation in screenshot: “When Dababy's training goes wrong.” Channel section added to app homepage. Verified video links: https://www.youtube.com/watch?v=Ug-N28-OOSM and Short https://www.youtube.com/shorts/EewnBx28oIc
- Public booking/partnership email in video description: mrbren8910@gmail.com; Cash App $thereal99problemz; Salisbury/Charlotte/Carolinas, Let's Chop It Up food reviews.
- Instagram/TikTok/Facebook/X exact handle not verified in public search — confirm handles before linking them in app.

## Deploy (Wesley/Destiny, browser required)
Render Legendaries workspace (legendarylegacy465@gmail.com): New Web Service from repo, build npm install, start node server.js. Env: MONGODB_URI (Atlas, db thereal99problemz_legacy), MONGODB_DB=thereal99problemz_legacy, ADMIN_PIN generated in Render only. Verify /, /health db connected, /admin wrong PIN plain message, test booking+order.
Mongo Atlas: create/use free cluster, database thereal99problemz_legacy, user password only in Atlas/Render env.
