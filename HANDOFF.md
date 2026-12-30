# Walrath website: owner handoff

**Who owns it:** once the project is paid for, everything here belongs to Walrath: code, design, photos and words. Put each account below in a Walrath name and email.

## Changing the site
Go to `/admin` and sign in. Click what you want to change, then press **Review and publish**. It goes live in about a minute. Every published version is kept under History.

| To change | Use |
|---|---|
| Any words or photo | Pages |
| A product, or which yards sell it | Products |
| Jobs and the Paylocity link | Careers |
| Delivery questions, rental machines, PDFs, reviews | The screen with that name |
| Phones, emails, addresses, hours | Locations and hours |
| Holiday notice | Announcement |
| New project, page or blog post | Add a page or post |
| Google title and description | Pages, open the page, Google listing |
| Who receives each contact form | Form emails |
| Google Tag Manager and Klaviyo | Tracking and email list |

Ask a developer for design changes, new features, or changes to the calculator and form fields.

## Accounts
| Account | What it does |
|---|---|
| GitHub | Holds the site and every past version |
| Vercel | Hosts the site |
| Resend | Sends the contact form emails |
| Domain (GoDaddy) | tewalrath.com |
| Google Tag Manager | Analytics, Clarity, Meta Pixel |
| Klaviyo | Email list |
| Bulk Delivery Pro | Online ordering, separate from this site |

## For a developer
Plain HTML, CSS and JavaScript. No build step. `node tools/dev-server.mjs` runs the site and admin locally. Settings are in `ADMIN-SETUP.md`. After adding photos by hand, run `python3 tools/make-images.py`, then `node tools/make-manifest.mjs`. If you change a `.css` or `.js` file, raise its `?v=` number.
