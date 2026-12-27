import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { ROADMAPS } from '../data/seed';
import { localAssistantReply, type AssistantContext } from '../lib/engine';
import { dueFollowUpReminders } from '../lib/followUp';
import { askRemoteAI, isRemoteConfigured, providerInfo } from '../lib/ai';
import { Brand } from '../components/Logo';

export default function Assistant() {
  const { state, activeResume, addChat, clearChat, notify, jobs } = useStore();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.chat.length, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const keepInputVisible = () => {
      if (document.activeElement === inputRef.current) {
        inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    };
    vv.addEventListener('resize', keepInputVisible);
    window.addEventListener('resize', keepInputVisible);
    return () => {
      vv.removeEventListener('resize', keepInputVisible);
      window.removeEventListener('resize', keepInputVisible);
    };
  }, []);

  const quick = [
    { icon: 'analytics', title: 'Resume Analysis', sub: `Check ${activeResume.name.split(' (')[0]} vs ${jobs[0]?.company ?? 'live roles'}`, text: jobs[0] ? `How does my resume match ${jobs[0].company}?` : 'How does my resume match a live role?' },
    { icon: 'search', title: 'Job Search', sub: `Find remote ${state.profile.targetRole} roles`, text: `Find remote ${state.profile.targetRole} roles` },
    { icon: 'route', title: 'Roadmap Next Step', sub: 'Next milestone in my track', text: 'What is my next roadmap step?' },
    { icon: 'mic', title: 'Mock Interview', sub: 'Practice a role-relevant question', text: 'Start a mock interview' },
  ];

  const buildContext = (): AssistantContext => ({
    profile: state.profile,
    resume: activeResume,
    jobs,
    pipeline: state.pipeline,
    dueFollowUps: dueFollowUpReminders(state.pipeline, state.settings.followUpDays).map((r) => ({ company: r.application.company, role: r.application.role })),
    roadmapDone: state.roadmapDone,
    interviewCount: state.interviewLog.length,
  });

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    addChat({ role: 'user', content: text });
    setInput('');
    setSending(true);
    const ctx = buildContext();
    const local = localAssistantReply(text, ctx);
    let reply = local;
    let note = 'Answered by the built-in local engine';
    if (isRemoteConfigured(state.settings)) {
      const track = ROADMAPS[state.profile.careerField];
      const system = `You are AiVance, a concise career assistant for ${state.profile.name}, targeting ${state.profile.targetRole} in ${state.profile.location}. Answer in at most 140 words. Use only this context:
Resume: ${activeResume.name}. Summary: ${activeResume.summary}. Skills: ${activeResume.skills.join(', ')}.
Pipeline: ${state.pipeline.map((p) => `${p.company} ${p.role} (${p.stage})`).join('; ')}.
Jobs in market: ${jobs.slice(0, 12).map((j) => `${j.title} at ${j.company} (${j.salaryLabel}, ${j.country})`).join('; ') || 'none loaded'}.
Roadmap (${track.label}): ${track.milestones.map((m) => `${m.title}${state.roadmapDone.includes(m.id) ? ' [done]' : ''}`).join('; ')}.`;
      const remote = await askRemoteAI(state.settings, system, text);
      if (remote) {
        reply = remote;
        note = `Answered by ${providerInfo(state.settings.aiProvider).label}`;
      } else {
        note = 'Cloud AI unavailable — answered with the local engine';
      }
    }
    addChat({ role: 'assistant', content: reply, note });
    setSending(false);
  };

  const ctxCount = `${activeResume.name.split(' (')[0]} + ${jobs.length} live roles`;

  return (
    <div className="stack" style={{ maxWidth: 980, marginInline: 'auto' }}>
      <div className="row between wrap">
        <div className="row wrap">
          <span className="chip outline sm"><span className="ms sm">bolt</span> {isRemoteConfigured(state.settings) ? providerInfo(state.settings.aiProvider).label : 'Built-in local engine'}</span>
          <span className="chip teal sm"><span className="dot" /> Live</span>
        </div>
        <div className="row wrap">
          <span className="small muted">Context: {ctxCount}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { clearChat(); notify('Conversation cleared'); }}><span className="ms sm">delete_sweep</span> Clear chat</button>
        </div>
      </div>

      <section className="card flush">
        <div className="row between wrap" style={{ padding: '16px 20px 12px', borderBottom: '1px solid var(--line)' }}>
          <div className="row" style={{ gap: 10 }}>
            <span style={{ color: '#111317' }}><Brand sub="" size={22} /></span>
            <span className="strong">Career Assistant</span>
          </div>
          <span className="small muted">Wired to your resume, pipeline and target roles</span>
        </div>

        <div ref={logRef} className="chat-log" style={{ padding: 20, maxHeight: '52dvh', overflowY: 'auto' }}>
          {state.chat.map((m) => (
            <div key={m.id} className={`bubble ${m.role}`}>
              {m.role === 'assistant' ? (
                <div className="who"><span style={{ color: '#111317' }}><Brand sub="" size={13} /></span> Just now</div>
              ) : null}
              {m.content}
              {m.note ? <div className="note">{m.note}</div> : null}
            </div>
          ))}
          {sending ? (
            <div className="typing" aria-label="Assistant is thinking"><i /><i /><i /></div>
          ) : null}
        </div>

        <div style={{ padding: '12px 20px 20px', borderTop: '1px solid var(--line)' }}>
          <div className="label muted" style={{ marginBottom: 8 }}>Quick Commands</div>
          <div className="grid g4" style={{ gap: 8, marginBottom: 12 }}>
            {quick.map((q) => (
              <button key={q.title} className="card tight clickable" style={{ borderRadius: 14, textAlign: 'start', background: 'var(--surface-2)' }} onClick={() => send(q.text)} disabled={sending}>
                <div className="row between">
                  <span className="ms sm accent-emerald">{q.icon}</span>
                  <span className="ms sm muted">north_east</span>
                </div>
                <div className="small strong mt-8">{q.title}</div>
                <div className="tiny muted mt-4">{q.sub}</div>
              </button>
            ))}
          </div>
          <div className="chat-input">
            <textarea
              ref={inputRef}
              className="field grow"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget;
                window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="Ask about jobs, resume, or prep…"
              aria-label="Message"
            />
            <button className="btn btn-primary btn-icon" style={{ width: 46, height: 46 }} aria-label="Send message" onClick={() => void send()} disabled={sending || !input.trim()}>
              <span className="ms">send</span>
            </button>
          </div>
          <div className="row wrap mt-8">
            <span className="tiny muted">Uses your profile, resume, and saved roles right on this device unless you connect a custom AI provider.</span>
            <span className="grow" />
            <Link to="/settings" className="link small">AI engine settings</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
