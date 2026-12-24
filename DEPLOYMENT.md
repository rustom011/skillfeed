# Deploying SkillFeed for Free (Supabase + Vercel)

SkillFeed is built to run comfortably within the **Supabase Free Tier** and **Vercel Hobby Plan** with zero paid add-ons. Follow this step-by-step guide to go live in ~10 minutes.

---

## Step 1: Create a Free Supabase Project

1. Sign up or log in at [https://supabase.com](https://supabase.com).
2. Click **New project**.
3. Choose an organization, give it a name (e.g., `skillfeed`), set a strong database password, and pick the region closest to you and your friends.
4. Click **Create new project** and wait ~2 minutes for provisioning.

---

## Step 2: Run the Database Schema (`supabase/schema.sql`)

1. In your Supabase dashboard, click **SQL Editor** in the left sidebar.
2. Click **+ New query**.
3. Open `supabase/schema.sql` from this project, copy the **entire contents**, and paste it into the editor.
4. Click **Run** (or press `Cmd+Enter` / `Ctrl+Enter`).
5. Confirm it succeeds with no errors. This single script creates:
   - All 16 tables with foreign keys, constraints, and performance indexes
   - Automatic `on_auth_user_created` profile creation trigger
   - Strict Row Level Security (RLS) policies on every table
   - Atomic `award_challenge_points` & `increment_daily_activity` RPC functions (prevents double-crediting and client-side point spoofing)
   - Storage buckets `post-images` (3 MB max) and `shared-pdfs` (10 MB max) with RLS policies

> **Tip:** If you ever need to double-check your storage buckets, go to **Storage** in the Supabase sidebar and verify that `post-images` and `shared-pdfs` appear as **Public** buckets.

---

## Step 3: Configure Supabase Authentication Settings

1. Go to **Authentication -> Sign In / Providers -> Email**.
2. Decide whether you want email confirmation for friends:
   - **Easiest for a small friend group (Recommended for quick start):** Toggle **Confirm email** OFF so friends can log in immediately after signing up.
   - **More secure:** Keep **Confirm email** ON (Supabase free tier sends limited confirmation emails per hour).
3. Go to **Authentication -> URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` during local testing (and update it to your Vercel URL `https://your-app.vercel.app` after deploying).
   - Under **Redirect URLs**, add:
     - `http://localhost:3000/auth/callback`
     - `https://your-app.vercel.app/auth/callback`

---

## Step 4: Copy Your Supabase API Keys

1. Go to **Project Settings -> API** (or **Connect -> API Keys**).
2. Copy these three values:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role / secret key** -> `SUPABASE_SERVICE_ROLE_KEY` (keep this private — never commit it to GitHub!)

---

## Step 5: Run Locally

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your values in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_EMAIL=your-email@gmail.com
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
3. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000). You will be redirected to `/login`.
5. Sign up using the **exact email** you put in `ADMIN_EMAIL` — SkillFeed automatically promotes that account to `admin`!

---

## Step 6: Make Someone Admin Manually (Optional SQL Fallback)

If you already signed up before setting `ADMIN_EMAIL`, or want to promote a co-admin later, run this in the Supabase **SQL Editor**:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE lower(email) = lower('friend@example.com');
```

---

## Step 7: Deploy to Vercel (Free Hobby Plan)

1. Push your code to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: SkillFeed"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
   *(Double-check that `.env.local` is ignored by `.gitignore` and NOT pushed!)*

2. Go to [https://vercel.com](https://vercel.com) and sign in with GitHub.
3. Click **Add New -> Project** and import your `skillfeed` repository.
4. Framework Preset is automatically detected as **Next.js**.
5. Expand **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_EMAIL`
   - `NEXT_PUBLIC_SITE_URL` (set to your final Vercel URL, e.g., `https://skillfeed.vercel.app`)
6. Click **Deploy**.
7. Once deployed, return to **Supabase -> Authentication -> URL Configuration** and update **Site URL** and **Redirect URLs** to match your live Vercel URL.

---

## Customizing Branding Later

To rebrand the entire app (name, tagline, descriptions, upload limits, badges, or code languages), edit a single file:

- `src/config/site.ts`

To change colors or add new themes/accent palettes, edit CSS custom properties in:

- `src/app/globals.css`

---

## Free-Tier Tips

- **Storage stays small:** SkillFeed automatically compresses uploaded post images and avatars in the browser using `browser-image-compression` before uploading to Supabase Storage (free tier gives 1 GB).
- **Supabase inactivity pause:** Free tier projects pause after 7 days of zero API activity. Your friend group posting daily keeps it permanently awake!
- **Next.js builds:** Run `npm run build` locally before pushing updates to verify zero TypeScript or ESLint errors.
