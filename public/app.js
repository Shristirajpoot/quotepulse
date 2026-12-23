const state = {
  proposals: [],
  stats: null,
  statusFilter: 'all',
  search: '',
  editingId: null,
  mcpInfo: null,
  lastSnapshot: ''
};

const STATUS_LABELS = {
  draft: 'Draft',
  sent: 'Sent',
  approved: 'Approved',
  changes_requested: 'Changes Requested',
  invoiced: 'Invoiced'
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtMoney(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: Number(amount) % 1 === 0 ? 0 : 2
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
  }
}

function fmtMoneyExact(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
  }
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

async function copyText(text, label = 'Copied!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(label);
  }
}

// ── Fetch & Render Dashboard ──
async function loadProposals(silent = false) {
  try {
    const params = new URLSearchParams();
    if (state.statusFilter !== 'all') params.set('status', state.statusFilter);
    if (state.search.trim()) params.set('search', state.search.trim());
    const res = await fetch(`/api/proposals?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    const snap = JSON.stringify(data);
    if (silent && snap === state.lastSnapshot) return;
    state.lastSnapshot = snap;
    state.proposals = data.proposals || [];
    state.stats = data.stats;
    renderStats();
    renderTable();
  } catch (err) {
    if (!silent) showToast('Failed to load proposals');
  }
}

function renderStats() {
  const s = state.stats;
  if (!s) return;
  document.getElementById('kpiPipeline').textContent = fmtMoney(s.pipeline);
  document.getElementById('kpiCount').textContent = s.totalCount;
  document.getElementById('kpiWon').textContent = fmtMoney(s.won);
  document.getElementById('kpiWonCount').textContent = s.approvedCount;
  document.getElementById('kpiAwaiting').textContent = fmtMoney(s.awaiting);
  document.getElementById('kpiAwaitingCount').textContent = s.awaitingCount;
  document.getElementById('kpiClaudeCount').textContent = s.fromClaude;
}

function renderTable() {
  const tbody = document.getElementById('proposalsBody');
  if (!state.proposals.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          <h3>No matching proposals yet</h3>
          <p>Ask Claude to create one via MCP, or click <strong>+ New Proposal</strong> above.</p>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = state.proposals
    .map((p) => {
      const shareUrl = `${window.location.origin}/p/${encodeURIComponent(p.code)}`;
      const srcBadge =
        p.source === 'claude-mcp'
          ? `<span class="src-pill">✦ Claude MCP</span>`
          : `<span class="src-pill web">Web Editor</span>`;
      const invBadge = p.invoiceNumber
        ? `<span class="code-pill" style="background:#e0f2fe;color:#0369a1;">${esc(p.invoiceNumber)}</span>`
        : '';
      return `
      <tr>
        <td>
          <div class="prop-title" data-edit="${esc(p.code)}">${esc(p.title)}</div>
          <div class="prop-meta">
            <span class="code-pill">${esc(p.code)}</span>
            ${srcBadge}
            ${invBadge}
          </div>
        </td>
        <td>
          <div style="font-weight:600;">${esc(p.clientCompany || p.clientName)}</div>
          <div style="font-size:12px;color:var(--ink-muted);">${esc(p.clientName)}${p.clientEmail ? ' · ' + esc(p.clientEmail) : ''}</div>
        </td>
        <td><span class="status ${esc(p.status)}">${esc(STATUS_LABELS[p.status] || p.status)}</span></td>
        <td style="color:var(--ink-secondary);white-space:nowrap;">${esc(fmtDate(p.validUntil))}</td>
        <td class="amount" style="text-align:right;">${esc(fmtMoney(p.totals.total, p.currency))}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-sm" data-edit="${esc(p.code)}">Edit</button>
            <button class="btn btn-sm" data-copy="${esc(shareUrl)}">Copy Link</button>
            <a class="btn btn-soft btn-sm" href="/p/${encodeURIComponent(p.code)}" target="_blank">View ↗</a>
          </div>
        </td>
      </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-edit]').forEach((el) => {
    el.addEventListener('click', () => openEditor(el.getAttribute('data-edit')));
  });
  tbody.querySelectorAll('[data-copy]').forEach((el) => {
    el.addEventListener('click', () => copyText(el.getAttribute('data-copy'), 'Client approval link copied!'));
  });
}

