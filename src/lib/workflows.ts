// Visual Workflow & Automation Builder types, templates, and safe execution helpers.

export type WorkflowNodeType =
  | 'trigger'
  | 'prompt'
  | 'agent'
  | 'api'
  | 'condition'
  | 'approval'
  | 'output';

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  title: string;
  config: {
    modelId?: string;
    systemInstruction?: string;
    promptTemplate?: string;
    apiConnectionId?: string;
    conditionContains?: string;
    approvalNote?: string;
    agentId?: string;
  };
  x: number;
  y: number;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  updatedAt: number;
}

export interface WorkflowNodeLog {
  nodeId: string;
  nodeTitle: string;
  status: 'pending' | 'running' | 'awaiting-approval' | 'completed' | 'skipped' | 'failed';
  output: string;
  durationMs: number;
  timestamp: number;
}

export function interpolateTemplate(
  template: string,
  context: { input: string; previous: string; outputs: Record<string, string> }
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_match, key: string) => {
    if (key === 'input') return context.input;
    if (key === 'prev' || key === 'previous') return context.previous;
    return context.outputs[key] ?? '';
  });
}

export function orderWorkflowNodes(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): WorkflowNode[] {
  const map = new Map<string, WorkflowNode>();
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const n of nodes) {
    map.set(n.id, n);
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }

  for (const e of edges) {
    if (!map.has(e.from) || !map.has(e.to)) continue;
    adj.get(e.from)!.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const ordered: WorkflowNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0 && ordered.length < nodes.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = map.get(id);
    if (node) ordered.push(node);

    for (const next of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg <= 0) queue.push(next);
    }
  }

  // Include any remaining nodes in case of disconnected/cyclic edges
  for (const n of nodes) {
    if (!visited.has(n.id)) ordered.push(n);
  }

  return ordered;
}

export function evaluateCondition(value: string, contains?: string): boolean {
  const needle = (contains ?? '').trim().toLowerCase();
  if (!needle) return value.trim().length > 0;
  return value.toLowerCase().includes(needle);
}

export function buildSeedWorkflows(): WorkflowDefinition[] {
  const now = Date.now();
  return [
    {
      id: 'wf_research_brief',
      name: 'Research Brief & Editorial Review',
      description: 'Drafts a structured brief from user input, reviews assumptions, and produces an executive summary.',
      updatedAt: now,
      nodes: [
        {
          id: 'n1',
          type: 'trigger',
          title: 'Manual Brief Input',
          config: { promptTemplate: '{{input}}' },
          x: 24,
          y: 80,
        },
        {
          id: 'n2',
          type: 'prompt',
          title: 'Research Draft',
          config: {
            modelId: 'gemini-helium',
            systemInstruction: 'Structure clear research findings with bullet points and open questions.',
            promptTemplate: 'Produce a concise technical research brief for:\n{{input}}',
          },
          x: 260,
          y: 80,
        },
        {
          id: 'n3',
          type: 'prompt',
          title: 'Critical Review',
          config: {
            modelId: 'gemini-4-hydrogen',
            systemInstruction: 'Highlight missing evidence, weak assumptions, and practical risks.',
            promptTemplate: 'Review this research brief and suggest tightening edits:\n{{prev}}',
          },
          x: 496,
          y: 80,
        },
        {
          id: 'n4',
          type: 'output',
          title: 'Final Report',
          config: {},
          x: 732,
          y: 80,
        },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2' },
        { id: 'e2', from: 'n2', to: 'n3' },
        { id: 'e3', from: 'n3', to: 'n4' },
      ],
    },
    {
      id: 'wf_code_review_gate',
      name: 'Security Check with Approval Gate',
      description: 'Audits a code snippet for edge cases and pauses for manual approval before emitting release notes.',
      updatedAt: now,
      nodes: [
        {
          id: 'g1',
          type: 'trigger',
          title: 'Code Snippet Input',
          config: {},
          x: 24,
          y: 80,
        },
        {
          id: 'g2',
          type: 'prompt',
          title: 'Security Audit',
          config: {
            modelId: 'gemini-4-hydrogen',
            systemInstruction: 'Check for injection, secret exposure, auth bypass, and unhandled errors.',
            promptTemplate: 'Review this code for security issues:\n{{input}}',
          },
          x: 260,
          y: 80,
        },
        {
          id: 'g3',
          type: 'approval',
          title: 'Human Review Gate',
          config: { approvalNote: 'Confirm findings before generating final sign-off note.' },
          x: 496,
          y: 80,
        },
        {
          id: 'g4',
          type: 'output',
          title: 'Sign-off Output',
          config: {},
          x: 732,
          y: 80,
        },
      ],
      edges: [
        { id: 'ge1', from: 'g1', to: 'g2' },
        { id: 'ge2', from: 'g2', to: 'g3' },
        { id: 'ge3', from: 'g3', to: 'g4' },
      ],
    },
  ];
}
