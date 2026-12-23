const BASE = process.env.TEST_URL || 'http://127.0.0.1:3000';

async function mcpRpc(method, params = {}, id = 1) {
  const res = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream'
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params })
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}: ${text}`);
  const parsed = JSON.parse(text);
  if (parsed.error) throw new Error(`MCP RPC Error: ${JSON.stringify(parsed.error)}`);
  return parsed.result;
}

async function main() {
  // 1. Health check
  const health = await (await fetch(`${BASE}/api/health`)).json();
  if (!health.ok || health.aiInside !== false) {
    throw new Error('Health check failed: ' + JSON.stringify(health));
  }
  console.log('1. Health OK (aiInside: false)');

  // 2. Static pages check
  for (const p of ['/', '/pitch', '/p/ACM-1042']) {
    const r = await fetch(`${BASE}${p}`);
    if (!r.ok) throw new Error(`Page ${p} failed: ${r.status}`);
  }
  console.log('2. Pages OK (/, /pitch, /p/ACM-1042)');

  // 3. MCP initialize
  const init = await mcpRpc(
    'initialize',
    {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'quotepulse-test', version: '1.0.0' }
    },
    1
  );
  console.log('3. MCP initialize OK:', init.serverInfo?.name, init.protocolVersion);

  // 4. MCP tools/list
  const tools = await mcpRpc('tools/list', {}, 2);
  const names = tools.tools.map((t) => t.name);
  console.log('4. MCP tools/list OK:', names.join(', '));
  for (const required of ['create_proposal', 'list_proposals', 'get_proposal', 'update_proposal', 'mark_proposal_sent', 'delete_proposal']) {
    if (!names.includes(required)) throw new Error(`Missing MCP tool: ${required}`);
  }

  // 5. MCP create_proposal
  const created = await mcpRpc(
    'tools/call',
    {
      name: 'create_proposal',
      arguments: {
        title: 'Smoke Test — Mobile Checkout Redesign',
        clientName: 'Priya Nair',
        clientCompany: 'Meridian Pay',
        clientEmail: 'priya@meridianpay.io',
        discountPct: 5,
        taxPct: 0,
        lineItems: [
          { title: 'UX Audit', description: 'Checkout funnel review', qty: 1, rate: 1500 },
          { title: 'Interactive Prototype', description: 'Mobile flow in Figma', qty: 1, rate: 3500 }
        ],
        milestones: [
          { title: 'Audit Readout', due: 'Week 1', pct: 40 },
          { title: 'Final Prototype', due: 'Week 3', pct: 60 }
        ]
      }
    },
    3
  );
  const summaryJson = JSON.parse(created.content[1].text);
  const code = summaryJson.code;
  if (summaryJson.total !== 4750) {
    throw new Error(`Expected total 4750, got ${summaryJson.total}`);
  }
  console.log(`5. MCP create_proposal OK: ${code}, total=$${summaryJson.total}`);

  // 6. MCP update_proposal (change discount to 10% -> $4,500)
  const updated = await mcpRpc(
    'tools/call',
    {
      name: 'update_proposal',
      arguments: { idOrCode: code, discountPct: 10, activityNote: 'Updated discount via MCP test' }
    },
    4
  );
  if (!updated.content[0].text.includes('4,500')) {
    throw new Error('Expected updated total 4,500 in: ' + updated.content[0].text);
  }
  console.log('6. MCP update_proposal OK (new total $4,500)');

  // 7. MCP mark_proposal_sent
  await mcpRpc('tools/call', { name: 'mark_proposal_sent', arguments: { idOrCode: code } }, 5);
  console.log('7. MCP mark_proposal_sent OK');

  // 8. REST client approve + invoice
  const approveRes = await fetch(`${BASE}/api/proposals/${code}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ signerName: 'Priya Nair', signerTitle: 'Head of Product' })
  });
  const approved = await approveRes.json();
  if (approved.status !== 'approved' || !approved.signature) throw new Error('Approve failed');
  console.log('8. Client E-Sign Approve OK');

  const invRes = await fetch(`${BASE}/api/proposals/${code}/invoice`, { method: 'POST' });
  const inv = await invRes.json();
  if (inv.status !== 'invoiced' || !inv.invoiceNumber) throw new Error('Invoice failed');
  console.log(`9. Convert to Invoice OK (${inv.invoiceNumber})`);

  // 9. MCP list_proposals sees it
  const listed = await mcpRpc('tools/call', { name: 'list_proposals', arguments: { search: 'Meridian' } }, 6);
  if (!listed.content[0].text.includes(code)) throw new Error('list_proposals missing created code');
  console.log('10. MCP list_proposals OK');

  // 10. Cleanup smoke test proposal
  await mcpRpc('tools/call', { name: 'delete_proposal', arguments: { idOrCode: code } }, 7);
  console.log(`11. MCP delete_proposal OK (cleaned up ${code})`);

  console.log('\nALL 11 END-TO-END CHECKS PASSED — ZERO AI INSIDE!');
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
