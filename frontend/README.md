# ZFA frontend

React + Vite frontend for the existing native Node.js / MongoDB backend.

## Development

```bash
cd frontend
npm install
npm run dev
```

The dev server expects the backend at the same origin for `/api`. Set `VITE_API_BASE_URL` only when the API is hosted separately and CORS is configured deliberately.

## Production build

```bash
cd frontend
npm run build
```

Vite writes the production build to `backend/public/app`. The Node server redirects `/` to `/app/feed` and serves extensionless `/app/*` routes from the built `index.html` for BrowserRouter deep links. API routes remain handled by the existing custom router.

## Authentication

The backend issues bearer session tokens. The frontend keeps the token and minimal user identity in `sessionStorage` for the current browser tab. Passwords are never stored. The backend remains authoritative for session validity and permissions.

## Backend dependencies not yet implemented

- Post and workout drafts, including private draft retrieval and publishing.
- Challenge discovery, participation, progress and leaderboards.
- Public/private profile privacy controls and arbitrary public profile retrieval.
- Revoking existing workout shares.

These are deliberately not simulated in the UI.

## Tests

```bash
npm test
```

Unit tests cover request validation and API-client behavior. Full browser-to-MongoDB integration tests still need to run against a configured test database before release.

## Progressive Web App (PWA)

The production build includes an installable PWA manifest, square launcher icons, an install action where the browser exposes the install prompt, and a service worker scoped to `/app/`. The service worker caches the application shell and versioned Vite assets, provides an offline fallback page, and deliberately does not cache authenticated `/api/` responses.

Installability requires HTTPS in production (localhost is treated as a secure development origin by supporting browsers). On Android/desktop Chrome, use the **Install ZFA** action when it appears or Chrome's **Install app** menu item. On iOS, use the browser Share menu and choose **Add to Home Screen**.

Offline mode only makes the app shell available. Sign-in, feed data, posts, comments, workouts, notifications and uploads still require a network connection. After changing PWA assets, rebuild the frontend and allow the service worker to update.
