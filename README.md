# BlueOrchard

A calm, reflective mobile app that helps users understand their relationships — both with others and with themselves.

## Splash Screen

When the app opens for the first time (unauthenticated), users see a branded splash screen (`src/app/splash.tsx`) featuring:
- **BlueOrchard** logo (leaf icon) + app name in Playfair Display serif font
- Tagline: *"Clarity in Conversation. Insight in Connection."*
- Animated orchard tree visual — 8 branches with glowing endpoints that breathe/pulse using Reanimated
- Description text and two CTA buttons: **Get Started** (→ sign-up) and **Sign In** (→ sign-in)
- Footer with company name and website
- Staggered entrance animations on every element

The splash screen is the first route in the unauthenticated `Stack.Protected` group, so it always shows before sign-in/sign-up for logged-out users.

## What it does

### Conversation Reflection
1. **Session Type Selection** — Choose between "Recorded Conversation" (consensual recording with the other person) or "Personal Notes" (your own observations about the person)
2. **Recorded Conversation**: Upload audio (MP3, M4A, WAV), record live, or paste/upload a transcript. Requires consent confirmation.
3. **Personal Notes**: Write observations about the person's behavior, communication, and patterns. No audio required.
4. **Transcript Editing** — Paste, edit, or clear transcript text with a dedicated X button. File badges shown when loaded from file.
5. **AI Notes Evaluation** (Personal Notes) — "Evaluate My Notes" button analyzes note quality, suggests improvements for better attachment assessment accuracy, and recommends providing additional sessions for balance.
6. **Transcribe** audio using OpenAI Whisper
7. **Generate Questions** — 5 categories of follow-up questions (Values, Beliefs, Communication, Boundaries, Closeness)
8. **Generate Debrief** — neutral summary with takeaways, green/yellow flags, and next steps

### Prospect Profiles
1. **Create Profiles** — Add a name and nickname for each person you're getting to know
2. **Link Sessions** — Attach any conversation sessions to a prospect's profile
3. **Attachment Assessment** — Run an AI assessment based on all linked session transcripts
4. **Certainty %** — Each assessment shows an accuracy percentage based on how much evidence was found
5. **Unanswered Questions** — 20 standard attachment questions; the assessment surfaces which ones still need answers to improve certainty
6. **Persistent Guidance** — Unanswered questions stay on the profile until re-assessed with new info

1. **Guided Prompts** — 8 reflective questions about relationships, closeness, and emotional patterns
2. **Record or Upload** — record responses in-app or upload audio/transcript from tools like Otter.ai
3. **AI Analysis** — GPT-4o identifies primary attachment style (Secure, Anxious, Avoidant, Disorganized) with percentage breakdown
4. **Deep Insights** — strengths, growth areas, relationship tendencies, compatibility guidance, healing focus
5. **Community** — optionally share your result to see how others connect

## Design

- **Theme**: Deep navy/midnight (`#0A0F1E`) background with soft blue accent (`#4F8EF7`)
- **No sidebars**: Full mobile-native layout with proper stack navigation headers
- **Cards**: Frosted dark glass with subtle borders
- **Animations**: Entrance fade/scale animations on sign-in, press-scale on buttons, staggered list animations
- **FAB**: Floating action button on dashboard for new sessions

## Stack

- **Frontend**: Expo SDK 53 / React Native Web (port 8081)
- **Backend**: Hono + Bun (port 3000)
- **Database**: SQLite via Prisma
- **Auth**: Better Auth (email + password)
- **AI**: OpenAI Whisper (transcription) + GPT-4o (questions & debrief)

## Authentication

Users can sign in with three methods:
- **Apple Sign In** (coming soon — placeholder button shown)
- **Google Sign In** (coming soon — placeholder button shown)
- **Email OTP** — existing verified email flow (6-digit code, no password)

Account linking is handled by Better Auth — if Apple/Google uses an existing email, accounts are merged automatically.

## Subscription & Trial System

