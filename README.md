# QuotePulse — Proposals & Invoices That Run on Claude (Zero AI Inside)

Built for the **Volopay Product & Tech Assignment** (*"Build a business that runs on Claude, with no AI inside it"*).

## What It Does
- **Claude does the thinking** (on the customer's own Claude plan — **$0.00 AI cost to us**): reads messy client emails or briefs, structures scope, deliverables, milestones, and pricing, and pushes a live proposal into QuotePulse via **MCP**.
- **QuotePulse does everything else** (100% deterministic Node.js + Express, **zero AI SDKs or API keys**):
  - Saves proposals persistently and serves a live auto-refreshing dashboard (`/`)
  - Lets humans edit every word, line item, quantity, rate, discount, tax, and milestone with instant recalculation
  - Publishes a permanent shareable client link (`/p/:code`) with **Approve & E-Sign**, **Request Changes**, **Audit Trail**, and **Print / Save PDF**
  - Converts approved proposals straight into numbered **Invoices** (`INV-2026-XXX`)
  - Includes a built-in **5-Minute Founder Pitch Deck** at `/pitch`

## Zero AI Verification
Check `package.json` — the only dependencies are:
- `@modelcontextprotocol/sdk` (official MCP transport)
- `express` (HTTP server)
- `cors` (cross-origin headers)
- `zod` (input schema validation)

No OpenAI, Anthropic, Gemini, LangChain, or any AI package or API key exists anywhere in this repo.

## MCP Endpoint & Tools
**Endpoint:** `https://<your-live-url>/mcp` (Streamable HTTP, stateless JSON-RPC 2.0)

| Tool | What Claude Can Do |
|---|---|
| `create_proposal` | Create a live proposal and return both edit & client approval links |
| `list_proposals` | Read live pipeline, statuses, totals, and filter by status/search |
| `get_proposal` | Fetch full proposal details, client comments, and e-signature |
| `update_proposal` | Edit discount, tax, line items, milestones, summary, or status |
| `mark_proposal_sent` | Mark a draft as sent and return the client link |
| `delete_proposal` | Remove a proposal by code or ID |

### Connect to Claude (3 Easy Ways)
1. **Claude.ai (Web / Desktop):** *Settings → Connectors → Add custom connector* → paste `https://<your-live-url>/mcp`
2. **Claude Code CLI:** `claude mcp add --transport http quotepulse https://<your-live-url>/mcp`
3. **Claude Desktop (`claude_desktop_config.json`):**
   ```json
   {
     "mcpServers": {
       "quotepulse": {
         "command": "npx",
         "args": ["-y", "mcp-remote", "https://<your-live-url>/mcp"]
       }
     }
   }
   ```

## Run Locally
```bash
npm install
npm start
# Open http://localhost:3000
# In another terminal: npm run test:mcp
```

## Deploy Live in 2 Minutes (Render Free Tier)
1. Push this `quotepulse` folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New → Blueprint** (or **Web Service** → Node).
3. Select the repo — `render.yaml` auto-configures `npm install` and `npm start` with health check `/api/health`.
4. Copy your live `https://quotepulse-xxxx.onrender.com` URL and submit:
   - **Live App:** `https://quotepulse-xxxx.onrender.com`
   - **MCP Link:** `https://quotepulse-xxxx.onrender.com/mcp`
   - **Pitch Deck:** `https://quotepulse-xxxx.onrender.com/pitch`
