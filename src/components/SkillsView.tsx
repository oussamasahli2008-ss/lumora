import React, { useRef, useState } from 'react';
import { Download, Play, Plus, Upload } from 'lucide-react';
import {
  BUILT_IN_SKILLS,
  SkillDefinition,
  executeSkill,
  validateSkillDefinition,
} from '../lib/skills';
import { parseDesignDocument, serializeDesignDocument } from '../lib/design';
import {
  CreativeLayout,
  CreativeViewProps,
  downloadText,
  primaryButtonClass,
  secondaryButtonClass,
  usePersistentState,
} from './creativeShared';

interface SkillsViewProps extends CreativeViewProps {
  onOpenDesign: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function SkillsView({ onOpenDesign, ...props }: SkillsViewProps) {
  const [customSkills, setCustomSkills] = usePersistentState<SkillDefinition[]>('lumora_custom_skills_v1', () => []);
  const [disabledIds, setDisabledIds] = usePersistentState<string[]>('lumora_disabled_skills_v1', () => []);
  const [notice, setNotice] = useState('');
  const [lastResult, setLastResult] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const skills = [...BUILT_IN_SKILLS, ...customSkills];

  const toggleDisabled = (id: string) => {
    setDisabledIds((current) => current.includes(id) ? current.filter((candidate) => candidate !== id) : [...current, id]);
  };

  const runSkill = (skill: SkillDefinition) => {
    if (disabledIds.includes(skill.id)) return;
    try {
      const raw = window.localStorage.getItem('lumora_design_document_v1');
      if (!raw) {
        setNotice('Create or open a design in Design Studio first.');
        return;
      }
      const document = parseDesignDocument(raw);
      const result = executeSkill(skill, document);
      window.localStorage.setItem('lumora_design_document_v1', serializeDesignDocument(result.document));
      setLastResult(result.summary);
      setNotice(`Ran ${skill.name}. Open Design Studio to inspect the editable result.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The skill could not be run.');
    }
  };

  const importSkills = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const values = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed.skills) ? parsed.skills : [parsed];
      const imported = values.map(validateSkillDefinition);
      const existing = new Set(skills.map((skill) => skill.id));
      const unique = imported.filter((skill) => !existing.has(skill.id));
      if (unique.length !== imported.length) throw new Error('One or more skill ids already exist.');
      setCustomSkills((current) => [...current, ...unique]);
      setNotice(`Imported ${unique.length} skill${unique.length === 1 ? '' : 's'}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import skills.');
    }
  };

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.skills}
      actions={
        <div className="flex items-center gap-1.5">
          <input ref={importRef} type="file" accept="application/json,.json" onChange={importSkills} className="hidden" />
          <button type="button" onClick={() => importRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />Import</button>
          <button type="button" onClick={() => downloadText(JSON.stringify({ skills }, null, 2), 'application/json', 'lumora-skills.json')} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Export</button>
          <button type="button" onClick={onOpenDesign} className={primaryButtonClass}>Open Design Studio</button>
        </div>
      }
    >
      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-[15px] font-semibold text-ink">Skills engine</h2>
            <p className="mt-2 max-w-3xl text-[12.5px] leading-relaxed text-ink-muted">
              Run real operations on your saved editable design. Custom skills are constrained to resize and social-set operations; arbitrary JavaScript is never executed.
            </p>
            {notice && <div className="mt-4 rounded-md bg-accent-soft p-3 text-[12px] text-accent">{notice}</div>}
            {lastResult && <div className="mt-2 rounded-md bg-subtle p-3 text-[12px] text-ink-secondary">{lastResult}</div>}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {skills.map((skill) => {
              const disabled = disabledIds.includes(skill.id);
              const custom = customSkills.some((candidate) => candidate.id === skill.id);
              return (
                <article key={skill.id} className={`rounded-xl border bg-surface p-4 ${disabled ? 'border-line opacity-60' : 'border-line'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-[14px] font-semibold text-ink">{skill.name}</h3>
                        <span className="rounded-full bg-subtle px-2 py-0.5 font-mono text-[9.5px] text-ink-muted">v{skill.version}</span>
                      </div>
                      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{skill.description}</p>
                      <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-ink-muted">{skill.operation} · {skill.id}</p>
                    </div>
                    {custom && <button type="button" onClick={() => setCustomSkills((current) => current.filter((candidate) => candidate.id !== skill.id))} className="text-[11px] text-status-err hover:underline">Remove</button>}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => runSkill(skill)} disabled={disabled} className={primaryButtonClass}><Play className="h-3.5 w-3.5" />Run skill</button>
                    <button type="button" onClick={() => toggleDisabled(skill.id)} className={secondaryButtonClass}>{disabled ? 'Enable' : 'Disable'}</button>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="rounded-xl border border-dashed border-line p-5">
            <h3 className="text-[13px] font-medium text-ink">Create a constrained custom skill</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">Import a JSON definition with an id, name, version, operation, and optional width/height parameters. Definitions are validated before installation.</p>
            <button type="button" onClick={() => importRef.current?.click()} className={`${secondaryButtonClass} mt-3`}><Plus className="h-3.5 w-3.5" />Import skill definition</button>
          </section>
        </div>
      </main>
    </CreativeLayout>
  );
}
