MGA MAOT NGA DAGWAY ♡ — SETUP GUIDE

FILES
- index.html: website structure
- style.css: romantic pink design
- config.js: Supabase project URL and public anon/publishable key
- app.js: login, upload, gallery, preview, delete
- supabase-setup.sql: database, private bucket and security policies

1) CREATE A SUPABASE PROJECT
- Go to https://supabase.com and create a free project.
- Open Project Settings > API (or API Keys).
- Copy the Project URL and the public anon/publishable key.
- Open config.js and replace:
    https://YOUR-PROJECT-REF.supabase.co
    YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
  Do NOT put a service_role/secret key in config.js.

2) CREATE TWO LOGIN ACCOUNTS
- In Supabase Dashboard, open Authentication > Users.
- Add user #1 with your email and a password.
- Add user #2 with your girlfriend's email and a password.
- Confirm/verify both accounts in the dashboard if needed.
- Keep public sign-ups disabled (Authentication > Sign In / Providers or Auth settings).
- Copy each user's UUID from the Users page.

3) CREATE DATABASE + PRIVATE STORAGE
- Open SQL Editor > New query.
- Paste all contents of supabase-setup.sql and run it.
- At the bottom of that SQL file, replace the two example UUID/email values with the actual user IDs and emails.
- Run that INSERT statement separately after the main SQL has completed.
- Check Storage: bucket "couple-memories" must be PRIVATE (not public).

4) RUN THE WEBSITE
- Open the project folder in VS Code.
- Install/use the Live Server extension.
- Right-click index.html > Open with Live Server.
- Sign in using one of the two accounts you created.
- Test photo upload, video upload, preview and delete.

5) PUBLISH IT FREE (OPTIONAL)
- Upload these files to a GitHub repository.
- In GitHub, open Settings > Pages.
- Choose Deploy from a branch, select main and /(root), then Save.
- Wait for the published Pages URL and open it.
- Add your published website URL to Supabase Authentication > URL Configuration > Site URL.
- Add the URL to Redirect URLs if you later enable email-based auth flows.
- Do not publish supabase-setup.sql with real private data in it. The provided file has placeholders only.

SECURITY NOTES
- The website uses a public anon/publishable key. This key is designed to be used in browser apps; the database and storage RLS policies are what protect your files.
- NEVER put the Supabase service_role key or secret key in HTML/JS.
- The bucket is private. The app creates temporary signed links for previews.
- Only the two user IDs inserted into public.app_members can access the gallery through these policies.
- Do not share your passwords. Use unique passwords and enable two-factor authentication on your email account.
- Current upload cap in this starter: 50 MB per file. Large videos may take time and use the free storage allowance.
- Supabase free storage quota is limited and may change; check your dashboard's current plan limits.
