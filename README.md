# LUMORA

**Create Anything. Imagine Everything.**

LUMORA is an extension of the existing AI Model Studio workspace into a premium creative platform. This repository currently delivers a working web foundation, the existing AI workspace, and a real layered Design Studio. It does not claim that every product area in the long-term LUMORA roadmap is finished.

## Run locally

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

The Express server starts on `http://localhost:3000` and binds to `127.0.0.1` by default for local development. Set `PORT` to use another port. Account data is written to `.data/lumora.json` by default; set `LUMORA_DATA_FILE` to use a different local file. The `.data/` directory is git-ignored.

```bash
npm run build
npm test
npm run lint
```

`npm run dev` runs the Express server with Vite middleware in development. `npm run build` creates the production client and runs TypeScript checking. The production server serves `dist/` when `NODE_ENV=production`.

## Current product surface

### Design Studio

The Design Studio is the default workspace. It provides:

- A versioned, editable JSON document model.
- Multiple pages/artboards with page naming, dimensions, and backgrounds.
- Editable text, shape, and image layers.
- Dragging, keyboard nudging, selection, duplication, deletion, locking, hiding, and layer ordering.
- Text typography, alignment, direction, color, spacing, rotation, opacity, and dimensions.
- Shape fill, stroke, corner radius, ellipse, triangle, rectangle, and line options.
- Image upload with embedded data URLs and cover/contain fitting.
- Command-style undo/redo history with a bounded history stack.
- Browser-local autosave and JSON backup/import.
- Standalone SVG and PNG export for the current page. PNG export reports a clear fallback when external images restrict canvas access.
- Direct PDF export for supported vector shapes and Latin text, plus a browser **Print / Save as PDF** fallback for images, RTL text, opacity, and rotation. The fallback includes every design page rather than silently dropping content.
- Twelve editable starting points covering social posts, Stories, thumbnails, business cards, flyers, resumes, certificates, infographics, logo lockups, presentations, Arabic posters, and blank canvases.
- Editable social, Arabic RTL, presentation, and blank templates.
- Block-based Documents with Markdown/HTML export.
- Editable Presentations with presenter mode and HTML/JSON export.
- Draggable Whiteboard notes with SVG/JSON export.
- Visual Website Builder with responsive previews and safe HTML/JSON export.
- Installable PWA manifest, icons, and a network-first static service worker. API responses and authenticated data are excluded from caching.
- An **AI brief** panel that requests a constrained design plan and opens the resulting editable layers in the canvas.

The AI design endpoint is `POST /api/design/generate`. It accepts a prompt of up to 4,000 characters, applies a five-request-per-minute route limit, and requires `GEMINI_API_KEY` on the server. The model returns a bounded design plan; the server validates it and deterministically renders pages and layers. Arbitrary model-provided document JSON and image URLs are not trusted.

The parser, renderer, validation, missing-key response, and empty-prompt response are tested locally. A live upstream AI call has **not** been verified in this environment because no Gemini credential was used. Do not treat the endpoint as a verified live integration until it is tested with an authorized key.

Useful shortcuts when the canvas has focus:

- `Ctrl/Cmd+Z`: undo
- `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y`: redo
- `Ctrl/Cmd+D`: duplicate the selected layer
- `Delete` or `Backspace`: delete the selected unlocked layer
- Arrow keys: nudge the selected layer; hold `Shift` for larger steps
- `Escape`: clear selection

The current document is stored under `lumora_design_document_v1` in browser local storage. Existing workspace storage keys are preserved for compatibility.

### Media library and local editors

The Media Library imports individual files, multiple files, and complete folders through file pickers or recursive drag-and-drop. It preserves folder paths, classifies assets, calculates checksums to skip duplicates, supports search/tags/preview/download/delete, and stores assets in IndexedDB (with a localStorage fallback). Files are limited to 30 MB each and are browser-local, not cloud-synchronized.

