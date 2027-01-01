# What I need from you

## Now · Verify local Google sign-in

### 1. Google Cloud Console

Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients) in your Google Cloud project. Open or create an OAuth **Web application** client. Under **Authorized JavaScript origins**, add these three values, then save and copy the **Client ID**.

```text
http://localhost
http://localhost:5173
http://localhost:5174
```

If your OAuth audience is in Testing mode and Google blocks access, check that your Google account is allowed in the project's Audience settings. [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)

### 2. Dblue admin setup screen

On this computer, open [Dblue admin setup](http://localhost:5174/manage/setup). Fill in the fields below.

| Field | What to enter |
| --- | --- |
| Google client ID | The public Client ID copied from Google Cloud. It ends in `.apps.googleusercontent.com`. |
| Allowed origins | `http://localhost:5173, http://localhost:5174` |
| One-time setup secret | The value after `INITIAL_ADMIN_SETUP_TOKEN=` in `C:\F0526\Quest\dblue\.env.local`. Enter it directly in this field. |

Click **Continue to Google**, then sign in with the Google account you want to make the first administrator. When **Settings** opens, reply **“Local admin setup complete.”** If you hit an error, send the error message without the token or other credentials.

## Later · Connect hosted staging

Use the `main` branch for development and staging previews. Manually connect the GitHub repository to three Vercel projects with root directories `apps/api`, `apps/web`, and `apps/admin`. Set each project's Production Branch to `master`. Send me the three `main` preview URLs Vercel assigns. Use Vercel's assigned URLs for now. A custom domain, Cloudflare, SMTP, Drive, and Firebase are outside this immediate step.

Hosted database credentials and the separate staging setup token belong in the API project's secure Vercel environment settings when we reach that phase. Keep them out of chat, Git, and frontend settings.
