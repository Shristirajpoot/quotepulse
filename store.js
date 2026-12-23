import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'proposals.json');

export const ALLOWED_STATUSES = ['draft', 'sent', 'approved', 'changes_requested', 'invoiced'];
export const ALLOWED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'SGD'];

export function computeTotals(proposal) {
  const items = Array.isArray(proposal.lineItems) ? proposal.lineItems : [];
  const subtotal = items.reduce((sum, item) => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    return sum + Math.round(qty * rate * 100) / 100;
  }, 0);
  const discountPct = Math.min(100, Math.max(0, Number(proposal.discountPct) || 0));
  const discountAmount = Math.round(subtotal * (discountPct / 100) * 100) / 100;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxPct = Math.min(100, Math.max(0, Number(proposal.taxPct) || 0));
  const taxAmount = Math.round(taxable * (taxPct / 100) * 100) / 100;
  const total = Math.round((taxable + taxAmount) * 100) / 100;
  return { subtotal, discountAmount, taxAmount, total };
}

function makeCode(clientName) {
  const prefix = (clientName || 'QP')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3) || 'QP';
  const num = Math.floor(1000 + crypto.randomInt(9000));
  return `${prefix}-${num}`;
}

function makeSeedProposals() {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'prop-acme-1042',
      code: 'ACM-1042',
      title: 'Q1 Finance Automation & Onboarding Portal',
      clientName: 'Acme Logistics',
      clientEmail: 'maya.patel@acmelogistics.io',
      clientCompany: 'Acme Logistics Pvt. Ltd.',
      senderName: 'Shristi Studio',
      senderEmail: 'hello@quotepulse.app',
      currency: 'USD',
      status: 'approved',
      source: 'claude-mcp',
      validUntil: new Date(now + 21 * day).toISOString().slice(0, 10),
      paymentTerms: '50% upfront on approval, 50% on launch (Net 15).',
      summary:
        'A streamlined vendor onboarding and automated payout reconciliation workflow designed to cut manual finance close time by 60% in Q1.',
      scopeNotes:
        'Includes two rounds of stakeholder review, staging environment validation, and a 30-day post-launch handoff window.',
      discountPct: 5,
      taxPct: 0,
      lineItems: [
        { id: 'li-1', title: 'Discovery & Workflow Mapping', description: 'Stakeholder interviews and AP/AR process blueprint', qty: 1, rate: 1200 },
        { id: 'li-2', title: 'Onboarding Portal Build', description: 'Self-serve vendor KYC form, approval routing & audit log', qty: 1, rate: 4800 },
        { id: 'li-3', title: 'QA, Launch & Team Training', description: 'End-to-end testing, deployment & 90-minute live walkthrough', qty: 1, rate: 1400 }
      ],
      milestones: [
        { id: 'ms-1', title: 'Kickoff & Architecture Sign-off', due: 'Week 1', pct: 50 },
        { id: 'ms-2', title: 'Staging Review & UAT', due: 'Week 4', pct: 25 },
        { id: 'ms-3', title: 'Production Launch & Training', due: 'Week 6', pct: 25 }
      ],
      signature: {
        signerName: 'Maya Patel',
        signerTitle: 'VP Finance, Acme Logistics',
        signedAt: new Date(now - 2 * day).toISOString()
      },
      comments: [
        {
          id: 'cm-1',
          author: 'Maya Patel',
          role: 'client',
          text: 'Scope looks crisp. Approved — excited to kick off Monday!',
          createdAt: new Date(now - 2 * day).toISOString()
        }
      ],
      activity: [
        { id: 'act-1', text: 'Created via Claude (MCP)', at: new Date(now - 6 * day).toISOString() },
        { id: 'act-2', text: 'Edited discount to 5% by Shristi', at: new Date(now - 5 * day).toISOString() },
        { id: 'act-3', text: 'Sent client link to maya.patel@acmelogistics.io', at: new Date(now - 5 * day).toISOString() },
        { id: 'act-4', text: 'Approved & signed by Maya Patel', at: new Date(now - 2 * day).toISOString() }
      ],
      invoiceNumber: null,
      createdAt: new Date(now - 6 * day).toISOString(),
      updatedAt: new Date(now - 2 * day).toISOString()
    },
    {
      id: 'prop-nimbus-2081',
      code: 'NIM-2081',
      title: 'Brand Identity Refresh & Pitch Deck System',
      clientName: 'Nimbus Coffee',
      clientEmail: 'dev@nimbuscoffee.co',
      clientCompany: 'Nimbus Roasters Co.',
      senderName: 'Shristi Studio',
      senderEmail: 'hello@quotepulse.app',
      currency: 'USD',
      status: 'sent',
      source: 'claude-mcp',
      validUntil: new Date(now + 14 * day).toISOString().slice(0, 10),
      paymentTerms: '40% deposit to begin, 60% prior to final source handoff.',
      summary:
        'A cohesive visual identity refresh and modular Series A investor deck system built for Nimbus Roasters ahead of its Q2 retail expansion.',
      scopeNotes:
        'Deliverables delivered as editable Figma components, PDF exports, and print-ready vector brand marks.',
      discountPct: 0,
      taxPct: 8,
      lineItems: [
        { id: 'li-4', title: 'Visual Identity System', description: 'Logo refinement, color tokens, type scale & packaging guide', qty: 1, rate: 2600 },
        { id: 'li-5', title: 'Modular Investor Pitch Deck', description: '18 master slides in Figma + data visualization templates', qty: 1, rate: 1600 },
        { id: 'li-6', title: 'Social Launch Kit', description: '12 reusable campaign templates for Instagram & LinkedIn', qty: 1, rate: 600 }
      ],
      milestones: [
        { id: 'ms-4', title: 'Moodboard & Direction Lock', due: 'Week 1', pct: 40 },
        { id: 'ms-5', title: 'Identity & Slide System Draft', due: 'Week 3', pct: 30 },
        { id: 'ms-6', title: 'Final Files & Guidelines', due: 'Week 4', pct: 30 }
      ],
      signature: null,
      comments: [],
      activity: [
        { id: 'act-5', text: 'Created via Claude (MCP)', at: new Date(now - 3 * day).toISOString() },
        { id: 'act-6', text: 'Marked as sent — awaiting client approval', at: new Date(now - 1 * day).toISOString() }
      ],
      invoiceNumber: null,
      createdAt: new Date(now - 3 * day).toISOString(),
      updatedAt: new Date(now - 1 * day).toISOString()
    },
    {
      id: 'prop-vertex-3015',
      code: 'VER-3015',
      title: 'Analytics Warehouse & Executive KPI Dashboard',
      clientName: 'Vertex Health',
      clientEmail: 'arjun.rao@vertexhealth.in',
      clientCompany: 'Vertex Health Labs',
      senderName: 'Shristi Studio',
      senderEmail: 'hello@quotepulse.app',
      currency: 'USD',
      status: 'changes_requested',
      source: 'web',
      validUntil: new Date(now + 10 * day).toISOString().slice(0, 10),
      paymentTerms: 'Net 15 on milestone completion.',
      summary:
        'Unifies CRM, billing, and clinic utilization logs into a single daily-refreshed dashboard so leadership tracks unit economics without spreadsheet exports.',
      scopeNotes:
        'Includes automated data quality alerts and SQL documentation for internal handoff.',
      discountPct: 0,
      taxPct: 0,
      lineItems: [
        { id: 'li-7', title: 'Data Pipeline & Warehouse Setup', description: 'Automated ETL sync from billing & booking APIs', qty: 1, rate: 3200 },
        { id: 'li-8', title: 'Executive KPI Dashboard', description: 'Revenue, retention, cohort margin & branch drilldowns', qty: 1, rate: 2200 }
      ],
      milestones: [
        { id: 'ms-7', title: 'Schema & Connectors Live', due: 'Week 2', pct: 50 },
        { id: 'ms-8', title: 'Dashboard Sign-off', due: 'Week 4', pct: 50 }
      ],
      signature: null,
      comments: [
        {
          id: 'cm-2',
          author: 'Arjun Rao',
          role: 'client',
          text: 'Can we add a clinic-level refund tracker as a separate line item?',
          createdAt: new Date(now - 14 * 3600000).toISOString()
        }
      ],
      activity: [
        { id: 'act-7', text: 'Created in QuotePulse web editor', at: new Date(now - 4 * day).toISOString() },
        { id: 'act-8', text: 'Client requested changes: add refund tracker', at: new Date(now - 14 * 3600000).toISOString() }
      ],
      invoiceNumber: null,
      createdAt: new Date(now - 4 * day).toISOString(),
      updatedAt: new Date(now - 14 * 3600000).toISOString()
    }
  ];
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = { proposals: makeSeedProposals() };
    writeAtomic(seed);
  }
}