Image Studio includes a non-destructive local canvas editor for brightness, contrast, saturation, grayscale, blur, rotation, and flipping. Audio Studio includes local decoding, waveform preview, trimming, volume, fade-in/out, and 16-bit PCM WAV export. Video Studio includes real-time local trimming through MediaRecorder with playback-rate controls and WebM/MP4 output according to browser support. Original uploads are preserved; AI background removal, generative fill, noise removal, dubbing, multi-track editing, and FFmpeg workers still require separate implementations or configured providers.

### Brand kits and templates

Brand Kits let users create, edit, activate, import, and export multiple brand identities with colors, fonts, and logos. **Design Studio → Page settings → Apply active brand kit** applies the identity to editable text, shapes, backgrounds, and a Brand logo layer. Template documents remain fully editable JSON/design documents.

### Account and project sync

The Account screen provides real registration, login, session restoration, and logout. Passwords are hashed with Argon2id, session tokens are stored only as hashes, the session cookie is HttpOnly, and state-changing account/project requests require a CSRF token.

Design Studio includes **Save account** and **Open latest** controls. These use owner-scoped project CRUD endpoints under `/api/projects`. The default JSON file store is an atomic local-development adapter, not PostgreSQL, object storage, or encrypted cloud storage.

The Account screen also includes a subscription panel with Free, Pro, Team, Business, and Enterprise plan information. Stripe Checkout and the customer portal are available only when `STRIPE_SECRET_KEY` and a valid public `APP_URL` are configured on the server. Signed Stripe webhooks update subscriptions; `STRIPE_WEBHOOK_SECRET` is required. Set `ALLOW_MANUAL_PLAN_CHANGES=true` only for local development when manual plan activation without payment is wanted. Enterprise plans remain custom agreements. No live Stripe request is made by the test suite.

Set `ADMIN_EMAIL` to the email of an administrator account to enable the admin overview. Other accounts receive a forbidden response from the admin API.

Password recovery and email verification use random, hashed, single-use tokens with expiration. `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` implement recovery; authenticated users can request verification and consume it at `/api/auth/verify-email`. Configure `AUTH_EMAIL_WEBHOOK_URL` (and optionally `AUTH_EMAIL_WEBHOOK_TOKEN`) for server-side delivery, plus a public `APP_URL`. The webhook receives `{type, email, token, url}` and must be a public HTTPS endpoint. `ALLOW_DEV_AUTH_EMAIL=true` is restricted to local development and returns a `devUrl`; production recovery responses are generic to avoid account enumeration. Resetting a password invalidates existing sessions.

The Help & Support workspace provides searchable approved articles, owner-scoped ticket creation/history/replies, and an administrator ticket queue with status/priority updates. Tickets and messages are stored in the same development JSON adapter and require authentication and CSRF protection for mutations.

**Collaborate** opens an authenticated WebSocket room for a saved project. It provides presence, validated document broadcasts, persistence, and stale-update conflict responses using a last-write-wins policy. It is not yet a CRDT/operational-transform collaboration engine or a horizontally scaled presence service.

### Skills engine

The Skills workspace includes real **Resize artboard** and **Create social size set** operations. Skills can be enabled, disabled, imported, exported, and run against the saved editable design. Custom definitions are validated and restricted to those two operations; arbitrary code execution is deliberately unsupported.

### Existing AI workspace

The previous workspace remains available from the sidebar:

- Conversations, prompts, agents, model catalog, and benchmark tools.
- Image, video, and audio studio routes.
- Knowledge and memory imports.
- Code sandbox and GitHub browsing.
- API hub, workflows, ecosystem, usage, billing, and settings.

External AI calls still depend on server-side credentials. The UI reports missing configuration instead of inventing successful responses.

## Architecture

