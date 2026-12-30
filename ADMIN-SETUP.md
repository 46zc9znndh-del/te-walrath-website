# Turning the admin on

The admin lives at `/admin`. Until these settings exist it runs in practice mode: every tool works, nothing can be published.

1. **Make a GitHub token.** GitHub > Settings > Developer settings > Fine-grained tokens. Only this repository, permission "Contents: Read and write", nothing else. Note the expiry date.
2. **Make the logins.** Run `node tools/make-admin-login.mjs` and type each person's email, first name and a password of 12+ characters. It prints `ADMIN_USERS` and `ADMIN_SECRET`.
3. **Add five environment variables in Vercel** (Project > Settings > Environment Variables), for the environment that serves the site:
   - `GITHUB_TOKEN`: from step 1
   - `GITHUB_REPO`: `46zc9znndh-del/te-walrath-website`
   - `GITHUB_BRANCH`: the branch the site deploys from
   - `ADMIN_USERS` and `ADMIN_SECRET`: from step 2
4. **Redeploy.** `/admin` now asks for a sign-in.

## Turning the contact forms on

1. Make a Resend account for Walrath and add the domain `tewalrath.com`. Resend lists DNS records to add where the domain is managed. They only add sending; they don't touch Walrath's normal email.
2. Add two more environment variables in Vercel, then redeploy:
   - `RESEND_API_KEY`: a key with sending access only
   - `FORM_FROM`: for example `Walrath Website <website@tewalrath.com>`
3. In the admin, open Form emails and set who gets each one. **Make the GitHub repository private first**, because these addresses are saved in it.

Until then, the forms ask visitors to call.

## How publishing works

Each publish is one commit starting with `[admin]`. To change a password, run step 2 again and replace `ADMIN_USERS`; the old sign-in stops working at once.

Good to know
- Pull before you edit by hand, because the admin commits to the same branch.
- After adding pages or photos by hand, run `node tools/make-manifest.mjs` (only practice mode uses it).
- The admin can only write pages, `data/site.json`, `api/_lib/forms.json`, `sitemap.xml` and uploads. It can't touch code, styles or settings.
- Try it on your computer: `node tools/dev-server.mjs`, then open http://localhost:5173/admin. Publishing there changes your local files.
