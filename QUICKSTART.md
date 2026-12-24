# NextMedal Quickstart Guide

Get NextMedal running in **5 minutes** with this step-by-step guide. Perfect for first-time users!

---

## ⚠️ Critical Requirements (Read First!)

**NextMedal requires specific versions of Node.js and package manager:**

### 1. Node.js 26 LTS (REQUIRED)

**Why?** NextMedal targets Node 26 LTS. The exact version is pinned in `.nvmrc`, and `package.json` requires `>=26.13.0 <27`.

**Check your version:**
```bash
node --version
# Should show v26.x.x
```

**Don't have Node 26?** Install it:
- **Recommended:** Use [nvm](https://github.com/nvm-sh/nvm) (version manager)
  ```bash
  # Install nvm, then:
  nvm install   # reads .nvmrc
  nvm use
  ```
- **Alternative:** Download from [nodejs.org](https://nodejs.org/) (choose the 26.x LTS version)

### 2. pnpm Package Manager (REQUIRED)

**Why?** This project uses `pnpm` for dependency management (NOT `npm` or `yarn`).

**The project will FAIL if you try to use npm or yarn.** 🚫

**Install pnpm:**
```bash
npm install -g pnpm
# Or using brew on macOS:
brew install pnpm
```

**Verify installation:**
```bash
pnpm --version
# Should show 10.x.x or higher
```

---

## Prerequisites Checklist

Before you begin, make sure you have:

- ✅ **Node.js 26 LTS** - `node --version` shows v26.x.x
- ✅ **pnpm** - `pnpm --version` works
- ✅ **Git** - [Download here](https://git-scm.com/) if needed
- ✅ **A Sanity account** - Free tier works! [Sign up](https://www.sanity.io/)

---

## Step 1: Clone & Install

```bash
# Clone the repository
git clone https://github.com/Medal-Social/NextMedal.git
cd NextMedal

# Install dependencies
pnpm install

# Pull agent skills from dependencies (writes AGENTS.md)
pnpm intent
```

The `pnpm intent` step runs [`@tanstack/intent install`](https://tanstack.com/intent), which writes a small managed block to `AGENTS.md` instructing your AI coding agent (Claude Code, Cursor, Copilot, etc.) how to discover and load skills shipped by your dependencies (e.g. `@medalsocial/sdk` ships skills for the `Medal` client + resources). Re-run after bumping any intent-enabled dependency.

---

## Step 2: Create a Sanity Project

You need a Sanity project to manage your content. Here's how:

### Option A: Use an Existing Project

If you already have a Sanity project:
1. Go to [sanity.io/manage](https://www.sanity.io/manage)
2. Find your **Project ID** and **Dataset name**
3. Skip to **Step 3** below

### Option B: Create a New Project

1. **Go to** [sanity.io/manage](https://www.sanity.io/manage)
2. **Click** "Create Project"
3. **Name** your project (e.g., "My NextMedal Site")
4. **Choose** a plan (free tier is fine)
5. **Note down** your **Project ID** (looks like `abc123xyz`)
6. Your dataset will be called `production` by default

7. **Configure CORS** (Important! ⚠️)
   - In your project settings, go to **API** → **CORS Origins**
   - Click **Add CORS Origin**
   - Enter: `http://localhost:3000`
   - Check **Allow credentials**
   - Click **Save**

   **Why?** Without this, you'll get blocked when accessing the Studio at `/studio`

---

## Step 3: Configure Environment Variables

1. **Copy** the example env file:
   ```bash
   cp .env.example .env.local
   ```

2. **Edit** `.env.local` and fill in these **required** values:

   ```bash
   # Your Sanity project ID (from Step 2)
   NEXT_PUBLIC_SANITY_PROJECT_ID=abc123xyz

   # Your dataset name (usually "production")
   NEXT_PUBLIC_SANITY_DATASET=production

   # Base URL for local development
   NEXT_PUBLIC_BASE_URL=http://localhost:3000
   ```

3. **Create a server-only Sanity API token** (required to run the app):
   - Go to [sanity.io/manage](https://www.sanity.io/manage) → Your Project → **API** → **Tokens**
   - Click **Add API Token**
   - Name: "NextMedal Read Token"
   - Permissions: **Viewer**
   - Add it to `.env.local` as `SANITY_API_READ_TOKEN`. Leave the `NEXT_PUBLIC_` prefix off. Next.js copies `NEXT_PUBLIC_` values into public JavaScript, which would publish the token.
     ```bash
     SANITY_API_READ_TOKEN=your_token_here
     ```
   Draft mode and visual editing read this token on the server (the draft-mode route and server actions). It is not passed to the browser. `pnpm dev` throws if it is missing. A production build can prerender published content without it, and the running server still needs it.

---

## Step 4: Validate Your Setup

Run the validation script to check everything is configured:

```bash
pnpm setup:check
```

✅ **If all checks pass**, you're ready to go!
❌ **If checks fail**, follow the fix instructions shown in the output

---

## Step 5: Start the Development Server

```bash
pnpm dev
```

Your site will be available at:
- **Frontend:** http://localhost:3000
- **Sanity Studio:** http://localhost:3000/studio

---

## Step 6: Access Sanity Studio & Deploy Schema

1. **Open** http://localhost:3000/studio in your browser

2. **Login** with your Sanity account (if prompted)

3. **Deploy your schema** (First time only):

   **Option A - Automatic (Recommended):**
   - The schema will auto-deploy when you first access the Studio
   - Just wait for it to load

   **Option B - Manual:**
   - Run in a separate terminal:
     ```bash
     npx sanity schema deploy
     ```

**If you get a CORS error:**
- Go to [sanity.io/manage](https://www.sanity.io/manage) → Your Project → **API** → **CORS Origins**
- Add `http://localhost:3000` with **Allow credentials** checked
- Refresh the Studio

---

## Step 7: Create Your First Page

1. **Open** http://localhost:3000/studio in your browser

2. **Login** with your Sanity account (if prompted)

3. **Create an index page:**
   - Click **"Create"** (or the + button)
   - Select **"Page"** from the document types
   - Fill in the fields:
     - **Title:** "Home" (or whatever you want)
     - **Slug:** Click "Generate" and it should create "home", then **change it to "index"**
     - **Add some modules** (optional - you can add a hero, text, images, etc.)

4. **Publish** the page:
   - Click the green **"Publish"** button in the top-right corner

5. **View your site:**
   - Go to http://localhost:3000
   - You should now see your homepage! 🎉

---

## What's Next?

### Explore the Studio

- Create more pages, article posts, events, documentation
- Upload images and videos
- Customize your content

### Customize Your Site

- **Schemas:** `src/sanity/schemaTypes/` - Define content structure
- **UI Components:** `src/ui/` and `src/components/ui/` - Reusable components
- **Pages:** `src/app/(frontend)/[locale]/` - Next.js routes
- **Styling:** Tailwind CSS is configured - edit classes directly

### Add More Features

- Enable **analytics** (Umami) - see `.env.example`
- Configure **i18n** - already set up for Norwegian and English!

---

## Troubleshooting

### "This project requires Node.js 26" error

**Problem:** You're using an older version of Node.js

**Solution:**
```bash
# Check your current version
node --version

# Install the Node version from .nvmrc using nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install   # reads .nvmrc
nvm use

# Verify
node --version
```

---

### "This project requires pnpm" or "npm/yarn not allowed" error

**Problem:** You tried to use npm or yarn instead of pnpm

**Solution:**
```bash
# Install pnpm globally
npm install -g pnpm

# Remove node_modules if they exist
rm -rf node_modules

# Install with pnpm
pnpm install

# Always use pnpm for this project:
pnpm dev          # NOT npm run dev
pnpm build        # NOT npm run build
```

**Why pnpm?** The project enforces pnpm because:
- Faster installs and less disk space
- Better dependency resolution
- The lockfile format is optimized for pnpm

---

### "pnpm command not found"

**Problem:** pnpm is not installed globally

**Solution:**
```bash
# Install pnpm
npm install -g pnpm

# Or with Homebrew (macOS/Linux)
brew install pnpm

# Verify
pnpm --version
```

---

### "Blocked by CORS policy" or Studio won't load

**Problem:** Your localhost origin is not allowed in Sanity

**Solution:**
```bash
# 1. Go to Sanity management console
open https://www.sanity.io/manage

# 2. Select your project
# 3. Navigate to: API → CORS Origins
# 4. Click: Add CORS Origin
# 5. Enter: http://localhost:3000
# 6. Check: ✅ Allow credentials
# 7. Click: Save
# 8. Refresh your Studio at /studio
```

**Common CORS origins you might need:**
- `http://localhost:3000` - Local development (REQUIRED)
- `http://localhost:3001` - Backup if port 3000 is in use
- Your production URL (e.g., `https://yourdomain.com`)

---

### Studio shows "Invalid credentials" or won't authenticate

**Problem:** CORS not configured or wrong project ID

**Solution:**
1. Verify your `NEXT_PUBLIC_SANITY_PROJECT_ID` in `.env.local` matches your project on sanity.io
2. Make sure CORS origin is added for `http://localhost:3000` (see above)
3. Try logging out and back in: Click your profile icon → Log out → Refresh page

---

### "Invalid environment variables" error

**Problem:** Missing or incorrect env vars in `.env.local`

**Solution:**
```bash
# Run the validation script
pnpm setup:check

# Fix any failed checks shown in the output
```

---

### Blank page at http://localhost:3000

**Problem:** No index page exists in Sanity

**Solution:**
1. Go to http://localhost:3000/studio
2. Create a Page document with slug = "index"
3. Publish it
4. Refresh http://localhost:3000

---

### "Project not found" in Sanity Studio

**Problem:** Wrong `NEXT_PUBLIC_SANITY_PROJECT_ID` in `.env.local`

**Solution:**
1. Check your Project ID at [sanity.io/manage](https://www.sanity.io/manage)
2. Update `.env.local` with the correct ID
3. Restart `pnpm dev`

---

### Changes not appearing on site

**Problem:** Content is a draft, not published

**Solution:**
1. Open http://localhost:3000/studio
2. Find your document
3. Click **"Publish"** (not just "Save")
4. Refresh your site

---

### Port 3000 already in use

**Problem:** Another app is using port 3000

**Solution:**
```bash
# Option 1: Stop the other app
lsof -ti:3000 | xargs kill

# Option 2: Use a different port
PORT=3001 pnpm dev
# Then visit http://localhost:3001
```

---

## Need More Help?

- 📖 **Full Documentation:** See [README.md](./README.md) and [CLAUDE.md](./CLAUDE.md)
- 🐛 **Report Issues:** [GitHub Issues](https://github.com/Medal-Social/NextMedal/issues)
- 💬 **Get Support:** [Medal Social](https://www.medalsocial.com)
- 📚 **Sanity Docs:** [sanity.io/docs](https://www.sanity.io/docs)
- 📚 **Next.js Docs:** [nextjs.org/docs](https://nextjs.org/docs)

---

**Built with ❤️ by [Medal Social](https://www.medalsocial.com) in Norway**