- React 19 and TypeScript.
- Vite and Tailwind CSS 4.
- Express server in `server.ts`, with account/recovery routes in `server/accountRoutes.ts` and `server/recoveryRoutes.ts`, billing routes in `server/billingRoutes.ts`, and support routes in `server/supportRoutes.ts`.
- Argon2id/session helpers in `server/auth.ts`, atomic persistence in `server/store.ts`, and authenticated collaboration rooms in `server/collaboration.ts`.
- Pure design, creative document, account, and workspace logic in `src/lib/`.
- Feature views in `src/components/`.
- Node test runner through `tsx`.

The design model is in `src/lib/design.ts`. The editor is in `src/components/DesignStudioView.tsx`. Keeping the model pure makes editing operations and serialization testable without a browser.

## Document format

Design documents use `version: 1`. A document contains pages; each page contains an ordered element array. Element order is render order, from bottom to top.

Export JSON to preserve the complete editable document. Export SVG to produce a standalone rendering of one page. Design Studio also exports PNG and direct PDF for supported vector/Latin content; images, RTL text, opacity, and rotation use the explicit browser Print / PDF fallback. Documents export Markdown, HTML, DOCX, and PDF; presentations export HTML, JSON, PPTX, and PDF. Direct PDF uses built-in Helvetica fonts and does not embed arbitrary fonts or raster images. MP4 and native project formats are not currently implemented by Design Studio.

Imported image sources are restricted to HTTPS URLs and safe embedded raster image data URLs. XML text is escaped during SVG export.

## Security

- API credentials remain in server environment variables.
- `.env` files are ignored by git; `.env.example` contains placeholders only.
- Existing SSRF, header redaction, secret stripping, and external URL validation utilities remain in use.
- Design JSON import validates the document shape and rejects unsupported versions and unsafe image sources.
- Browser-local draft storage is separate from account project storage; project reads and writes are scoped to the authenticated owner.
- Argon2id password hashing, hashed session tokens, HttpOnly session cookies, CSRF checks, authentication rate limits, and account deletion are implemented.
- Billing webhooks require a valid Stripe signature and use the raw request body. Stripe secrets and customer identifiers are never sent to browser code.
- The default JSON account store is intended for local development. Production deployment still requires encrypted PostgreSQL/object storage, secret management, secure cookie deployment settings, and a security audit.
- Collaboration sockets require the same account session and CSRF cookie, enforce project ownership and same-origin handshakes, validate every document, and cap payload size. The service worker never caches `/api/` responses.

## Verification

The test suite covers security guards, providers, API hub import/export, knowledge, workflows, usage, localization, conversations, markdown, design and creative document models, all editable templates, brand kits, media imports, image/audio/video editing, DOCX/PPTX/PDF generation, safe HTML/SVG export, Argon2id, recovery tokens and delivery, atomic storage, account/project/support HTTP flows including CSRF and owner isolation, administrator workflows, two-client collaboration broadcast/conflict handling, and constrained Skills execution.

```bash
npm test
npm run lint
npm run build
```

## Roadmap and known limits

The following are not complete in this delivery and must not be inferred from the presence of a screen or roadmap item:

- Production identity and data infrastructure: passkeys/2FA, social login, encrypted PostgreSQL/object storage, organizations, and scaled CRDT collaboration. Recovery/verification delivery still requires a configured provider.
- Native Windows, macOS, Linux, Android, and iOS applications.
- Full marketplace revenue sharing, publishing, custom domains, and production payment operations with live Stripe verification.
- Complete cross-provider AI routing and live-provider verification for text, image, video, and audio generation.
- Multi-track video editing and FFmpeg worker pipelines; local image/audio editors do not claim AI restoration or generative editing.
- Direct PDF font/image embedding and print-production workflows remain limited; use the documented browser print fallback for complex designs.
- Comprehensive cross-browser, mobile, accessibility, and security audits.

The long-term target remains a modular creative ecosystem spanning design, AI, media, collaboration, automation, and developer tooling. New work should extend the existing modules and preserve the passing baseline rather than replacing working features with mockups.
