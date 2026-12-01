# Move ABRE CRM from Render + Neon to Azure

A step-by-step guide for doing this in the Azure portal, no command line on your own computer needed.
Everything for ABRE goes into **one new resource group, `abre-rg`**, kept apart from `prezlo-prod-rg` and `prezloDatabase`.
The person you give access to will only see `abre-rg` (Part 6).

What you end up with:

| Piece | Azure service | Rough monthly cost |
|---|---|---|
| The CRM (website + API) | App Service, Linux, **Basic B1** | about $13 |
| The database | Azure Database for PostgreSQL flexible server, **Burstable B1ms**, 32 GB | about $15 to $20 |

Keep Render and Neon running until Part 5 is done. Nothing is switched off until the new one works.

---

## Part 0. Push the code changes to GitHub (2 minutes)

The ABRE code was updated so it runs on Azure:

- `server/db.ts` uses the standard PostgreSQL driver (works with Neon and Azure, so Render keeps working too).
- `server/production.ts` listens on the port Azure gives it.
- `server/crmRoutes.ts` keeps import files in a temporary folder that is always writable.
- `package.json` adds the `pg` package.

In **GitHub Desktop**: choose the `ABRE` repository, commit, then **Push origin**.

---

## Part 1. Create the resource group (1 minute)

1. In the Azure portal, open **Resource groups** and click **+ Create**.
2. Subscription: **Azure subscription 1**.
3. Resource group: **`abre-rg`**.
4. Region: **(Middle East) UAE North** (closest to the team in Dubai).
5. **Review + create**, then **Create**.

---

## Part 2. Create the database (10 minutes, mostly waiting)

1. In the top search bar, type **Azure Database for PostgreSQL flexible servers** and open it. Click **+ Create**.
2. **Basics**
   - Resource group: **`abre-rg`**
   - Server name: **`abre-db`** (if taken, add something, e.g. `abre-db-crm`). Write it down.
   - Region: **UAE North**
   - PostgreSQL version: **the same version Neon uses**. In the Neon console, open your project; the version shows on the dashboard or in Settings (for example 16 or 17). Pick the same number.
   - Workload type: **Development**. Then **Configure server**: Compute tier **Burstable**, size **Standard_B1ms**, storage **32 GiB**. Save.
   - Authentication: **PostgreSQL authentication only**.
   - Admin username: **`abreadmin`**. Password: create a strong one and **save it in your password manager**.
3. **Networking**
   - Connectivity: **Public access (allowed IP addresses)**.
   - Tick **Allow public access from any Azure service within Azure to this server** (lets the web app and Cloud Shell connect).
4. **Review + create**, then **Create**. Wait until it says the deployment is complete, then **Go to resource**.
5. In the server's left menu, open **Databases**, click **+ Add**, name it **`abre`**, **Save**.

Your Azure database address (keep it, you need it twice):

```
postgresql://abreadmin:YOUR_PASSWORD@abre-db.postgres.database.azure.com:5432/abre?sslmode=require
```

Replace `abre-db` with your server name and `YOUR_PASSWORD` with the password. If the password has symbols like `@ # / : ?`, either choose one without them, or replace each with its code (`@` is `%40`, `#` is `%23`).

---

## Part 3. Create the web app and connect GitHub (10 minutes)