// ── Line Items & Milestones Editor Helpers ──
function addLineItemRow(item = {}) {
  const wrap = document.getElementById('lineItemsWrap');
  const row = document.createElement('div');
  row.className = 'line-item-row';
  row.innerHTML = `
    <input type="text" class="li-title" placeholder="Deliverable name" value="${esc(item.title || '')}" />
    <input type="text" class="li-desc" placeholder="Short description" value="${esc(item.description || '')}" />
    <input type="number" class="li-qty" min="0" step="0.5" placeholder="Qty" value="${esc(item.qty ?? 1)}" />
    <input type="number" class="li-rate" min="0" step="1" placeholder="Rate" value="${esc(item.rate ?? 0)}" />
    <div class="line-item-total">$0.00</div>
    <button type="button" class="btn-x" title="Remove">×</button>
  `;
  row.querySelector('.btn-x').addEventListener('click', () => {
    row.remove();
    recalcTotals();
  });
  row.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', recalcTotals));
  wrap.appendChild(row);
  recalcTotals();
}

function addMilestoneRow(ms = {}) {
  const wrap = document.getElementById('milestonesWrap');
  const row = document.createElement('div');
  row.className = 'milestone-row';
  row.innerHTML = `
    <input type="text" class="ms-title" placeholder="Milestone name" value="${esc(ms.title || '')}" />
    <input type="text" class="ms-due" placeholder="e.g. Week 2" value="${esc(ms.due || '')}" />
    <input type="number" class="ms-pct" min="0" max="100" placeholder="%" value="${esc(ms.pct ?? 0)}" />
    <button type="button" class="btn-x" title="Remove">×</button>
  `;
  row.querySelector('.btn-x').addEventListener('click', () => row.remove());
  wrap.appendChild(row);
}

function recalcTotals() {
  const currency = document.getElementById('fCurrency').value || 'USD';
  let subtotal = 0;
  document.querySelectorAll('#lineItemsWrap .line-item-row').forEach((row) => {
    const qty = Number(row.querySelector('.li-qty').value) || 0;
    const rate = Number(row.querySelector('.li-rate').value) || 0;
    const lineTotal = Math.round(qty * rate * 100) / 100;
    subtotal += lineTotal;
    row.querySelector('.line-item-total').textContent = fmtMoneyExact(lineTotal, currency);
  });
  const discountPct = Math.min(100, Math.max(0, Number(document.getElementById('fDiscountPct').value) || 0));
  const discountAmt = Math.round(subtotal * (discountPct / 100) * 100) / 100;
  const taxable = Math.max(0, subtotal - discountAmt);
  const taxPct = Math.min(100, Math.max(0, Number(document.getElementById('fTaxPct').value) || 0));
  const taxAmt = Math.round(taxable * (taxPct / 100) * 100) / 100;
  const grand = Math.round((taxable + taxAmt) * 100) / 100;

  document.getElementById('tSubtotal').textContent = fmtMoneyExact(subtotal, currency);
  document.getElementById('tDiscount').textContent = `-${fmtMoneyExact(discountAmt, currency)}`;
  document.getElementById('tTax').textContent = fmtMoneyExact(taxAmt, currency);
  document.getElementById('tGrand').textContent = fmtMoneyExact(grand, currency);
}

