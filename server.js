import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildMcpServer } from './mcp.js';
import {
  listProposals,
  getProposal,
  createProposal,
  updateProposal,
  deleteProposal,
  approveProposal,
  requestChanges,
  convertToInvoice,
  getSummaryStats
} from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(
  cors({
    origin: '*',
    exposedHeaders: ['Mcp-Session-Id', 'mcp-protocol-version'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'Mcp-Session-Id', 'mcp-protocol-version']
  })
);
app.use(express.json({ limit: '2mb' }));

function getBaseUrl(req) {
  if (process.env.PUBLIC_URL) {
    return process.env.PUBLIC_URL.replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

// ────────────────────────────────────────────────────────────────
// Remote MCP Endpoint (Streamable HTTP · Stateless · Zero AI)
// ────────────────────────────────────────────────────────────────
app.post('/mcp', async (req, res) => {
  const baseUrl = getBaseUrl(req);
  const server = buildMcpServer(baseUrl);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('MCP error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null
      });
    }
  }
});

app.get('/mcp', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const accept = req.get('accept') || '';
  if (accept.includes('text/html')) {
    return res.redirect('/?connect=1');
  }
  res.json({
    name: 'QuotePulse MCP Server',
    version: '1.0.0',
    transport: 'streamable-http',
    endpoint: `${baseUrl}/mcp`,
    aiInsideApp: false,
    message: 'Send JSON-RPC 2.0 POST requests to this endpoint, or connect it directly inside Claude → Settings → Connectors.',
    tools: [
      'create_proposal',
      'list_proposals',
      'get_proposal',
      'update_proposal',
      'mark_proposal_sent',
      'delete_proposal'
    ]
  });
});

app.delete('/mcp', (_req, res) => {
  res.status(200).json({ ok: true });
});

// ────────────────────────────────────────────────────────────────
// REST API (100% deterministic CRUD + e-signature + invoice state)
// ────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'quotepulse', aiInside: false, timestamp: new Date().toISOString() });
});

app.get('/api/mcp-info', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    baseUrl,
    mcpUrl: `${baseUrl}/mcp`,
    claudeCodeCmd: `claude mcp add --transport http quotepulse ${baseUrl}/mcp`,
    desktopConfig: {
      mcpServers: {
        quotepulse: {
          command: 'npx',
          args: ['-y', 'mcp-remote', `${baseUrl}/mcp`]
        }
      }
    }
  });
});

app.get('/api/stats', (_req, res) => {
  res.json(getSummaryStats());
});

app.get('/api/proposals', (req, res) => {
  const { status, search } = req.query;
  res.json({ proposals: listProposals({ status, search }), stats: getSummaryStats() });
});

app.get('/api/proposals/:id', (req, res) => {
  const p = getProposal(req.params.id);
  if (!p) return res.status(404).json({ error: 'Proposal not found' });
  res.json(p);
});

app.post('/api/proposals', (req, res) => {
  const created = createProposal(req.body || {}, 'web');
  res.status(201).json(created);
});

app.put('/api/proposals/:id', (req, res) => {
  const updated = updateProposal(req.params.id, req.body || {}, 'Web Editor');
  if (!updated) return res.status(404).json({ error: 'Proposal not found' });
  res.json(updated);
});

app.delete('/api/proposals/:id', (req, res) => {
  const ok = deleteProposal(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Proposal not found' });
  res.json({ ok: true });
});

app.post('/api/proposals/:id/approve', (req, res) => {
  const updated = approveProposal(req.params.id, req.body || {});
  if (!updated) return res.status(404).json({ error: 'Proposal not found' });
  res.json(updated);
});

app.post('/api/proposals/:id/request-changes', (req, res) => {
  const updated = requestChanges(req.params.id, req.body || {});
  if (!updated) return res.status(404).json({ error: 'Proposal not found' });
  res.json(updated);
});

app.post('/api/proposals/:id/invoice', (req, res) => {
  const updated = convertToInvoice(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Proposal not found' });
  res.json(updated);
});

// ────────────────────────────────────────────────────────────────
// Static Frontend + Clean Shareable Routes
// ────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

app.get('/p/:code', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'proposal.html'));
});

app.get('/pitch', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'pitch.html'));
});

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`QuotePulse running on http://localhost:${PORT}`);
  console.log(`Remote MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`AI inside app: NONE ($0.00/user AI cost)`);
});