function readRaw() {
  ensureStore();
  try {
    const text = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.proposals)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const seed = { proposals: makeSeedProposals() };
    writeAtomic(seed);
    return seed;
  }
}

function writeAtomic(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmp = DATA_FILE + '.tmp.' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

function decorate(p) {
  return { ...p, totals: computeTotals(p) };
}

function uid(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export function listProposals({ status, search } = {}) {
  const { proposals } = readRaw();
  let list = proposals.slice();
  if (status && status !== 'all') {
    list = list.filter((p) => p.status === status);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.clientName || '').toLowerCase().includes(q) ||
        (p.clientCompany || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q)
    );
  }
  list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return list.map(decorate);
}

export function getProposal(idOrCode) {
  if (!idOrCode) return null;
  const { proposals } = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const found = proposals.find(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  return found ? decorate(found) : null;
}

export function createProposal(input, source = 'web') {
  const store = readRaw();
  const nowIso = new Date().toISOString();
  const defaultValid = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const rawItems = Array.isArray(input.lineItems) ? input.lineItems : [];
  const lineItems = rawItems.map((it) => ({
    id: it.id || uid('li'),
    title: String(it.title || 'Deliverable').trim(),
    description: String(it.description || '').trim(),
    qty: Math.max(0, Number(it.qty ?? 1) || 0),
    rate: Math.max(0, Number(it.rate ?? 0) || 0)
  }));

  const rawMilestones = Array.isArray(input.milestones) ? input.milestones : [];
  const milestones = rawMilestones.map((m) => ({
    id: m.id || uid('ms'),
    title: String(m.title || 'Milestone').trim(),
    due: String(m.due || 'TBD').trim(),
    pct: Math.min(100, Math.max(0, Number(m.pct ?? 0) || 0))
  }));

  const code = makeCode(input.clientCompany || input.clientName || input.title);
  const currency = ALLOWED_CURRENCIES.includes(String(input.currency || 'USD').toUpperCase())
    ? String(input.currency || 'USD').toUpperCase()
    : 'USD';

  const proposal = {
    id: `prop-${crypto.randomBytes(4).toString('hex')}`,
    code,
    title: String(input.title || 'Untitled Proposal').trim(),
    clientName: String(input.clientName || 'Client').trim(),
    clientEmail: String(input.clientEmail || '').trim(),
    clientCompany: String(input.clientCompany || input.clientName || '').trim(),
    senderName: String(input.senderName || 'Shristi Studio').trim(),
    senderEmail: String(input.senderEmail || 'hello@quotepulse.app').trim(),
    currency,
    status: ALLOWED_STATUSES.includes(input.status) ? input.status : 'draft',
    source,
    validUntil: String(input.validUntil || defaultValid).slice(0, 10),
    paymentTerms: String(input.paymentTerms || '50% upfront, 50% upon completion (Net 15).').trim(),
    summary: String(input.summary || '').trim(),
    scopeNotes: String(input.scopeNotes || '').trim(),
    discountPct: Math.min(100, Math.max(0, Number(input.discountPct ?? 0) || 0)),
    taxPct: Math.min(100, Math.max(0, Number(input.taxPct ?? 0) || 0)),
    lineItems,
    milestones,
    signature: null,
    comments: [],
    activity: [
      {
        id: uid('act'),
        text: source === 'claude-mcp' ? 'Created via Claude (MCP)' : 'Created in QuotePulse web editor',
        at: nowIso
      }
    ],
    invoiceNumber: null,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  store.proposals.unshift(proposal);
  writeAtomic(store);
  return decorate(proposal);
}

export function updateProposal(idOrCode, patch, actor = 'Web Editor') {
  const store = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const idx = store.proposals.findIndex(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  if (idx === -1) return null;

  const existing = store.proposals[idx];
  const nowIso = new Date().toISOString();

  const updated = { ...existing };
  const stringFields = [
    'title', 'clientName', 'clientEmail', 'clientCompany',
    'senderName', 'senderEmail', 'validUntil', 'paymentTerms',
    'summary', 'scopeNotes'
  ];
  for (const field of stringFields) {
    if (patch[field] !== undefined) {
      updated[field] = String(patch[field]).trim();
    }
  }
  if (patch.currency !== undefined) {
    const cur = String(patch.currency).toUpperCase();
    if (ALLOWED_CURRENCIES.includes(cur)) updated.currency = cur;
  }
  if (patch.discountPct !== undefined) {
    updated.discountPct = Math.min(100, Math.max(0, Number(patch.discountPct) || 0));
  }
  if (patch.taxPct !== undefined) {
    updated.taxPct = Math.min(100, Math.max(0, Number(patch.taxPct) || 0));
  }
  if (patch.status !== undefined && ALLOWED_STATUSES.includes(patch.status)) {
    updated.status = patch.status;
  }
  if (Array.isArray(patch.lineItems)) {
    updated.lineItems = patch.lineItems.map((it) => ({
      id: it.id || uid('li'),
      title: String(it.title || 'Deliverable').trim(),
      description: String(it.description || '').trim(),
      qty: Math.max(0, Number(it.qty ?? 1) || 0),
      rate: Math.max(0, Number(it.rate ?? 0) || 0)
    }));
  }
  if (Array.isArray(patch.milestones)) {
    updated.milestones = patch.milestones.map((m) => ({
      id: m.id || uid('ms'),
      title: String(m.title || 'Milestone').trim(),
      due: String(m.due || 'TBD').trim(),
      pct: Math.min(100, Math.max(0, Number(m.pct ?? 0) || 0))
    }));
  }

  updated.updatedAt = nowIso;
  const noteText = patch.activityNote || `Updated via ${actor}`;
  updated.activity = [...(existing.activity || []), { id: uid('act'), text: noteText, at: nowIso }];

  store.proposals[idx] = updated;
  writeAtomic(store);
  return decorate(updated);
}

export function deleteProposal(idOrCode) {
  const store = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const idx = store.proposals.findIndex(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  if (idx === -1) return false;
  store.proposals.splice(idx, 1);
  writeAtomic(store);
  return true;
}

export function approveProposal(idOrCode, { signerName, signerTitle, note }) {
  const store = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const idx = store.proposals.findIndex(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  if (idx === -1) return null;

  const existing = store.proposals[idx];
  const nowIso = new Date().toISOString();
  const name = String(signerName || existing.clientName || 'Client').trim();
  const title = String(signerTitle || 'Authorized Signatory').trim();

  existing.status = 'approved';
  existing.signature = { signerName: name, signerTitle: title, signedAt: nowIso };
  if (note && String(note).trim()) {
    existing.comments = [
      ...(existing.comments || []),
      { id: uid('cm'), author: name, role: 'client', text: String(note).trim(), createdAt: nowIso }
    ];
  }
  existing.activity = [
    ...(existing.activity || []),
    { id: uid('act'), text: `Approved & signed by ${name}`, at: nowIso }
  ];
  existing.updatedAt = nowIso;

  store.proposals[idx] = existing;
  writeAtomic(store);
  return decorate(existing);
}

export function requestChanges(idOrCode, { author, text }) {
  const store = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const idx = store.proposals.findIndex(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  if (idx === -1) return null;

  const existing = store.proposals[idx];
  const nowIso = new Date().toISOString();
  const who = String(author || existing.clientName || 'Client').trim();
  const msg = String(text || 'Requested revisions.').trim();

  existing.status = 'changes_requested';
  existing.comments = [
    ...(existing.comments || []),
    { id: uid('cm'), author: who, role: 'client', text: msg, createdAt: nowIso }
  ];
  existing.activity = [
    ...(existing.activity || []),
    { id: uid('act'), text: `Changes requested by ${who}: ${msg.slice(0, 60)}`, at: nowIso }
  ];
  existing.updatedAt = nowIso;

  store.proposals[idx] = existing;
  writeAtomic(store);
  return decorate(existing);
}

export function convertToInvoice(idOrCode) {
  const store = readRaw();
  const key = String(idOrCode).trim().toLowerCase();
  const idx = store.proposals.findIndex(
    (p) => p.id.toLowerCase() === key || (p.code || '').toLowerCase() === key
  );
  if (idx === -1) return null;

  const existing = store.proposals[idx];
  const nowIso = new Date().toISOString();
  if (!existing.invoiceNumber) {
    existing.invoiceNumber = `INV-${new Date().getFullYear()}-${String(crypto.randomInt(100, 999))}`;
  }
  existing.status = 'invoiced';
  existing.activity = [
    ...(existing.activity || []),
    { id: uid('act'), text: `Converted to invoice ${existing.invoiceNumber}`, at: nowIso }
  ];
  existing.updatedAt = nowIso;

  store.proposals[idx] = existing;
  writeAtomic(store);
  return decorate(existing);
}

export function getSummaryStats() {
  const list = listProposals();
  const pipeline = list.reduce((s, p) => s + p.totals.total, 0);
  const won = list
    .filter((p) => p.status === 'approved' || p.status === 'invoiced')
    .reduce((s, p) => s + p.totals.total, 0);
  const awaiting = list
    .filter((p) => p.status === 'sent' || p.status === 'changes_requested')
    .reduce((s, p) => s + p.totals.total, 0);
  const fromClaude = list.filter((p) => p.source === 'claude-mcp').length;
  return {
    totalCount: list.length,
    approvedCount: list.filter((p) => p.status === 'approved' || p.status === 'invoiced').length,
    awaitingCount: list.filter((p) => p.status === 'sent' || p.status === 'changes_requested').length,
    draftCount: list.filter((p) => p.status === 'draft').length,
    pipeline: Math.round(pipeline * 100) / 100,
    won: Math.round(won * 100) / 100,
    awaiting: Math.round(awaiting * 100) / 100,
    fromClaude
  };
}