async function openEditor(idOrCode = null) {
  state.editingId = idOrCode;
  document.getElementById('lineItemsWrap').innerHTML = '';
  document.getElementById('milestonesWrap').innerHTML = '';

  const btnDelete = document.getElementById('btnDeleteProposal');
  const btnClient = document.getElementById('btnOpenClientView');
  const btnInvoice = document.getElementById('btnConvertInvoice');
  const metaSec = document.getElementById('editorMetaSection');

  if (!idOrCode) {
    document.getElementById('editorHeading').textContent = 'New Proposal';
    document.getElementById('editorSub').textContent = 'Draft manually or connect Claude to generate proposals automatically.';
    document.getElementById('fTitle').value = '';
    document.getElementById('fStatus').value = 'draft';
    document.getElementById('fCurrency').value = 'USD';
    document.getElementById('fClientName').value = '';
    document.getElementById('fClientCompany').value = '';
    document.getElementById('fClientEmail').value = '';
    document.getElementById('fSenderName').value = 'Shristi Studio';
    document.getElementById('fValidUntil').value = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
    document.getElementById('fPaymentTerms').value = '50% upfront on approval, 50% upon delivery (Net 15).';
    document.getElementById('fSummary').value = '';
    document.getElementById('fScopeNotes').value = '';
    document.getElementById('fDiscountPct').value = 0;
    document.getElementById('fTaxPct').value = 0;
    addLineItemRow({ title: 'Strategy & Discovery', description: 'Kickoff call & requirements spec', qty: 1, rate: 1000 });
    addMilestoneRow({ title: 'Kickoff', due: 'Week 1', pct: 50 });
    addMilestoneRow({ title: 'Final Delivery', due: 'Week 3', pct: 50 });
    btnDelete.style.display = 'none';
    btnClient.style.display = 'none';
    btnInvoice.style.display = 'none';
    metaSec.style.display = 'none';
  } else {
    const res = await fetch(`/api/proposals/${encodeURIComponent(idOrCode)}`);
    if (!res.ok) return showToast('Could not load proposal');
    const p = await res.json();
    state.editingId = p.code;
    document.getElementById('editorHeading').textContent = `Edit ${p.code}`;
    document.getElementById('editorSub').textContent = `${p.source === 'claude-mcp' ? 'Drafted via Claude (MCP) · ' : ''}Last updated ${fmtDate(p.updatedAt)}`;
    document.getElementById('fTitle').value = p.title || '';
    document.getElementById('fStatus').value = p.status || 'draft';
    document.getElementById('fCurrency').value = p.currency || 'USD';
    document.getElementById('fClientName').value = p.clientName || '';
    document.getElementById('fClientCompany').value = p.clientCompany || '';
    document.getElementById('fClientEmail').value = p.clientEmail || '';
    document.getElementById('fSenderName').value = p.senderName || 'Shristi Studio';
    document.getElementById('fValidUntil').value = (p.validUntil || '').slice(0, 10);
    document.getElementById('fPaymentTerms').value = p.paymentTerms || '';
    document.getElementById('fSummary').value = p.summary || '';
    document.getElementById('fScopeNotes').value = p.scopeNotes || '';
    document.getElementById('fDiscountPct').value = p.discountPct ?? 0;
    document.getElementById('fTaxPct').value = p.taxPct ?? 0;

    (p.lineItems || []).forEach((it) => addLineItemRow(it));
    if (!(p.lineItems || []).length) addLineItemRow();
    (p.milestones || []).forEach((m) => addMilestoneRow(m));

    btnDelete.style.display = 'inline-flex';
    btnClient.style.display = 'inline-flex';
    btnClient.href = `/p/${encodeURIComponent(p.code)}`;
    btnInvoice.style.display = p.status !== 'invoiced' ? 'inline-flex' : 'none';

    const commentsHtml = (p.comments || []).length
      ? p.comments
          .map(
            (c) => `<div class="comment-card"><strong>${esc(c.author)}</strong> <span style="color:var(--ink-muted);font-size:11.5px;">· ${esc(fmtDate(c.createdAt))}</span><div style="margin-top:3px;">${esc(c.text)}</div></div>`
          )
          .join('')
      : '';
    document.getElementById('editorComments').innerHTML = commentsHtml;
    document.getElementById('editorActivity').innerHTML = (p.activity || [])
      .slice()
      .reverse()
      .map((a) => `<li><span>${esc(a.text)}</span><span>${esc(new Date(a.at).toLocaleString())}</span></li>`)
      .join('');
    metaSec.style.display = 'block';
  }

  recalcTotals();
  document.getElementById('editorModal').classList.add('open');
}

function closeEditor() {
  document.getElementById('editorModal').classList.remove('open');
  state.editingId = null;
}

async function saveEditor(e) {
  e.preventDefault();
  const lineItems = [];
  document.querySelectorAll('#lineItemsWrap .line-item-row').forEach((row) => {
    const title = row.querySelector('.li-title').value.trim();
    if (!title) return;
    lineItems.push({
      title,
      description: row.querySelector('.li-desc').value.trim(),
      qty: Number(row.querySelector('.li-qty').value) || 0,
      rate: Number(row.querySelector('.li-rate').value) || 0
    });
  });

  const milestones = [];
  document.querySelectorAll('#milestonesWrap .milestone-row').forEach((row) => {
    const title = row.querySelector('.ms-title').value.trim();
    if (!title) return;
    milestones.push({
      title,
      due: row.querySelector('.ms-due').value.trim() || 'TBD',
      pct: Number(row.querySelector('.ms-pct').value) || 0
    });
  });

  const payload = {
    title: document.getElementById('fTitle').value.trim(),
    status: document.getElementById('fStatus').value,
    currency: document.getElementById('fCurrency').value,
    clientName: document.getElementById('fClientName').value.trim(),
    clientCompany: document.getElementById('fClientCompany').value.trim(),
    clientEmail: document.getElementById('fClientEmail').value.trim(),
    senderName: document.getElementById('fSenderName').value.trim(),
    validUntil: document.getElementById('fValidUntil').value,
    paymentTerms: document.getElementById('fPaymentTerms').value.trim(),
    summary: document.getElementById('fSummary').value.trim(),
    scopeNotes: document.getElementById('fScopeNotes').value.trim(),
    discountPct: Number(document.getElementById('fDiscountPct').value) || 0,
    taxPct: Number(document.getElementById('fTaxPct').value) || 0,
    lineItems,
    milestones
  };

  const url = state.editingId ? `/api/proposals/${encodeURIComponent(state.editingId)}` : '/api/proposals';
  const method = state.editingId ? 'PUT' : 'POST';
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) return showToast('Could not save proposal');
  const saved = await res.json();
  closeEditor();
  showToast(state.editingId ? `Saved ${saved.code}` : `Created ${saved.code}`);
  await loadProposals(false);
}

