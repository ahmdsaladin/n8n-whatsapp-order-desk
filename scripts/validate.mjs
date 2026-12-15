#!/usr/bin/env node
// Structural checks for the one workflow this repository ships.
// It cannot replace an import test against a real n8n instance; it catches the
// mistakes that make an import fail or leave a workflow half-wired, and it keeps
// the file byte-identical to what the product serves while proving nothing in it
// reads the environment or carries a credential.

import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SECRET = /(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const STICKY = /stickyNote/i;

export async function validateWorkflow(file, text) {
  const problems = [];
  const push = (m) => problems.push(`${file}: ${m}`);

  if (SECRET.test(text)) push('looks like it contains a secret; credentials belong in n8n, not in the JSON');
  if (/\$env\./.test(text)) push('reads an environment variable; on a stock install this throws "access to env vars denied" and on n8n Cloud it cannot be set at all');

  let wf;
  try {
    wf = JSON.parse(text);
  } catch (err) {
    push(`not valid JSON (${err.message})`);
    return problems;
  }

  if (!wf.name) push('missing name');
  if (!Array.isArray(wf.nodes) || wf.nodes.length === 0) {
    push('missing nodes array');
    return problems;
  }
  if (!wf.connections || typeof wf.connections !== 'object') push('missing connections object');
  if (!wf.settings || wf.settings.executionOrder !== 'v1') push('settings.executionOrder should be "v1"');

  const names = new Set();
  const ids = new Set();
  for (const node of wf.nodes) {
    if (!node.name) push('a node has no name');
    if (names.has(node.name)) push(`duplicate node name "${node.name}"`);
    names.add(node.name);
    if (!node.id) push(`node "${node.name}" has no id`);
    if (ids.has(node.id)) push(`duplicate node id on "${node.name}"`);
    ids.add(node.id);
    if (!node.type) push(`node "${node.name}" has no type`);
    if (!Array.isArray(node.position)) push(`node "${node.name}" has no canvas position`);
    if (node.credentials && Object.keys(node.credentials).length > 0) {
      for (const [kind, cred] of Object.entries(node.credentials)) {
        if (cred && (cred.id || cred.name || cred.data)) {
          push(`node "${node.name}" carries a ${kind} credential reference; a shared file must ship with none`);
        }
      }
    }
  }

  for (const [from, out] of Object.entries(wf.connections || {})) {
    if (!names.has(from)) push(`connections start from "${from}", which is not a node`);
    for (const branch of out.main || []) {
      for (const link of branch || []) {
        if (!names.has(link.node)) push(`"${from}" connects to "${link.node}", which is not a node`);
      }
    }
  }

  const reachable = new Set();
  const TRIGGER = /(trigger|webhook|n8n-nodes-base\.form|cron|interval)/i;
  const triggers = wf.nodes.filter((n) => TRIGGER.test(n.type)).map((n) => n.name);
  if (triggers.length === 0) push('no trigger node: nothing would ever start this workflow');
  const queue = [...triggers];
  while (queue.length) {
    const name = queue.shift();
    if (reachable.has(name)) continue;
    reachable.add(name);
    // every connection type counts, not just main: LangChain models, memory and
    // tools hang off ai_languageModel / ai_memory / ai_tool and are still wired in
    for (const out of Object.values(wf.connections[name] || {})) {
      for (const branch of (Array.isArray(out) ? out : []) || []) {
        for (const link of branch || []) if (link && names.has(link.node)) queue.push(link.node);
      }
    }
  }
  const orphans = wf.nodes
    .filter((n) => !STICKY.test(n.type) && !reachable.has(n.name))
    .map((n) => n.name);
  if (orphans.length) push(`unreachable from any trigger: ${orphans.join(', ')}`);

  return problems;
}

export async function validateAll() {
  const dir = join(root, 'workflows');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const out = [];
  for (const file of files) out.push(...(await validateWorkflow(file, await readFile(join(dir, file), 'utf8'))));
  return { files, problems: out };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { files, problems } = await validateAll();
  console.log(`checked ${files.length} workflow${files.length === 1 ? '' : 's'}`);
  if (problems.length) {
    for (const p of problems) console.error(`  x ${p}`);
    process.exit(1);
  }
  console.log('  ok: structure, node ids, connections, reachability, no $env, no embedded credential');
}
