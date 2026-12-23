import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  listProposals,
  getProposal,
  createProposal,
  updateProposal,
  deleteProposal,
  getSummaryStats,
  ALLOWED_STATUSES,
  ALLOWED_CURRENCIES
} from './store.js';

function formatMoney(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
  }
}

function summarizeProposal(p, baseUrl) {
  const shareUrl = `${baseUrl}/p/${encodeURIComponent(p.code)}`;
  const editUrl = `${baseUrl}/?edit=${encodeURIComponent(p.code)}`;
  return {
    id: p.id,
    code: p.code,
    title: p.title,
    clientName: p.clientName,
    clientCompany: p.clientCompany,
    clientEmail: p.clientEmail,
    status: p.status,
    source: p.source,
    currency: p.currency,
    validUntil: p.validUntil,
    subtotal: p.totals.subtotal,
    discountPct: p.discountPct,
    taxPct: p.taxPct,
    total: p.totals.total,
    formattedTotal: formatMoney(p.totals.total, p.currency),
    shareUrl,
    editUrl,
    signature: p.signature,
    commentsCount: (p.comments || []).length,
    updatedAt: p.updatedAt
  };
}

export function buildMcpServer(baseUrl) {
  const server = new McpServer({
    name: 'quotepulse',
    version: '1.0.0'
  });

  server.tool(
    'create_proposal',
    'Create a new live client proposal in QuotePulse (returns a shareable client approval/e-signature link and an edit link). Use this whenever the user asks to draft, send, or create a quote, scope, estimate, or proposal for a client.',
    {
      title: z.string().min(2).describe('Short project or proposal title, e.g. "Brand Identity Refresh"'),
      clientName: z.string().min(1).describe('Client contact full name'),
      clientCompany: z.string().optional().describe('Client company name'),
      clientEmail: z.string().optional().describe('Client email address'),
      senderName: z.string().optional().describe('Sender/studio name (defaults to Shristi Studio)'),
      currency: z.enum(ALLOWED_CURRENCIES).optional().default('USD'),
      validUntil: z.string().optional().describe('Expiry date in YYYY-MM-DD format'),
      paymentTerms: z.string().optional().describe('Payment terms, e.g. "50% upfront, 50% on launch (Net 15)"'),
      summary: z.string().optional().describe('Executive summary explaining project goal and value'),
      scopeNotes: z.string().optional().describe('Assumptions, exclusions, revision rounds, or handoff notes'),
      discountPct: z.number().min(0).max(100).optional().default(0),
      taxPct: z.number().min(0).max(100).optional().default(0),
      lineItems: z
        .array(
          z.object({
            title: z.string().min(1),
            description: z.string().optional().default(''),
            qty: z.number().min(0).default(1),
            rate: z.number().min(0)
          })
        )
        .min(1)
        .describe('Priced deliverables / line items'),
      milestones: z
        .array(
          z.object({
            title: z.string().min(1),
            due: z.string().optional().default('TBD'),
            pct: z.number().min(0).max(100).default(0)
          })
        )
        .optional()
        .default([])
        .describe('Optional delivery / payment schedule milestones')
    },
    async (args) => {
      const created = createProposal(args, 'claude-mcp');
      const summary = summarizeProposal(created, baseUrl);
      const text = [
        `✅ Proposal created in QuotePulse!`,
        `Code: ${summary.code}`,
        `Title: ${summary.title}`,
        `Client: ${summary.clientName}${summary.clientCompany ? ` (${summary.clientCompany})` : ''}`,
        `Total: ${summary.formattedTotal} (subtotal ${formatMoney(created.totals.subtotal, created.currency)}, discount ${created.discountPct}%, tax ${created.taxPct}%)`,
        `Status: ${summary.status}`,
        ``,
        `✏️ Review & Edit: ${summary.editUrl}`,
        `🔗 Client Approval Link: ${summary.shareUrl}`
      ].join('\n');

      return {
        content: [
          { type: 'text', text },
          { type: 'text', text: JSON.stringify(summary, null, 2) }
        ]
      };
    }
  );

  server.tool(
    'list_proposals',
    'List proposals in QuotePulse with their live statuses, totals, approval state, and pipeline summary. Filter optionally by status or search query.',
    {
      status: z.enum(['all', ...ALLOWED_STATUSES]).optional().default('all'),
      search: z.string().optional().describe('Search by client name, company, title, or code')
    },
    async ({ status, search }) => {
      const items = listProposals({ status, search }).map((p) => summarizeProposal(p, baseUrl));
      const stats = getSummaryStats();
      const lines = items.length
        ? items.map(
            (p) =>
              `• ${p.code} | ${p.title} — ${p.clientCompany || p.clientName} | ${p.formattedTotal} | [${p.status}] | ${p.shareUrl}`
          )
        : ['No matching proposals found.'];
      const header = `QuotePulse Pipeline: ${stats.totalCount} total · ${formatMoney(stats.pipeline)} pipeline · ${formatMoney(stats.won)} approved/invoiced · ${formatMoney(stats.awaiting)} awaiting response`;
      return {
        content: [{ type: 'text', text: `${header}\n\n${lines.join('\n')}` }]
      };
    }
  );

  server.tool(
    'get_proposal',
    'Retrieve the full details of a single QuotePulse proposal by code (e.g. "ACM-1042") or ID, including line items, milestones, comments, signature, and activity log.',
    {
      idOrCode: z.string().min(1).describe('Proposal code (e.g. ACM-1042) or internal ID')
    },
    async ({ idOrCode }) => {
      const p = getProposal(idOrCode);
      if (!p) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${idOrCode}" not found.` }]
        };
      }
      const shareUrl = `${baseUrl}/p/${encodeURIComponent(p.code)}`;
      const editUrl = `${baseUrl}/?edit=${encodeURIComponent(p.code)}`;
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ...p, shareUrl, editUrl }, null, 2)
          }
        ]
      };
    }
  );

  server.tool(
    'update_proposal',
    'Update an existing QuotePulse proposal (e.g. change discount, tax, line items, title, summary, payment terms, milestones, or status).',
    {
      idOrCode: z.string().min(1),
      title: z.string().optional(),
      summary: z.string().optional(),
      scopeNotes: z.string().optional(),
      paymentTerms: z.string().optional(),
      validUntil: z.string().optional(),
      discountPct: z.number().min(0).max(100).optional(),
      taxPct: z.number().min(0).max(100).optional(),
      currency: z.enum(ALLOWED_CURRENCIES).optional(),
      status: z.enum(ALLOWED_STATUSES).optional(),
      lineItems: z
        .array(
          z.object({
            title: z.string().min(1),
            description: z.string().optional().default(''),
            qty: z.number().min(0).default(1),
            rate: z.number().min(0)
          })
        )
        .optional(),
      milestones: z
        .array(
          z.object({
            title: z.string().min(1),
            due: z.string().optional().default('TBD'),
            pct: z.number().min(0).max(100).default(0)
          })
        )
        .optional(),
      activityNote: z.string().optional().describe('Short audit log message describing what changed')
    },
    async ({ idOrCode, ...patch }) => {
      const updated = updateProposal(idOrCode, patch, 'Claude (MCP)');
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${idOrCode}" not found.` }]
        };
      }
      const summary = summarizeProposal(updated, baseUrl);
      return {
        content: [
          {
            type: 'text',
            text: `Updated ${summary.code} (${summary.title}) — New total: ${summary.formattedTotal} [${summary.status}]\nEdit: ${summary.editUrl}\nClient Link: ${summary.shareUrl}`
          }
        ]
      };
    }
  );

  server.tool(
    'mark_proposal_sent',
    'Mark a draft proposal as sent and return its ready-to-share client approval link.',
    {
      idOrCode: z.string().min(1)
    },
    async ({ idOrCode }) => {
      const updated = updateProposal(
        idOrCode,
        { status: 'sent', activityNote: 'Marked as sent via Claude (MCP)' },
        'Claude (MCP)'
      );
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${idOrCode}" not found.` }]
        };
      }
      const summary = summarizeProposal(updated, baseUrl);
      return {
        content: [
          {
            type: 'text',
            text: `${summary.code} is now marked SENT.\nShare this link with ${summary.clientName}: ${summary.shareUrl}`
          }
        ]
      };
    }
  );

  server.tool(
    'delete_proposal',
    'Permanently delete a proposal from QuotePulse by code or ID.',
    {
      idOrCode: z.string().min(1)
    },
    async ({ idOrCode }) => {
      const ok = deleteProposal(idOrCode);
      if (!ok) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${idOrCode}" not found.` }]
        };
      }
      return {
        content: [{ type: 'text', text: `Deleted proposal ${idOrCode}.` }]
      };
    }
  );

  return server;
}
