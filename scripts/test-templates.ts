export {};
/**
 * Template integrity test.
 *
 * Loads every template through the same path the app uses to put it on the
 * canvas, then checks it with validateTemplateGraph:
 *   - /templates library (json-templates.ts, incl. Ad Frameworks):
 *     prepareTemplateJson, the function templates-client.tsx and the MCP
 *     clone_template tool call.
 *   - Editor toolbar starter pipelines (templates.ts): templateToJSON, which the
 *     Workflow Templates dialog feeds to the store's importFromJSON (no handle
 *     inference on that path).
 *
 * Run: npx tsx scripts/test-templates.ts
 */

import { JSON_TEMPLATES, TEMPLATE_FOLDERS } from '../src/lib/workflows/json-templates';
import { WORKFLOW_TEMPLATES, templateToJSON } from '../src/lib/workflows/templates';
import { NODE_CATALOG } from '../src/lib/workflows/constants';
import { prepareTemplateJson, normalizeNodeType } from '../src/lib/workflows/template-prepare';
import { validateTemplateGraph } from '../src/lib/workflows/template-validation';

let pass = 0;
let fail = 0;
const failures: string[] = [];

function report(label: string, issues: { message: string; nodeId?: string }[]) {
  if (issues.length === 0) {
    pass++;
    console.log(`  ✓ ${label}`);
    return;
  }
  fail++;
  failures.push(label);
  console.log(`  ✗ ${label}`);
  for (const i of issues) console.log(`      - ${i.nodeId ? `[${i.nodeId}] ` : ''}${i.message}`);
}

const catalog = NODE_CATALOG as unknown as Parameters<typeof prepareTemplateJson>[1];

console.log(`\n/templates library (${JSON_TEMPLATES.length} templates)`);
const ids = new Set<string>();
for (const t of JSON_TEMPLATES) {
  const issues: { message: string; nodeId?: string }[] = [];
  if (ids.has(t.id)) issues.push({ message: 'duplicate template id' });
  ids.add(t.id);
  try {
    const { nodes, edges } = prepareTemplateJson(t.json, catalog);
    if (nodes.length !== t.nodeCount) issues.push({ message: `nodeCount says ${t.nodeCount}, JSON has ${nodes.length}` });
    if (!t.chain || t.chain.length < 2) issues.push({ message: 'missing cover chain' });
    issues.push(
      ...validateTemplateGraph(
        nodes as unknown as Parameters<typeof validateTemplateGraph>[0],
        edges as unknown as Parameters<typeof validateTemplateGraph>[1],
      ),
    );
  } catch (err) {
    issues.push({ message: `failed to parse: ${(err as Error).message}` });
  }
  report(`${t.folder}/${t.id}`, issues);
}

console.log('\nFolders');
for (const f of TEMPLATE_FOLDERS) {
  console.log(`  ${f.name}: ${f.availableCount}`);
}
for (const slug of ['personal', 'ecommerce', 'saas', 'ad-frameworks']) {
  const f = TEMPLATE_FOLDERS.find((x) => x.slug === slug);
  report(`folder "${slug}" is not empty`, f && f.availableCount > 0 ? [] : [{ message: 'empty folder' }]);
}

console.log(`\nEditor toolbar pipelines (${WORKFLOW_TEMPLATES.length} templates)`);
for (const t of WORKFLOW_TEMPLATES) {
  const issues: { message: string; nodeId?: string }[] = [];
  try {
    const data = JSON.parse(templateToJSON(t)) as {
      nodes: { id: string; type: string; label?: string; config?: Record<string, unknown> }[];
      edges: { id: string; source: string; target: string; sourceHandle?: string; targetHandle?: string }[];
    };
    // Same shape the store's importFromJSON produces: canonical types,
    // sourceHandle default, targetHandle as given (or null).
    const nodes = data.nodes.map((n) => ({ ...n, type: normalizeNodeType(n.type) }));
    const edges = data.edges.map((e) => ({
      ...e,
      sourceHandle: e.sourceHandle || 'circle-handle',
      targetHandle: e.targetHandle || null,
    }));
    issues.push(...validateTemplateGraph(nodes, edges));
  } catch (err) {
    issues.push({ message: `failed to build: ${(err as Error).message}` });
  }
  report(`toolbar/${t.id}`, issues);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
