import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { analyzeInterviewAnswer } from '../lib/engine';
import { interviewQuestionsForJob } from '../lib/interview';
import type { CoachFocus, SavedAnswer, StarStory } from '../types';

const FOCUSES: CoachFocus[] = ['Core Role Skills', 'Behavioral (STAR)', 'Problem Solving & Cases'];
const BAR_HEIGHTS = [14, 26, 20, 32, 12, 28, 34, 16, 24, 30, 14, 26, 10, 22, 34, 28, 18, 12, 24, 32, 16, 28, 20, 12];

export default function InterviewCoach() {
  const { state, activeResume, patchInterview, logInterview, notify, jobs, jobById } = useStore();
  const interview = state.interview;
  const [seconds, setSeconds] = useState(24);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const recordingRef = useRef(false);
  const pausedRef = useRef(false);
  const [voiceStatus, setVoiceStatus] = useState('Voice Answer Ready');
  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ stop: () => void; start: () => void; pause?: () => void; resume?: () => void } | null>(null);
  const baseTranscriptRef = useRef('');
  const finalTranscriptRef = useRef('');
  const [storyDraft, setStoryDraft] = useState({ title: '', situation: '', task: '', action: '', result: '' });
  const stories = interview.starStories ?? [];
  const savedAnswers = interview.savedAnswers ?? [];

  const contextJob = jobById(interview.jobId) ?? jobById(state.savedJobIds[0]) ?? jobs[0];
  const questions = useMemo(
    () => interviewQuestionsForJob(contextJob ?? null, interview.focus, state.profile.careerField),
    [contextJob, interview.focus, state.profile.careerField],
  );
  const q = questions[interview.qIndex % questions.length];
  const answer = interview.answers[q.id] ?? '';
  const fb = interview.feedback[q.id];
  const contextLabel = contextJob ? `${contextJob.title} • ${contextJob.company}` : state.profile.targetRole;

  useEffect(() => {
    if (!recording || paused) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording, paused]);

  const stopVoice = () => {
    recordingRef.current = false;
    pausedRef.current = false;
    try {
      if (mediaRef.current && mediaRef.current.state !== 'inactive') mediaRef.current.stop();
    } catch { /* noop */ }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    mediaRef.current = null;
    streamRef.current = null;
    recognitionRef.current = null;
  };

  useEffect(() => () => stopVoice(), []);
  useEffect(() => { recordingRef.current = recording; }, [recording]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const setAnswer = (value: string) => {
    patchInterview({ answers: { ...state.interview.answers, [q.id]: value } });
  };

  const startRecording = async () => {
    if (recording) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceStatus('Type your answer below');
      notify('Microphone unavailable — type your answer instead');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      if (typeof MediaRecorder !== 'undefined') {
        const rec = new MediaRecorder(stream);
        rec.start();
        mediaRef.current = rec;
      }
      const SR = (window as unknown as { SpeechRecognition?: new () => never; webkitSpeechRecognition?: new () => never }).SpeechRecognition
        ?? (window as unknown as { webkitSpeechRecognition?: new () => never }).webkitSpeechRecognition;
      if (SR) {
        try {
          const recognition = new SR() as unknown as {
            continuous: boolean; interimResults: boolean; lang: string;
            onresult: (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void;
            stop: () => void; start: () => void; pause?: () => void; resume?: () => void; onend?: () => void;
          };
          baseTranscriptRef.current = answer;
          finalTranscriptRef.current = '';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = state.settings.lang === 'en' ? 'en-US' : state.settings.lang;
          recognition.onresult = (event) => {
            let interim = '';
            const startIndex = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
            for (let i = startIndex; i < event.results.length; i++) {
              const res = event.results[i];
              if (!res || !res[0]) continue;
              if ((res as unknown as { isFinal?: boolean }).isFinal) {
                finalTranscriptRef.current += `${res[0].transcript} `;
              } else {
                interim += res[0].transcript;
              }
            }
            const base = baseTranscriptRef.current ? `${baseTranscriptRef.current} ` : '';
            setAnswer(`${base}${finalTranscriptRef.current}${interim}`.trim());
          };
          recognition.onend = () => {
            if (recordingRef.current && !pausedRef.current) {
              try { recognition.start(); } catch { /* noop */ }
            }
          };
          recognition.start();
          recognitionRef.current = recognition;
        } catch { /* speech recognition optional */ }
      }
      recordingRef.current = true;
      pausedRef.current = false;
      setSeconds(0);
      setRecording(true);
      setPaused(false);
      setVoiceStatus('Recording…');
    } catch {
      setVoiceStatus('Type your answer below');
      notify('Microphone unavailable — type your answer instead');
    }
  };

  const togglePause = () => {
    if (!recording) {
      notify('Start recording first');
      return;
    }
    if (paused) {
      try { mediaRef.current?.resume(); } catch { /* noop */ }
      try { recognitionRef.current?.resume?.(); } catch { /* noop */ }
      pausedRef.current = false;
      setPaused(false);
      setVoiceStatus('Recording…');
    } else {
      try { mediaRef.current?.pause(); } catch { /* noop */ }
      try { recognitionRef.current?.pause?.(); } catch { /* noop */ }
      pausedRef.current = true;
      setPaused(true);
      setVoiceStatus('Paused');
    }
  };

  const restart = () => {
    stopVoice();
    setRecording(false);
    setPaused(false);
    setSeconds(0);
    setVoiceStatus('Voice Answer Ready');
    notify('Recording reset');
  };

  const doneRecording = () => {
    stopVoice();
    setRecording(false);
    setPaused(false);
    setVoiceStatus(answer.trim() ? 'Answer captured' : 'Voice Answer Ready');
    if (recording) notify('Recording captured — add or edit the transcript before feedback');
  };

  const getFeedback = () => {
    if (!answer.trim()) {
      notify('Add a spoken or written answer first');
      return;
    }
    const result = analyzeInterviewAnswer(q, answer);
    patchInterview({ feedback: { ...state.interview.feedback, [q.id]: result } });
    logInterview(q.id, result.score);
    notify('Coaching feedback ready');
  };

  const nextQuestion = () => {
    stopVoice();
    setRecording(false);
    setPaused(false);
    setSeconds(0);
    setVoiceStatus('Voice Answer Ready');
    patchInterview({ qIndex: (interview.qIndex + 1) % questions.length });
  };

  const changeFocus = (focus: CoachFocus) => {
    stopVoice();
    setRecording(false);
    setPaused(false);
    setSeconds(0);
    patchInterview({ focus, qIndex: 0 });
  };

  const saveStory = () => {
    const title = storyDraft.title.trim();
    const parts = [storyDraft.situation, storyDraft.task, storyDraft.action, storyDraft.result].map((value) => value.trim());
    if (!title || parts.some((value) => !value)) {
      notify('Fill the title, situation, task, action and result');
      return;
    }
    const story: StarStory = {
      id: `star-${Date.now().toString(36)}`,
      title,
      situation: parts[0],
      task: parts[1],
      action: parts[2],
      result: parts[3],
      updatedAt: new Date().toISOString(),
    };
    patchInterview({ starStories: [story, ...stories] });
    setStoryDraft({ title: '', situation: '', task: '', action: '', result: '' });
    notify('STAR story saved');
  };

  const loadStory = (story: StarStory) => {
    setAnswer(`Situation: ${story.situation}\nTask: ${story.task}\nAction: ${story.action}\nResult: ${story.result}`);
    notify('STAR story loaded into the answer');
  };

  const removeStory = (id: string) => {
    patchInterview({ starStories: stories.filter((story) => story.id !== id) });
    notify('STAR story removed');
  };

  const saveAnswerToBank = () => {
    if (!answer.trim()) {
      notify('Add an answer first');
      return;
    }
    const id = `${contextJob?.id ?? 'general'}:${q.id}`;
    const entry: SavedAnswer = {
      id,
      questionId: q.id,
      prompt: q.prompt,
      focus: interview.focus,
      ...(contextJob ? { jobId: contextJob.id } : {}),
      role: contextJob?.title ?? state.profile.targetRole,
      company: contextJob?.company ?? 'General',
      answer: answer.trim(),
      updatedAt: new Date().toISOString(),
    };
    const exists = savedAnswers.some((item) => item.id === id);
    patchInterview({
      savedAnswers: exists ? savedAnswers.map((item) => (item.id === id ? entry : item)) : [entry, ...savedAnswers],
    });
    notify(exists ? 'Answer bank updated' : 'Answer saved to answer bank');
  };

  const loadSavedAnswer = (item: SavedAnswer) => {
    setAnswer(item.answer);
    notify('Saved answer loaded');
  };

  const removeSavedAnswer = (id: string) => {
    patchInterview({ savedAnswers: savedAnswers.filter((item) => item.id !== id) });
    notify('Saved answer removed');
  };

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const loggedCount = state.interviewLog.length;

  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="row wrap">
          <span className="chip peri sm">Q{(interview.qIndex % questions.length) + 1} / {questions.length}</span>
          <span className="chip outline sm wrap-text">Context: {contextLabel}</span>
          <span className="chip outline sm wrap-text">{state.profile.location} • {state.profile.targetRole}</span>
        </div>
        <span className="chip teal sm wrap-text">Resume: {activeResume.name.split(' (')[0]}</span>
      </div>

      <div className="coach-grid">
        <div className="stack">
          <div className="card c-mint tight" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div className="small strong">Context: {contextLabel}</div>
              <div className="small mt-4" style={{ opacity: 0.8 }}>{interview.focus} • {loggedCount} mock{loggedCount === 1 ? '' : 's'} logged</div>
            </div>
            <span className="tag" style={{ background: 'rgba(13,61,56,0.12)' }}>{state.profile.targetRole}</span>
          </div>

          <section className="card c-teal">
            <div className="row between">
              <span className="label" style={{ color: 'var(--on-teal)' }}>Interview Prompt</span>
              <span className="small mono" style={{ color: 'var(--on-teal)' }}>{interview.targetMin} min target</span>
            </div>
            <h2 className="h1" style={{ marginTop: 12, fontSize: 27 }}>{q.prompt}</h2>
            <div className="row wrap mt-12" style={{ gap: 6 }}>
              {q.keyPoints.slice(0, 4).map((k) => <span key={k} className="chip sm" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }}>{k}</span>)}
            </div>
          </section>

          <section className="card">
            <div className="row between">
              <span className="row small strong"><span className={`dot ${recording && !paused ? '' : 'muted'}`} style={recording && !paused ? { background: 'var(--orange)' } : undefined} /> {voiceStatus}</span>
              <span className="mono strong" style={{ fontSize: 16 }}>{clock}</span>
            </div>
            <div className={`wave mt-12 ${recording && !paused ? '' : 'still'}`} aria-hidden="true">
              {BAR_HEIGHTS.map((h, i) => (
                <i key={i} style={{ height: h, animationDelay: `${(i % 7) * 0.12}s` }} />
              ))}
            </div>
            <div className="grid g4 mt-12" style={{ gap: 8 }}>
              <button className={`btn ${recording && !paused ? 'btn-primary record-live' : 'btn-primary'}`} onClick={startRecording} disabled={recording}>
                <span className="ms sm">mic</span> Record
              </button>
              <button className="btn btn-mint" onClick={togglePause}>
                <span className="ms sm">{paused ? 'play_arrow' : 'pause_circle'}</span> {paused ? 'Resume' : 'Pause'}
              </button>
              <button className="btn btn-peri" onClick={restart}><span className="ms sm">replay</span> Restart</button>
              <button className="btn btn-teal" onClick={doneRecording}><span className="ms sm">check_circle</span> Done</button>
            </div>
            <div className="mt-16">
              <span className="field-label">Transcript / Written Answer</span>
              <textarea
                className="field"
                style={{ minHeight: 120 }}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer, or press Record and speak. Speech is transcribed when your browser supports it."
              />
              <div className="row between mt-4">
                <span className="tiny muted">Voice stays on this device. Audio is not uploaded.</span>
                <span className="tiny muted mono">{answer.trim() ? answer.trim().split(/\s+/).length : 0} words</span>
              </div>
            </div>
            <button className="btn btn-primary btn-block mt-12" onClick={getFeedback}>
              <span className="ms sm">auto_awesome</span> Get Coaching Feedback
            </button>
            <button className="btn btn-outline btn-block mt-8" onClick={saveAnswerToBank}>
              <span className="ms sm">bookmark_add</span> Save Answer to Bank
            </button>
          </section>
        </div>

        <div className="stack">
          <section className="card tight">
            <div className="card-head">
              <span className="label muted">Interview Coach Defaults</span>
              <span className="small strong accent-emerald">Auto-saved</span>
            </div>
            <div className="form-grid mt-12">
              <label className="full">
                <span className="field-label">Target Role / Job Description</span>
                <select
                  className="field"
                  value={contextJob?.id ?? ''}
                  onChange={(e) => patchInterview({ jobId: e.target.value || undefined, qIndex: 0 })}
                >
                  {!contextJob ? <option value="">No live role loaded</option> : null}
                  {contextJob && !jobs.some((j) => j.id === contextJob.id) ? (
                    <option value={contextJob.id}>{contextJob.title} — {contextJob.company}</option>
                  ) : null}
                  {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.company}</option>)}
                </select>
                <span className="tiny muted">Questions and key points come from this job description.</span>
              </label>
              <label>
                <span className="field-label">Coach Focus</span>
                <select className="field" value={interview.focus} onChange={(e) => changeFocus(e.target.value as CoachFocus)}>
                  {FOCUSES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label>
                <span className="field-label">Mock Answer Target</span>
                <select className="field" value={interview.targetMin} onChange={(e) => patchInterview({ targetMin: Number(e.target.value) })}>
                  <option value={2}>2 min (Concise)</option>
                  <option value={4}>4 min (Deep Dive)</option>
                </select>
              </label>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Coaching Feedback</h2>
              {fb ? <span className="chip emerald">{fb.score.toFixed(1)} / 10</span> : <span className="tag ghost">Not scored</span>}
            </div>
            {fb ? (
              <>
                <div className="grid g2 mt-12" style={{ gap: 10 }}>
                  <div className="card c-mint tight" style={{ borderRadius: 16 }}>
                    <div className="label">Answer Quality</div>
                    <div className="strong mt-8">{fb.quality}</div>
                  </div>
                  <div className="card c-peri tight" style={{ borderRadius: 16 }}>
                    <div className="label">Delivery</div>
                    <div className="strong mt-8">{fb.delivery}</div>
                  </div>
                </div>
                <p className="small soft mt-12" style={{ lineHeight: 1.65 }}>{fb.strengths}</p>
                <p className="small mt-8" style={{ color: 'var(--on-teal)', lineHeight: 1.65 }}>{fb.improve}</p>
                <button className="btn btn-teal btn-block mt-16" onClick={nextQuestion}>
                  Continue to Next Question <span className="ms sm">arrow_forward</span>
                </button>
              </>
            ) : (
              <div className="empty">
                <span className="ms">mic</span>
                <b className="soft">No feedback yet</b>
                <span className="small">Record or write an answer, then press “Get Coaching Feedback”. You will get a score, delivery notes and the key points to add.</span>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>STAR Story Bank</h2>
              <span className={`tag ${stories.length ? 'teal' : 'ghost'}`}>{stories.length} saved</span>
            </div>
            <p className="small muted mt-8">Save a real story once. Reuse it in any behavioral answer.</p>
            <div className="form-grid mt-12">
              <label className="full">
                <span className="field-label">Story Title</span>
                <input className="field" value={storyDraft.title} onChange={(e) => setStoryDraft({ ...storyDraft, title: e.target.value })} placeholder="Example: Led the offline sync launch" />
              </label>
              <label>
                <span className="field-label">Situation</span>
                <textarea className="field" style={{ minHeight: 70 }} value={storyDraft.situation} onChange={(e) => setStoryDraft({ ...storyDraft, situation: e.target.value })} />
              </label>
              <label>
                <span className="field-label">Task</span>
                <textarea className="field" style={{ minHeight: 70 }} value={storyDraft.task} onChange={(e) => setStoryDraft({ ...storyDraft, task: e.target.value })} />
              </label>
              <label>
                <span className="field-label">Action</span>
                <textarea className="field" style={{ minHeight: 70 }} value={storyDraft.action} onChange={(e) => setStoryDraft({ ...storyDraft, action: e.target.value })} />
              </label>
              <label>
                <span className="field-label">Result</span>
                <textarea className="field" style={{ minHeight: 70 }} value={storyDraft.result} onChange={(e) => setStoryDraft({ ...storyDraft, result: e.target.value })} />
              </label>
            </div>
            <button className="btn btn-primary btn-block mt-12" onClick={saveStory}>
              <span className="ms sm">bookmark_add</span> Save STAR Story
            </button>
            {stories.length ? (
              <div className="stack-sm mt-16">
                {stories.map((story) => (
                  <div key={story.id} className="card tight" style={{ background: 'var(--surface-2)' }}>
                    <div className="row between" style={{ gap: 8 }}>
                      <span className="strong small">{story.title}</span>
                      <button className="btn btn-ghost btn-sm" onClick={() => removeStory(story.id)} aria-label={`Delete ${story.title}`}>
                        <span className="ms sm">delete</span>
                      </button>
                    </div>
                    <p className="small muted mt-4" style={{ lineHeight: 1.5 }}>{story.result.length > 140 ? `${story.result.slice(0, 140)}…` : story.result}</p>
                    <button className="btn btn-outline btn-sm mt-8" onClick={() => loadStory(story)}>Use in answer</button>
                  </div>
                ))}
              </div>
            ) : <p className="small muted mt-12">No STAR stories saved yet.</p>}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Answer Bank</h2>
              <span className={`tag ${savedAnswers.length ? 'teal' : 'ghost'}`}>{savedAnswers.length} saved</span>
            </div>
            {savedAnswers.length ? (
              <div className="stack-sm mt-12">
                {savedAnswers.map((item) => (
                  <div key={item.id} className="card tight" style={{ background: 'var(--surface-2)' }}>
                    <div className="label muted">{item.company} • {item.focus}</div>
                    <div className="small strong mt-4">{item.prompt}</div>
                    <p className="small muted mt-4" style={{ lineHeight: 1.5 }}>{item.answer.length > 160 ? `${item.answer.slice(0, 160)}…` : item.answer}</p>
                    <div className="row wrap mt-8">
                      <button className="btn btn-outline btn-sm" onClick={() => loadSavedAnswer(item)}>Use answer</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => removeSavedAnswer(item.id)}>
                        <span className="ms sm">delete</span> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="small muted mt-12">Save your current answer to reuse it later for this role.</p>}
          </section>

          <section className="card tight">
            <div className="row between">
              <span className="h3">Session Progress</span>
              <span className="tag teal">{loggedCount} logged</span>
            </div>
            <div className="stack-sm mt-12">
              {questions.map((qq, i) => (
                <div key={qq.id} className="row between" style={{ gap: 8 }}>
                  <span className={`small ${i === interview.qIndex % questions.length ? 'strong' : 'muted'}`} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Q{i + 1}. {qq.prompt}
                  </span>
                  {state.interview.feedback[qq.id] ? (
                    <span className="chip emerald sm">{state.interview.feedback[qq.id].score.toFixed(1)}</span>
                  ) : (
                    <span className="chip outline sm">todo</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
