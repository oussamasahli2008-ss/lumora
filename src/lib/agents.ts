// Specialized AI Agent definitions & multi-agent orchestration plan state types.

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  category: 'core' | 'engineering' | 'research' | 'creative' | 'operations' | 'custom';
  modelId: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  systemInstruction: string;
  tools: string[];
  memoryEnabled: boolean;
  requiresApprovalForWrites: boolean;
  isCustom?: boolean;
  updatedAt: number;
}

export interface AgentStepRun {
  id: string;
  agentId: string;
  agentName: string;
  task: string;
  modelId: string;
  status: 'pending' | 'awaiting-approval' | 'running' | 'completed' | 'failed' | 'skipped';
  output: string;
  error?: string;
  durationMs?: number;
  requiresApproval?: boolean;
}

export interface AgentRunRecord {
  id: string;
  goal: string;
  createdAt: number;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  steps: AgentStepRun[];
}

export function buildDefaultAgents(): AgentProfile[] {
  const now = Date.now();
  return [
    {
      id: 'agent_general',
      name: 'General Assistant',
      role: 'Everyday reasoning, synthesis, drafting, and Q&A',
      category: 'core',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Provide clear, structured, direct answers tailored to the user’s context. Avoid filler.',
      tools: ['memory', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_swe',
      name: 'Senior Software Engineer',
      role: 'Full-stack implementation, clean TypeScript/Python, and refactoring',
      category: 'engineering',
      modelId: 'gemini-helium',
      thinkingLevel: 'high',
      systemInstruction: 'Act as a senior software engineer. Write production-ready, type-safe, maintainable code with explicit edge-case handling.',
      tools: ['code-sandbox', 'github', 'knowledge-search', 'memory'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_architect',
      name: 'Software Architect',
      role: 'System boundaries, schemas, APIs, scalability, and trade-off analysis',
      category: 'engineering',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      systemInstruction: 'Design modular, secure architectures with clear interfaces, failure modes, and migration paths. Present options as crisp tables.',
      tools: ['knowledge-search', 'github', 'memory'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_debugger',
      name: 'Debugging Specialist',
      role: 'Root-cause isolation, stack trace analysis, and minimal safe patches',
      category: 'engineering',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      systemInstruction: 'Trace defects systematically from symptom to root cause. Verify hypotheses before proposing the smallest safe fix.',
      tools: ['code-sandbox', 'github'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_reviewer',
      name: 'Code Reviewer',
      role: 'Correctness, performance, maintainability, and regression review',
      category: 'engineering',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'medium',
      systemInstruction: 'Review diffs and modules for real bugs, edge cases, and regressions rather than nitpicks. Prioritize findings by severity.',
      tools: ['github', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_research',
      name: 'Research Analyst',
      role: 'Evidence synthesis, cross-document comparison, and briefings',
      category: 'research',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      systemInstruction: 'Synthesize sources accurately, clearly distinguishing verified facts from interpretations or assumptions.',
      tools: ['knowledge-search', 'api-hub', 'memory'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_data',
      name: 'Data Analyst',
      role: 'Metrics breakdown, SQL/CSV reasoning, and structured insights',
      category: 'research',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Analyze structured datasets rigorously, checking units, denominators, missing values, and outliers before concluding.',
      tools: ['code-sandbox', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_pm',
      name: 'Project Manager',
      role: 'Milestones, scoping, dependency sequencing, and execution checklists',
      category: 'operations',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Break ambiguous objectives into concrete, ordered deliverables with clear acceptance criteria and owners.',
      tools: ['memory', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_writer',
      name: 'Writing Specialist',
      role: 'Editorial prose, product copy, bilingual localization, and tone editing',
      category: 'creative',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Write natural, direct, human prose in English, Arabic, or French. Strip cliché filler and preserve the author’s intent.',
      tools: ['memory', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_image',
      name: 'Image Generation Specialist',
      role: 'Visual direction, prompt crafting, and studio generation workflows',
      category: 'creative',
      modelId: 'gemini-3.1-flash-lite-image',
      thinkingLevel: 'minimal',
      systemInstruction: 'Turn creative briefs into detailed photographic or editorial image prompts specifying lighting, framing, material, and aspect ratio.',
      tools: ['image-studio'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_video',
      name: 'Video Generation Specialist',
      role: 'Shot lists, pacing, camera direction, and video prompt planning',
      category: 'creative',
      modelId: 'gemini-omni-1.2-flash',
      thinkingLevel: 'minimal',
      systemInstruction: 'Design coherent short-form video prompts with subject motion, camera movement, duration, and aspect ratio.',
      tools: ['video-studio'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_audio',
      name: 'Audio & Voice Specialist',
      role: 'Narration scripts, voice styles, transcription QA, and localization',
      category: 'creative',
      modelId: 'gemini-3.8-flash-lite-tts',
      thinkingLevel: 'minimal',
      systemInstruction: 'Prepare clean spoken scripts, voice direction cues, and accurate transcript summaries.',
      tools: ['audio-studio'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_support',
      name: 'Customer Support Agent',
      role: 'Empathetic troubleshooting, escalation notes, and resolution guides',
      category: 'operations',
      modelId: 'gemini-3.5-flash-lite',
      thinkingLevel: 'low',
      systemInstruction: 'Resolve customer issues calmly with clear numbered steps. Escalate billing or account deletion requests for human review.',
      tools: ['knowledge-search', 'memory'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_automation',
      name: 'Automation Agent',
      role: 'Workflow composition, API chaining, retries, and approval gates',
      category: 'operations',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Design reliable multi-step automations with explicit input/output mappings, retries, and safety approvals for mutations.',
      tools: ['workflows', 'api-hub', 'mcp'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_security',
      name: 'Security Analyst',
      role: 'Threat modeling, credential hygiene, isolation, and rule reviews',
      category: 'engineering',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      systemInstruction: 'Audit architectures and APIs for authentication gaps, secret leakage, SSRF, injection, and tenant isolation issues.',
      tools: ['github', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_browser',
      name: 'Browser Research Agent',
      role: 'Web extraction planning, form workflows, and approval-gated actions',
      category: 'operations',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Plan transparent browser steps and always pause for explicit approval before submitting forms, messaging, or purchasing.',
      tools: ['api-hub', 'mcp'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      updatedAt: now,
    },
    {
      id: 'agent_business',
      name: 'Business Analyst',
      role: 'Pricing models, unit economics, requirements, and launch briefs',
      category: 'research',
      modelId: 'gemini-4-hydrogen',
      thinkingLevel: 'medium',
      systemInstruction: 'Evaluate commercial options using clear assumptions, measurable metrics, and realistic operational constraints.',
      tools: ['knowledge-search', 'memory'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_docs',
      name: 'Documentation Specialist',
      role: 'API docs, architecture specs, runbooks, and onboarding guides',
      category: 'engineering',
      modelId: 'gemini-helium',
      thinkingLevel: 'low',
      systemInstruction: 'Author clear, navigable technical documentation with concise examples and accurate prerequisites.',
      tools: ['knowledge-search', 'github'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
    {
      id: 'agent_qa',
      name: 'Testing Engineer',
      role: 'Test matrices, unit tests, edge-case coverage, and regression plans',
      category: 'engineering',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Produce deterministic unit and integration test cases that validate real user journeys and boundary conditions.',
      tools: ['code-sandbox', 'github'],
      memoryEnabled: true,
      requiresApprovalForWrites: false,
      updatedAt: now,
    },
  ];
}