1. Search **App Services**, click **+ Create**, then **Web App**.
2. **Basics**
   - Resource group: **`abre-rg`**
   - Name: **`abre-crm`** (the address becomes `abre-crm.azurewebsites.net`; add something if taken)
   - Publish: **Code**
   - Runtime stack: **Node 20 LTS**
   - Operating system: **Linux**
   - Region: **UAE North**
   - Pricing plan: **Create new**, name it `abre-plan`, then pick **Basic B1** (avoid Free: it sleeps and stops ABRE's automations).
3. **Deployment** tab
   - Continuous deployment: **Enable**.
   - Sign in to GitHub when asked, then Organization **`lopty`**, Repository **`ABRE`**, Branch **`main`**.
   - This adds a GitHub Action to the repository: every push to `main` deploys automatically.
4. **Review + create**, then **Create**, then **Go to resource**.

### Settings the app needs

5. Left menu: **Settings → Environment variables**. Add each setting with **+ Add**:
   - Open your Render service, **Environment** tab, and copy **every** variable across with the same name and value
     (for example `JWT_SECRET`, `OPENAI_API_KEY`, `TAVILY_API_KEY`, `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `TELEGRAM_BOT_TOKEN`, `ADMIN_SECURITY_KEY`, `APP_URL`, Google or Microsoft keys if present).
   - **Except `DATABASE_URL`**: for now keep Neon's value here too, so you can test the app first. You switch it in Part 5.
   - If `APP_URL`, `BASE_URL` or `PLATFORM_URL` point to the Render address, change them to `https://abre-crm.azurewebsites.net` (or your own domain later).
   - Add **`NODE_ENV`** = `production`.
   - Click **Apply** at the bottom, then **Confirm**.
6. Left menu: **Settings → Configuration**, tab **General settings**:
   - Startup Command: **`npm start`**
   - Always on: **On** (keeps ABRE's scheduled automations running)
   - **Save**.

### Watch the first deploy

7. Left menu: **Deployment Center → Logs**. The first run takes about 5 to 10 minutes (it installs and builds ABRE).
   You can also watch it on GitHub: `github.com/lopty/ABRE` → **Actions**.
8. When it shows **Success**, open **Overview → Default domain** (`https://abre-crm.azurewebsites.net`).
   Sign in and check a few pages. At this point it still reads the Neon database.

If the site does not load, open **Monitoring → Log stream** to see the error.

---

## Part 4. Copy the data from Neon to Azure (10 minutes)

Do this when the team is not using ABRE (evening), so nothing new is written to Neon during the copy.

1. In **Neon**: open the project, **Connection details**, turn **off** "Pooled connection", and copy the connection string.
2. In the Azure portal, click the **Cloud Shell** icon in the top bar (the `>_` square), choose **Bash**. If asked about storage, choose "No storage account required".
3. Paste these lines one at a time, putting your own addresses between the quotes:

   ```bash
   export NEON_URL='postgresql://...neon.tech/...?sslmode=require'
   export AZURE_URL='postgresql://abreadmin:YOUR_PASSWORD@abre-db.postgres.database.azure.com:5432/abre?sslmode=require'

   pg_dump "$NEON_URL" --no-owner --no-privileges --format=custom --file=abre.dump
   pg_restore --no-owner --no-privileges --dbname="$AZURE_URL" abre.dump
   ```

4. Check the copy (both numbers should match):

   ```bash
   psql "$NEON_URL"  -c "select count(*) from users;"
   psql "$AZURE_URL" -c "select count(*) from users;"
   ```

**If `pg_dump` says "server version mismatch"**: Cloud Shell's tool is older than your Neon database. Use the database's own migration tool instead:
open the Azure database server, left menu **Migration**, **+ Create**, source type **Other / on-premises PostgreSQL**, and enter Neon's host, user, password and database from its connection string. Choose **Offline** migration.

---

## Part 5. Switch ABRE to the Azure database (2 minutes)

1. Web app **abre-crm**, **Settings → Environment variables**, edit **`DATABASE_URL`** and paste the Azure address from Part 2. **Apply**, **Confirm**. The app restarts by itself.
2. Open the site, sign in, check leads, deals and the CRM pages show your data.
3. If you used a custom domain on Render, add it in the web app under **Settings → Custom domains** and update the DNS record it shows you.
4. When everything has worked for a few days: suspend the Render service, and pause or delete the Neon project. Keep `abre.dump` (download it from Cloud Shell with **Manage files → Download**) as a backup.

---

## Part 6. Give one person access to ABRE only

They will see `abre-rg` and nothing else in your Azure account (not Prezlo).

1. If they are not in your Azure directory yet: search **Microsoft Entra ID**, **Users**, **+ New user**, **Invite external user**, enter their email, **Invite**. They accept the email invitation.
2. Open **Resource groups → `abre-rg` → Access control (IAM)**, **+ Add → Add role assignment**.
3. Role: choose one
   - **Contributor**: they can manage the web app and database inside `abre-rg` (restart, settings, logs, scaling). They cannot give access to anyone else. Note they could also create new paid resources inside `abre-rg`.
   - Stricter option: **Website Contributor** on the web app `abre-crm` only (do steps 2 to 4 on the web app instead of the resource group). They can then manage the app but not the database.
4. **Members**: **+ Select members**, pick their account, **Review + assign**.

To remove access later: same **Access control (IAM)** page, **Role assignments**, select them, **Remove**.
For code access, invite them separately to the GitHub repository `lopty/ABRE` (Settings → Collaborators).

---

## Deploying code changes

Azure does not build ABRE itself. Its build step (`npm run build:azure`) only installs packages,
and the app starts from the ready-made folder `azure-deploy/`, so the web app's Startup Command must be:
`NODE_ENV=production node azure-deploy/dist/production.mjs`

1. On your computer, in the ABRE folder, run `npm run build:azure-deploy`. It builds ABRE and refreshes `azure-deploy/`.
2. Commit and push in GitHub Desktop (include the `azure-deploy` changes).
3. In the Azure portal: **abre-crm → Deployment Center → Sync** (if it does not start by itself). Azure installs the server packages and starts the app.

---

## Good to know

- **Lead research scraper** (Python): the production server does not start it, on Render or on Azure, so nothing changes. Lead research works the same as it does today.
- **Replit-only features** (email image uploads to Replit storage, and Google Calendar, Outlook or Asana through Replit connectors) did not work on Render either and do not work on Azure. They can be rebuilt on Azure Blob Storage and direct sign-in later if the team needs them.
- **Costs**: both services above are billed monthly. To pause costs you can stop the web app and the database server from their Overview pages.
