# PantryChef

An AI kitchen assistant. It keeps track of what's in your pantry, suggests recipes you can cook with it, and guides you through them hands-free in English, Filipino or Taglish, with accurate timers.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage) and the OpenAI API.

## Set up

You need Node 22 or later, a [Supabase](https://supabase.com) project and, for the AI features, an [OpenAI API key](https://platform.openai.com).

### 1. Install

```bash
npm install
```

```bash
cp .env.example .env.local
```

### 2. Connect Supabase

1. Create a project. Copy its URL and **publishable** key into `.env.local`. The app never needs a secret or `service_role` key.
2. Create the tables, access policies and storage bucket. Either paste each file in `supabase/migrations` into the dashboard's SQL editor and run them in order, or use the CLI:

   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

   ```bash
   npx supabase db push
   ```

3. In **Authentication > URL Configuration**, set the Site URL to your app's address and add `https://YOUR_DOMAIN/**` to the redirect URLs. Add `http://localhost:3000/**` for development.
4. In **Authentication > Emails**, change the links in two templates. The default links only work in the browser that asked for them; these work on any device.

   Confirm signup:

   ```html
   <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/profile?welcome=1">Confirm your email</a>
   ```

   Reset password:

   ```html
   <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Choose a new password</a>
   ```

5. Before real people sign up, connect your own email provider under **Authentication > Emails > SMTP Settings**. Supabase's built-in sender is for testing and is heavily limited.
6. In **Authentication**, set the minimum password length to 8 to match the app.

### 3. Connect OpenAI

Set `OPENAI_API_KEY`. It is only read on the server. Without it the app still works: pantry, shopping list, the built-in cookbook, cooking mode, timers and on-device voice commands. The AI features say they aren't connected.

| Variable | Used for | Default |
| --- | --- | --- |
| `OPENAI_MODEL` | Recipes, photo recognition, assistant | `gpt-6.2-sol` |
| `OPENAI_FAST_MODEL` | Questions while cooking | same as `OPENAI_MODEL` |
| `OPENAI_IMAGE_MODEL` | Dish photos | `gpt-image-2.6-flare` |
| `OPENAI_TRANSCRIBE_MODEL` | Voice where the browser can't recognise speech | `gpt-transcribe` |
| `OPENAI_REASONING_EFFORT` | `none`, `low`, `medium` or `high`; empty to leave it out | `low` |

**Check these names against [OpenAI's model list](https://developers.openai.com/api/docs/models) and your account.** They come from the OpenAI SDK and have not been tried against the live API. If one isn't available, AI requests fail with a general message and the server log shows a line like `[ai] ... status=404 code=model_not_found`.

Dish photos are only made when someone taps **Create a photo**. Each person has daily limits, set in `src/lib/ai/index.ts` and enforced in the database. Also set a spending limit in your OpenAI account.

### 4. Run

```bash
npm run dev
```

Open http://localhost:3000. Voice, camera and notifications need HTTPS or `localhost`.

## Deploy to Vercel

1. Import the repository in Vercel.
2. Add the variables from `.env.example`. Set `NEXT_PUBLIC_SITE_URL` to the production address. `NEXT_PUBLIC_*` values are built in, so redeploy after changing one.
3. Deploy, then update the Site URL and redirect URLs in Supabase.
4. Sign up with a real address, confirm it, reset the password, generate a recipe, scan a photo, and try the microphone on a phone.

Recipe generation allows up to 240 seconds per request (`maxDuration` in `src/app/api`). Lower it if your plan's limit is shorter. Any host that runs Node also works: `npm run build`, then `npm start`.

The app has no country restriction and follows each visitor's language, time zone, date and number format. Static files are served from Vercel's CDN everywhere; pages are made per person. Choose a Supabase region near most of your users and set the Vercel function region next to it: that distance decides how fast pages feel. Supabase offers read replicas on paid plans if one region stops being enough.

Before launch, add your own details to `src/app/privacy/page.tsx` (who runs the app, contact address, legal basis, retention) and have it checked for the places you serve. People can already download or delete their data from their profile.

**App stores.** The app installs from the browser as it is. For Google Play, wrap the deployed address as a Trusted Web Activity; for the App Store, use a native shell such as Capacitor. Both need your own developer accounts, and neither has been built or tried yet.

## World recipe library

Countries, cuisines, ingredients, cookbooks and recipes live in the database, not in the interface.

**First administrator.** Sign up in the app, then run this in Supabase's SQL editor. An **Admin** link appears in the menu.

```sql
insert into app_admins (user_id) select id from auth.users where email = 'you@example.com';
```

Administrators can add and edit everything, review submissions, import datasets, see gaps in coverage and restore earlier versions.

**What a label means.** The database enforces this, not just the interface.

| Label | Meaning |
| --- | --- |
| Verified traditional, verified regional | An administrator checked it against a source named on the recipe. Editing the recipe removes the label. |
| Home version | Written for PantryChef and not checked against a source. All the recipes that ship with the app are these. |
| From an open source | Imported from a dataset whose licence allows it, shown with its credit |
| Community recipe | Sent by a member and approved by an administrator |
| Modern adaptation, AI-generated | As named |

**Importing.** Admin > Import takes JSON, asks for the source and licence, skips duplicates and saves drafts. Only import what you may republish.

**Languages.** Interface texts are in `src/lib/i18n/messages`. `en.json` lists every text, including ones shown through a variable, which have to be added to it by hand. The translations are machine drafts: have a native speaker read each file before you promote that language. After changing English texts, fill the gaps with `npm run translate -- es` (needs `OPENAI_API_KEY`). To add a language, add it to `src/lib/i18n/languages.ts` and the loaders in `messages/index.ts`, insert it into the `languages` table, and give it voice phrases in `src/lib/voice/phrases.ts`. Anything untranslated appears in English. The admin pages, the privacy page and some validation messages are in English only. Recipes are translated by the AI the first time someone opens them in a language, then kept.

**Starting content** is in `content/`. After editing it, `UPDATE_SEED=1 npm test` rewrites the seed migration. That is only for databases that haven't run it yet; on a live one, use the admin pages.

## Test

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

The database and browser tests create accounts, so they need a **local** Supabase (Docker required). Start it, and put the URL and publishable key it prints in `.env.local`. The tests that need an administrator also use `psql`:

```bash
npx supabase start
```

```bash
npm run test:integration
```

```bash
npx playwright install chromium
```

```bash
npm run build
```

```bash
npm run test:e2e
```

The browser tests use a mock OpenAI (`tests/e2e/mock-openai.mjs`), so they cost nothing. They don't show how good real answers are.

GitHub runs all of these on every pull request and on `main` (`.github/workflows/checks.yml`).

## How it works

- **The app does the checking, not the model.** Match percentages, missing ingredients, unit conversion, allergies, expiry and timers are ordinary tested code in `src/lib/domain` and `src/lib/timers`. AI output is validated against a schema and then screened: recipes that conflict with an allergy or diet are discarded, and expired food is never sent.
- **Voice.** Commands are understood on the device first (`src/lib/voice`). Only what that can't handle goes to the AI, which can only return the same fixed set of commands. The microphone is off until you tap it, and recordings are never stored.
- **Privacy.** Row level security limits every table and photo to its owner. Photos live in a private bucket behind short-lived links. OpenAI requests are sent with `store: false`.
- **Another AI provider.** Implement `AIProvider` in `src/lib/ai/types.ts` and return it from `aiFor`.

## What browsers don't allow

- **Timers in the background.** The remaining time is always right, because it comes from the clock. The alarm can be late or silent if the phone is locked or the browser suspends the page. Cooking mode keeps the screen on where supported.
- **Reminders.** Expiry reminders appear when you open the app. There are no push notifications while it's closed.
- **Speech recognition.** Some browsers, such as Chrome, send speech to their own servers. Others have none; there the app records after a tap and transcribes through OpenAI. Filipino voices depend on the device.
- **Offline.** Opening pages needs a connection. Timers already on screen keep running.

**Allergies.** Foods known to contain an allergen are ruled out, even as optional ingredients. Packaged foods that vary by brand, and foods the app doesn't recognise, are listed under "Check the label". The lists are in `src/lib/domain/safety.ts` and `catalog.ts`; add foods there, with a test.

Allergy screening, food safety notes and nutrition figures are aids, not guarantees. Always check labels.
