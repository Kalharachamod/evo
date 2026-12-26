# EVO database & login (Supabase)

EVO uses **Supabase** (free tier) for farmer accounts and for keeping each farmer's data, so a farmer can sign in on any phone.

- **Login:** phone number + a 6-digit PIN.
  - Supabase Auth stores the PIN securely (hashed) and limits repeated wrong tries.
  - No SMS is sent, so it costs nothing.
- **Data:**
  - `profiles` holds the name, phone, country, district, crops and organic yes/no.
  - `farm_data` holds the fields, scans, pest scans, tasks, expenses, harvests and chat as one JSON document.
  - Row Level Security lets each farmer read and change only their own rows.
- **Offline:** the app keeps working without internet. Changes are saved to Supabase 2 seconds after they happen, or as soon as the phone is back online.

Without Supabase settings, EVO still works, but each farmer's data stays on that one phone and there is no sign-in.

## Setup (once, about 5 minutes)

1. **Create the project**
   - Go to <https://supabase.com> and sign in (free).
   - Click **New project** and pick the region closest to your users (e.g. Mumbai or Singapore for Sri Lanka).
   - Choose a database password and keep it safe.
2. **Create the tables**
   - Open **SQL Editor** and click **New query**.
   - Paste [`schema.sql`](schema.sql) and click **Run**.
3. **Allow phone + PIN sign-up**
   - Go to **Authentication → Sign In / Providers → Email**.
   - Make sure **Enable Email provider** is **on**.
   - Turn **Confirm email** **off**.
   - Why: EVO turns the phone number into a private login name (`94771234567@phone.evo-farm.app`). No email is ever sent, so a confirmation email would never arrive.
4. **Copy the keys**
   - Go to **Project Settings → API** and copy:
     - **Project URL**, e.g. `https://abcd1234.supabase.co`
     - the **anon public** key (it's safe in the app; Row Level Security protects the data)
5. **Add them to the app**
   - Open `apps/pwa/.env` and add:

     ```
     VITE_SUPABASE_URL=https://abcd1234.supabase.co
     VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
     ```

   - Restart the app's dev server (`npm run dev`).

Never put the **service_role** key in the app. It bypasses all security.

## Screens

| Screen | Path | What it does |
|---|---|---|
| Sign in | `/login` | Country, phone number, PIN |
| Create account | `/signup` | Name, country, district, phone, PIN (twice), crops, Normal or Organic only |
| Profile | `/profile` (Settings, or tap your name at the top) | Edit your details, or **Log out** |

## Forgot PIN

There is no SMS, so farmers can't reset the PIN themselves. An admin resets it in Supabase:
1. Go to **Authentication → Users**.
2. Find the user `<phone>@phone.evo-farm.app`.
3. Use **⋯ → Send password recovery**, or delete the user so the farmer can sign up again.

A self-service reset needs SMS (a paid gateway), which can be added later.

## Free tier limits

- 500 MB database and 50,000 monthly active users.
- Projects pause after one week without any activity. Open the dashboard and click **Restore** to wake one up.