// ── Connect Claude Modal ──
async function loadMcpInfo() {
  try {
    const res = await fetch('/api/mcp-info');
    if (!res.ok) return;
    state.mcpInfo = await res.json();
    document.getElementById('mcpUrlText').textContent = state.mcpInfo.mcpUrl;
    document.getElementById('claudeCodeBox').textContent = state.mcpInfo.claudeCodeCmd;
    document.getElementById('desktopConfigBox').textContent = JSON.stringify(state.mcpInfo.desktopConfig, null, 2);
  } catch {
    document.getElementById('mcpUrlText').textContent = `${window.location.origin}/mcp`;
  }
}

function openConnectModal() {
  loadMcpInfo();
  document.getElementById('connectModal').classList.add('open');
}

function closeConnectModal() {
  document.getElementById('connectModal').classList.remove('open');
}

// ── Event Wiring ──
document.getElementById('btnNewProposal').addEventListener('click', () => openEditor(null));
document.getElementById('btnHeroNew').addEventListener('click', () => openEditor(null));
document.getElementById('btnOpenConnect').addEventListener('click', openConnectModal);
document.getElementById('btnHeroConnect').addEventListener('click', async () => {
  await loadMcpInfo();
  copyText(state.mcpInfo?.mcpUrl || `${window.location.origin}/mcp`, 'Remote MCP URL copied!');
});
document.getElementById('btnCloseEditor').addEventListener('click', closeEditor);
document.getElementById('btnCancelEditor').addEventListener('click', closeEditor);
document.getElementById('btnCloseConnect').addEventListener('click', closeConnectModal);
document.getElementById('btnDoneConnect').addEventListener('click', closeConnectModal);
document.getElementById('btnAddItem').addEventListener('click', () => addLineItemRow());
document.getElementById('btnAddMilestone').addEventListener('click', () => addMilestoneRow());
document.getElementById('editorForm').addEventListener('submit', saveEditor);
document.getElementById('fDiscountPct').addEventListener('input', recalcTotals);
document.getElementById('fTaxPct').addEventListener('input', recalcTotals);
document.getElementById('fCurrency').addEventListener('change', recalcTotals);

document.getElementById('btnCopyMcpUrl').addEventListener('click', () => {
  copyText(document.getElementById('mcpUrlText').textContent, 'MCP URL copied!');
});
document.getElementById('btnCopyPrompt').addEventListener('click', () => {
  copyText(document.getElementById('samplePromptBox').textContent, 'Sample Claude prompt copied!');
});

document.getElementById('btnDeleteProposal').addEventListener('click', async () => {
  if (!state.editingId) return;
  if (!confirm(`Delete proposal ${state.editingId}? This cannot be undone.`)) return;
  const res = await fetch(`/api/proposals/${encodeURIComponent(state.editingId)}`, { method: 'DELETE' });
  if (!res.ok) return showToast('Could not delete proposal');
  closeEditor();
  showToast('Proposal deleted');
  await loadProposals(false);
});

document.getElementById('btnConvertInvoice').addEventListener('click', async () => {
  if (!state.editingId) return;
  const res = await fetch(`/api/proposals/${encodeURIComponent(state.editingId)}/invoice`, { method: 'POST' });
  if (!res.ok) return showToast('Could not convert to invoice');
  const inv = await res.json();
  closeEditor();
  showToast(`Converted to ${inv.invoiceNumber}!`);
  await loadProposals(false);
});

document.querySelectorAll('#statusTabs .tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#statusTabs .tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    state.statusFilter = tab.getAttribute('data-status');
    loadProposals(false);
  });
});

let searchTimer;
document.getElementById('searchInput').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = e.target.value;
    loadProposals(false);
  }, 150);
});

// Close modals on backdrop click
['editorModal', 'connectModal'].forEach((id) => {
  document.getElementById(id).addEventListener('click', (e) => {
    if (e.target.id === id) e.target.classList.remove('open');
  });
});

// Check query params (?edit=CODE or ?connect=1)
const qp = new URLSearchParams(window.location.search);
loadProposals(false).then(() => {
  if (qp.get('edit')) openEditor(qp.get('edit'));
  if (qp.get('connect') === '1') openConnectModal();
});
loadMcpInfo();

// Live polling every 4 seconds so Claude MCP creations pop right onto screen!
setInterval(() => loadProposals(true), 4000);