- **7-day free trial** starts on first login (trialStartedAt set server-side)
- **Trial banner** displayed on dashboard: "Your free trial ends in X days"
- **Auto-transition**: When trial expires, status flips to `expired_trial` and user is redirected to paywall
- **Subscription states**: `trial` → `active` | `expired_trial` | `expired_subscription`
- **RevenueCat integration**: Webhook endpoint ready at `POST /api/subscription/revenuecat-webhook`
- **Paywall screen**: Monthly ($9.99/mo) and Annual ($79.99/yr) plans — requires RevenueCat setup in Payments tab

## Screens

| Route | Description |
|-------|-------------|
| `/sign-in` | Email OTP login + Apple/Google buttons |
| `/sign-up` | Create account |
| `/paywall` | Subscription paywall (Monthly / Annual plans) |
| `/(app)/` | Dashboard — sessions list + trial banner |
| `/(app)/account` | User profile, subscription status, settings, sign out |
| `/(app)/new-session` | Create session + upload audio |
| `/(app)/session/[id]` | Session detail + transcribe button |
| `/(app)/session/[id]/questions` | AI-generated follow-up questions |
| `/(app)/session/[id]/debrief` | Conversation debrief summary |
| `/(app)/attachment` | Attachment style hub + community |
| `/(app)/attachment/new-assessment` | Choose record or upload method |
| `/(app)/attachment/record` | In-app guided recording with 8 prompts |
| `/(app)/attachment/upload` | Upload audio file or paste text transcript |
| `/(app)/attachment/[id]/result` | Full attachment style results + insights |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/sign-up/email` | Register |
| POST | `/api/auth/sign-in/email` | Login |
| GET | `/api/subscription` | Get current subscription status + auto-start trial |
| POST | `/api/subscription/revenuecat-webhook` | RevenueCat webhook (no auth) |
| POST | `/api/subscription/restore` | Restore purchases placeholder |
| GET | `/api/sessions` | List sessions |
| POST | `/api/sessions` | Create session |
| GET | `/api/sessions/:id` | Get session with all data |
| DELETE | `/api/sessions/:id` | Hard delete (including audio file) |
| POST | `/api/sessions/:id/upload` | Upload audio file |
| POST | `/api/sessions/:id/transcribe` | Transcribe via Whisper |
| POST | `/api/sessions/:id/suggestions` | Generate questions via GPT-4o |
| POST | `/api/sessions/:id/debrief` | Generate debrief via GPT-4o |
| GET | `/api/attachment` | List attachment assessments |
| POST | `/api/attachment` | Create new assessment |
| GET | `/api/attachment/shared` | Public shared profiles |
| GET | `/api/attachment/:id` | Get assessment with analysis |
| DELETE | `/api/attachment/:id` | Hard delete assessment |
| POST | `/api/attachment/:id/upload` | Upload audio or text transcript |
| POST | `/api/attachment/:id/transcribe` | Transcribe audio via Whisper |
| POST | `/api/attachment/:id/analyze` | Run attachment style AI analysis |
| PATCH | `/api/attachment/:id/share` | Toggle public sharing |

## Session Status Flow

`CREATED → UPLOADED → TRANSCRIBING → TRANSCRIBED → COMPLETE`

## Attachment Assessment Status Flow

`CREATED → UPLOADED → TRANSCRIBING → TRANSCRIBED → ANALYZED`
(Text transcript path: `CREATED → UPLOADED/TRANSCRIBED → ANALYZED`)

## Environment Variables

**Backend (`backend/.env`)**:
- `OPENAI_API_KEY` — OpenAI API key
- `DATABASE_URL` — SQLite path (`file:./prisma/dev.db`)
- `BETTER_AUTH_SECRET` — Random secret for session signing
- `BACKEND_URL` — Backend base URL

**Mobile (`mobile/.env`)**:
- `EXPO_PUBLIC_BACKEND_URL` — Backend URL for API calls

## Privacy

- Users can hard-delete any session (removes audio file + all DB records)
- Audio files stored server-side in `backend/uploads/`
- All data is scoped per authenticated user

## Disclaimer

BlueOrchard provides reflective insights only and does not diagnose or classify individuals.
