# Volopay Submission Guide — QuotePulse

Everything is built, tested (11/11 automated MCP + REST checks passed), and visually verified. You just need **~15 minutes** to:
1. Put QuotePulse live on the internet (**3 min**)
2. Record your 5-minute founder pitch video (**8–10 min**)
3. Submit the 3 links in Volopay's form (**2 min**)

---

## 1. Go Live in 3 Minutes (Free — Render.com)

The `quotepulse` folder already has `git init` done, `render.yaml`, and `Dockerfile`.

1. Create a new **public** GitHub repository named `quotepulse` at https://github.com/new (don't add README/.gitignore).
2. In PowerShell inside `c:\Users\hp\Desktop\DE_ASSIGN\quotepulse`, run:
   ```powershell
   git remote add origin https://github.com/<YOUR-USERNAME>/quotepulse.git
   git branch -M main
   git push -u origin main
   ```
3. Go to https://render.com → sign in with GitHub → **New → Web Service** → select your `quotepulse` repo:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
   - *(Or click **New → Blueprint** and it reads `render.yaml` automatically!)*
4. Once live (~2 minutes), copy your public URL, e.g.:
   - **Live App URL:** `https://quotepulse-xxxx.onrender.com`
   - **MCP Link:** `https://quotepulse-xxxx.onrender.com/mcp`
   - **Built-in Pitch Deck:** `https://quotepulse-xxxx.onrender.com/pitch`
   - *(Tip: Open the URL 2 minutes before recording so Render's free tier is already warm!)*

5. **Verify your live MCP URL** (optional, 10 seconds):
   ```powershell
   $env:TEST_URL="https://quotepulse-xxxx.onrender.com"
   npm run test:mcp
   ```

---

## 2. How to Submit the MCP Link (Copy-Paste Into Volopay Form)

```text
Remote MCP URL (Streamable HTTP, no auth required for demo):
https://<YOUR-LIVE-URL>/mcp

How to connect in Claude:
1. Open Claude (web or desktop) → Settings → Connectors → Add custom connector
2. Name: QuotePulse
3. Remote MCP Server URL: https://<YOUR-LIVE-URL>/mcp
4. Save, open any chat, and try:
   "Create a QuotePulse proposal for Priya Nair at Meridian Pay
   (priya@meridianpay.io) for a Mobile Checkout Redesign. Line items:
   UX Audit ($1,500), Interactive Prototype ($3,200), Design System
   Handoff ($1,800). Give a 5% early-sign discount, 50/50 terms,
   and 3 milestones across 4 weeks."
5. Open https://<YOUR-LIVE-URL> — it appears live on the dashboard!
   Click Edit to change anything, or open the client link to E-Sign
   and convert to an invoice.

Alternative (Claude Code CLI):
claude mcp add --transport http quotepulse https://<YOUR-LIVE-URL>/mcp
```

---

## 3. Timed 5-Minute Founder Pitch Script (Target: 4:45 — STRICTLY under 5:00!)

Open **two tabs** before hitting record on Loom / OBS:
- Tab 1: Your live **QuotePulse Pitch Deck** (`/pitch`)
- Tab 2: Your live **QuotePulse Dashboard** (`/`)
- Tab 3: **Claude** (already connected to your live `/mcp` URL!)

### [0:00 – 0:45] 1. Who You Are (45s)
> "Hi Volopay team — I'm Shristi Rajpoot, a Computer Science engineer and builder. Over the past few years I've focused on building practical end-to-end systems — from data pipelines and analytics models to full-stack web apps — products that turn messy operational workflows into reliable software. When I saw your brief — *build a business that runs on Claude, with zero AI inside it* — I loved it immediately because it flips the usual AI SaaS margin trap upside down."

### [0:45 – 1:15] 2. Your Best Work (30s)
> "One piece of work I'm proudest of is **[pick 1 real project — e.g., your FreshCart data pipelines / Roxiler full-stack app / Verdant Leaf MMM report]**. *[Share 1–2 concrete numbers: rows processed, latency, accuracy, or time saved.]* I like shipping things that work cleanly, handle edge cases, and actually tie back to business outcomes."

### [1:15 – 2:15] 3. Why QuotePulse Will Win (60s)
> "So I built **QuotePulse** — client proposals and invoices that run on Claude, with zero AI inside the app.
>
> Every freelancer, agency, and small B2B team pays $30 to $60 a month for tools like PandaDoc or HoneyBook — and still drafts scopes inside Claude anyway.
>
> Why can't they just use Claude? Because a Claude chat disappears when the tab closes. **A client cannot open a Claude thread, review line items, leave revision comments, e-sign, and get an invoice.**
>
> With QuotePulse, **Claude does all the thinking on the customer's own plan** — zero token cost to us. QuotePulse handles everything Claude can't: persistent storage, human editing, deterministic pricing math, a permanent client link, e-signature with audit trail, PDF export, and invoice conversion."

### [2:15 – 4:15] 4. Live Demo (2:00)
1. *(Switch to Claude — 30s)* Paste the Meridian Pay sample prompt → let Claude call `create_proposal` and return the edit + client links.
2. *(Switch to QuotePulse Dashboard — 45s)* Watch the new proposal pop onto the dashboard live with its **`✦ Claude MCP`** badge. Click **Edit**, change the discount from 5% to 10% (point out the live subtotal/tax/total recalculation — *zero AI!*), add or edit a line item, and click **Save Changes**.
3. *(Click **View ↗** to open `/p/CODE` — 35s)* Show the client-facing link, type a name, click **Approve & E-Sign**, and show the signed banner + audit trail. Head back and click **Convert to Invoice** (or show Print/Save PDF).
4. *(Optional 10s flex)* Ask Claude: *"What's my current QuotePulse pipeline?"* — it reads real live approved revenue via `list_proposals`!

### [4:15 – 4:50] 5. The Money (35s)
> "Here's why the business works financially: our **AI cost per customer is literally $0.00**. Hosting and storage cost around **10 to 15 cents per customer per month**, giving us roughly **98% gross margins**.
>
> We charge **Free** for 3 live proposals, **Pro at $19/month**, and **Team at $49/month** for 5 seats — undercutting legacy tools that bake in AI token markups.
>
> To get our **first 100 customers**, we'll list QuotePulse on MCP directories like Smithery and Glama, share 45-second 'Claude to signed invoice' demos on LinkedIn and X, and target indie agency communities.
>
> At **Year 1**: 400 paying customers ≈ **$9K MRR (~$110K ARR)**. At **Year 3**: 5,000 paying customers ≈ **$125K MRR (~$1.5M ARR)** — with near-zero marginal compute cost. Thanks for watching — the live app and MCP link are right in the submission!"
