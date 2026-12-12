# Deploying to Render

OnCallIQ runs as one Render web service. Express serves the API, Socket.IO and the
built React client from the same origin. [render.yaml](render.yaml) defines the service.

| Setting | Value |
| --- | --- |
| Build command | `npm ci --prefix client --include=dev && npm run build --prefix client && npm ci --prefix server --omit=dev` |
| Start command | `node server/src/server.js` |
| Health check path | `/api/health` |

Both commands run from the repository root.

## 1. Create a separate demo database

Do not reuse your development database.

1. In MongoDB Atlas, create a database user for the demo. Limit it to
   `readWrite` on a database named `oncalliq-demo`.
2. Copy the connection string and put the database name in its path:

   ```
   mongodb+srv://<user>:<password>@<cluster>/oncalliq-demo?retryWrites=true&w=majority
   ```

   Without a name in the path, MongoDB uses a database called `test`. URL-encode any
   special characters in the password.
3. Under **Network Access**, allow your own IP address (for seeding) and the outbound
   IP addresses Render lists for your service under **Connect > Outbound**. These appear
   once the service exists, so add them after step 3 if needed.

## 2. Seed it once, from your machine

The server never seeds on startup. Run the seed by hand, with the demo connection string
set in the shell. Shell variables take priority over `server/.env`.

PowerShell:

```powershell
cd server
npm ci
$env:MONGO_URI = '<demo connection string>'
$env:DEMO_MODE = 'true'
npm run seed
Remove-Item Env:MONGO_URI, Env:DEMO_MODE
```

Bash:

```bash
cd server
npm ci
MONGO_URI='<demo connection string>' DEMO_MODE=true npm run seed
```

Success prints a JSON summary of the created records. **Check that `MONGO_URI` is set
before you run it:** if it is missing, the seed uses the database in `server/.env`.

Running the seed again deletes the demo accounts' team and everything in it, then
recreates it. Other teams in that database are not touched.

## 3. Create the service

1. Push the repository, including `render.yaml`, to GitHub.
2. In Render, choose **New > Blueprint** and select the repository.
3. Enter the values Render asks for:

   | Variable | Value |
   | --- | --- |
   | `MONGO_URI` | The demo connection string from step 1 |
   | `JWT_SECRET` | A long random string, generated with the command below |
   | `CLIENT_ORIGIN` | The service's public URL, such as `https://oncalliq.onrender.com`, with no trailing slash |

   ```
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

4. Apply the Blueprint and wait for the deploy to go live.
5. Check the URL Render assigned. If the name was taken, it has a suffix: update
   `CLIENT_ORIGIN` under **Environment** and redeploy.

`render.yaml` sets the remaining variables:

| Variable | Value | Purpose |
| --- | --- | --- |
| `NODE_VERSION` | `22` | Matches CI |
| `NODE_ENV` | `production` | Serves the client and marks cookies `Secure` |
| `DEMO_MODE` | `true` | Lets the demo accounts sign in |
| `VITE_DEMO_MODE` | `true` | Shows the demo account buttons; read at build time |

Render provides `PORT`. Do not set it.

## 4. Check the deployment

1. `https://<your-service>/api/health` returns `{"status":"ok"}`.
2. Sign in with the **Admin** demo button.
3. Open `/schedule` and refresh. The page should load again, not return a 404.
4. In a second browser, sign in as the engineer currently on call. As Admin, choose
   **Incidents > Fire test alert**. The engineer's notification bell should update
   without a refresh.

## Things to know

- **Demo accounts are public.** Anyone with the URL can sign in as the demo admin. For
  real users, set `DEMO_MODE` and `VITE_DEMO_MODE` to `false` and rebuild.
- **The free plan sleeps when idle.** The first request afterwards is slow, and incident
  escalation does not run while the service is asleep. Use a paid plan to avoid this.
- **Run one instance.** Socket.IO rooms and rate limits are held in memory.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `vite: not found` during the build | `--include=dev` is missing from the build command |
| `Failed to connect to MongoDB` | Wrong `MONGO_URI`, or Render's IP addresses are not allowed in Atlas |
| Demo buttons are missing | `VITE_DEMO_MODE` was not `true` at build time; fix it and rebuild |
| Demo sign-in is rejected | `DEMO_MODE` is not `true`, or the database was not seeded |
