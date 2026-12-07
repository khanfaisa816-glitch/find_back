# FindBack — Complete starter application

This package contains a complete React frontend wired to Supabase for the FindBack lost-and-found platform.

## 1. Put the files in your project

You can either:
- Extract this ZIP and use it as a fresh project, or
- Copy `src/`, `index.html`, `vite.config.js`, and `package.json` into your existing `findback` project.

Back up your current project before replacing files. Do not delete your Supabase project.

## 2. Install dependencies

Open the project folder in VS Code terminal and run:

```powershell
npm install
```

## 3. Configure Supabase

Create a file named `.env.local` in the project root (same folder as `package.json`):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Use your existing project URL and publishable key. Do not put a `service_role` or secret key in a Vite frontend.

Restart the development server after changing environment variables:

```powershell
npm run dev
```

## 4. Set up the database and image storage

In Supabase:
1. Open **SQL Editor**.
2. Create a new query.
3. Open `supabase/setup.sql` from this project.
4. Copy all SQL into the editor and run it.

The SQL creates/updates the tables, indexes, profile trigger, claim notifications, RLS policies, and the public `item-images` Storage bucket.

### Important if you already created tables

`CREATE TABLE IF NOT EXISTS` does not add missing columns to a table that already exists. If your existing tables were created with different columns, compare them with the SQL before proceeding. Do not drop existing tables just to make the script run.

## 5. Authentication settings

In Supabase Dashboard:
1. Open **Authentication → URL Configuration**.
2. Set Site URL to your local development URL, normally `http://localhost:5173`.
3. Add `http://localhost:5173/**` to Redirect URLs.
4. Under **Authentication → Sign In / Providers**, make sure Email is enabled.

If email confirmation is enabled, signup may ask the user to confirm their email before logging in. That is normal. For production, keep email confirmation enabled and configure your real deployed domain in URL Configuration.

## 6. Make your account an admin

First create your account through the app. Then run this in Supabase SQL Editor, replacing the email with your own login email:

```sql
update public.profiles
set is_admin = true
where email = 'your-email@example.com';
```

Refresh the app. You should now see the Admin panel in the sidebar.

Do not make arbitrary users admins.

## 7. Start the app

```powershell
npm run dev
```

Open the localhost URL shown by Vite, usually `http://localhost:5173`.

Before deployment, test:
- Sign up and log in
- Create a lost report
- Create a found report
- Upload an image
- Browse and search reports
- Open an item and submit a claim from a second account
- Approve/reject a claim as the item owner
- Check notifications
- Mark an item returned
- Admin moderation

## 8. Build and deploy

Run a production build:

```powershell
npm run build
```

If it succeeds, deploy the project to Vercel:
1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Project Settings → Environment Variables.
4. Deploy.
5. In Supabase Authentication → URL Configuration, change Site URL to your live domain and add the live domain to Redirect URLs.

## Features included

- Landing page
- Signup/login/logout
- Auth-protected workspace
- Dashboard
- Create lost/found reports
- Supabase Storage image upload
- Browse/search/filter
- Item detail page
- Submit claims
- Owner approve/reject claims
- Automatic claim notifications
- My reports and status updates
- User profile
- Admin moderation page

## Notes and limitations

- This is a functional MVP foundation, not a fully audited production marketplace.
- The item image bucket is public so report photos can display without signed URLs. Do not upload private documents, ID-card numbers, faces of children, or sensitive personal information.
- The app deliberately does not display users' email addresses publicly.
- Claims are protected by row-level security. The SQL's owner update policy is suitable for this MVP; for a high-security production release, restrict claim updates to the `status` field using a database function/RPC.
- The `is_admin` flag must only be changed by a trusted project owner from the Supabase SQL editor.
- Existing database schemas may need a careful migration if you already created tables using an earlier version.
