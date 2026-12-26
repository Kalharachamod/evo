import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CropThumb } from '@/components/CropThumb';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  Activity,
  AudioLines,
  BarChart3,
  Bell,
  Bug,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Droplets,
  Info,
  Keyboard,
  Leaf,
  ListChecks,
  MapPin,
  Menu,
  MessageSquareText,
  Mic,
  Plus,
  Send,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
  Wind,
  ArrowRight,
} from 'lucide-react';
import { useAppStore, uid } from '@/store/useAppStore';
import { useSpeech, speechSupport } from '@/lib/speech';
import { aiStatus, askEvo, type AiStatus, type Reply } from './brain';
import { analyzeCropImage, toJpegDataUrl } from '@/lib/analysis';
import { useT } from '@/i18n/useT';
import { LANGS } from '@/i18n/strings';
import { cropName, farmHealth, useFields, useRiskAlerts } from '@/lib/farm';
import { CROPS } from '@/data/crops';
import { IMG } from '@/data/assets';
import { formatTime, formatWhen } from '@/lib/format';
import type { ChatMessage, CropId } from '@/types';

type HeroState = 'idle' | 'listening' | 'thinking' | 'speaking';

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') ? (
          <b key={i} className="font-semibold text-white">
            {part.slice(2, -2)}
          </b>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function Waveform({ active }: { active: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 80);
    return () => window.clearInterval(id);
  }, [active]);
  return (
    <div className="flex h-16 w-full max-w-[420px] items-center justify-center gap-[2px]" aria-hidden>
      {Array.from({ length: 90 }, (_, i) => {
        const center = 1 - Math.abs(i - 45) / 45;
        const env = center ** 1.6;
        const h = active ? 2 + env * 58 * (0.3 + 0.7 * Math.abs(Math.sin(i * 0.9 + tick * 0.8) * Math.cos(i * 0.37 + tick * 0.35))) : 2 + env * 6;
        return <span key={i} className="w-[2px] rounded-full bg-holo-400 transition-[height] duration-75" style={{ height: h, opacity: 0.25 + center * 0.75, boxShadow: active ? '0 0 6px #3ef0c0' : undefined }} />;
      })}
    </div>
  );
}

/** Big EVO portrait with holographic rings and a glowing base platform. */
function EvoHero({ state, energy }: { state: HeroState; energy: number }) {
  return (
    <div className="relative mx-auto aspect-[46/42] w-full max-w-[460px]">
      <svg viewBox="0 0 460 420" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="heroGlow" cx="0.5" cy="0.45" r="0.5">
            <stop offset="0" stopColor="#3ef0c0" stopOpacity=".35" />
            <stop offset="1" stopColor="#3ef0c0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="230" cy="190" r="200" fill="url(#heroGlow)" opacity={state === 'speaking' ? 0.7 + energy * 0.3 : 0.6} />
      </svg>
      <img
        src={IMG.evoPortrait}
        alt="EVO"
        draggable={false}
        className={clsx('absolute inset-0 h-full w-full object-cover [mask-image:radial-gradient(ellipse_62%_70%_at_50%_45%,black_70%,transparent)]', state === 'speaking' && 'animate-talk')}
      />
      <svg viewBox="0 0 460 420" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        <g style={{ transformOrigin: '230px 190px' }} className={state === 'thinking' ? 'animate-spin-fast' : 'animate-spin-slow'}>
          <circle cx="230" cy="190" r="205" fill="none" stroke="#3ef0c0" strokeWidth="3" strokeDasharray="90 40 20 40" strokeLinecap="round" opacity=".85" />
        </g>
        <g style={{ transformOrigin: '230px 190px' }} className={state === 'thinking' ? 'animate-spin-fast-rev' : 'animate-spin-slower'}>
          <circle cx="230" cy="190" r="214" fill="none" stroke="#3ef0c0" strokeWidth="1.2" strokeDasharray="4 10" opacity=".6" />
        </g>
        {state === 'listening' && <circle cx="230" cy="190" r="196" fill="none" stroke="#5cf3cf" strokeWidth="3" className="animate-pulse" />}
      </svg>
    </div>
  );
}

const DEMO_CHAT: ChatMessage[] = [
  { id: 'demo-u', role: 'user', text: 'Hey EVO, I found yellow spots on my tomato leaves. What is it and what should I do?', time: '' },
  {
    id: 'demo-e',
    role: 'evo',
    text: "I've analyzed the symptoms. This looks like **Early Blight** on tomato (≈ 94% confidence). Here's what you should do:",
    steps: ['Remove and destroy affected leaves.', 'Apply a bio-fungicide (Trichoderma spp.) or neem-based spray.', 'If the disease is spreading, use a registered fungicide such as Azoxystrobin 25% SC at 0.5 ml per litre of water.'],
    note: 'Spray in the early morning or evening and repeat after 7 days. Also, improve air circulation by proper pruning.',
    time: '',
  },
];

export function AssistantPage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const outlet = useOutletContext<{ openMenu: () => void } | undefined>();
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const chat = useAppStore((s) => s.chat);
  const tasks = useAppStore((s) => s.tasks);
  const scans = useAppStore((s) => s.scans);
  const weather = useAppStore((s) => s.weather);
  const fields = useFields();
  const alerts = useRiskAlerts();
  const addMessage = useAppStore((s) => s.addMessage);
  const clearChat = useAppStore((s) => s.clearChat);
  const addTask = useAppStore((s) => s.addTask);
  const addScan = useAppStore((s) => s.addScan);
  const voiceReplies = useAppStore((s) => s.voiceReplies);
  const setVoiceReplies = useAppStore((s) => s.setVoiceReplies);

  const { speak, stopSpeaking, listen, stopListening, speaking, listening, interim, energy } = useSpeech();
  const [thinking, setThinking] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [lastSpeech, setLastSpeech] = useState("This looks like Early Blight on tomato. Remove the affected leaves first, then apply a bio-fungicide. I've put the full plan on screen.");
  const [ai, setAi] = useState<AiStatus>('offline');
  useEffect(() => {
    let live = true;
    const check = () => aiStatus().then((s) => live && setAi(s));
    check();
    const id = window.setInterval(check, 20_000);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const handledParams = useRef(false);

  const speechLang = LANGS.find((l) => l.id === lang)!.speech;
  const state: HeroState = listening ? 'listening' : thinking ? 'thinking' : speaking ? 'speaking' : 'idle';
  const messages = chat.length ? chat : DEMO_CHAT;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [chat.length, thinking]);

  const respond = useCallback(
    (reply: Reply) => {
      addMessage({ id: uid(), role: 'evo', text: reply.text, steps: reply.steps, note: reply.note, sources: reply.sources, ai: reply.ai, time: new Date().toISOString() });
      const speech = reply.speech ?? reply.text.replace(/\*\*/g, '');
      setLastSpeech(speech);
      if (voiceReplies) speak(speech, speechLang);
    },
    [addMessage, speak, speechLang, voiceReplies],
  );

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || thinking) return;
      setError('');
      stopSpeaking();
      addMessage({ id: uid(), role: 'user', text: q, time: new Date().toISOString() });
      setThinking(true);
      try {
        // history excludes the question we just added (it is sent separately)
        respond(await askEvo(q, { lang, tasks, scans, history: useAppStore.getState().chat.slice(0, -1), addTask }));
      } finally {
        setThinking(false);
      }
    },
    [addMessage, addTask, lang, respond, stopSpeaking, tasks, thinking],
  );

  const startVoice = useCallback(async () => {
    if (listening) return stopListening();
    if (!speechSupport.stt) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge, or type your question.');
      return;
    }
    setError('');
    try {
      const said = await listen(speechLang);
      if (said) send(said);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not use the microphone.');
    }
  }, [listen, listening, send, speechLang, stopListening]);

  const onImage = async (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const typed = input.toLowerCase();
    const crop: CropId = (['paddy', 'chili', 'banana', 'potato'] as CropId[]).find((c) => typed.includes(c)) ?? 'tomato';
    const question = input.trim() || 'Can you check this photo?';
    addMessage({ id: uid(), role: 'user', text: question, image: url, time: new Date().toISOString() });
    setInput('');
    setThinking(true);
    try {
      if (ai === 'online') {
        // the AI looks at the actual photo
        const image = await toJpegDataUrl(url);
        respond(await askEvo(question, { lang, tasks, scans, history: useAppStore.getState().chat.slice(0, -1), addTask, image }));
        return;
      }
      // offline: measure only – never guess a disease name
      const r = await analyzeCropImage(url, crop, 'leaf');
      if (!r.isPlant) {
        respond({ text: "This photo doesn't look like a crop. Please send a close, clear photo of one leaf, stem or fruit in daylight." });
        return;
      }
      addScan(r.scan);
      const text = `I measured your photo: about **${r.scan.affectedPct}%** of the visible plant tissue looks damaged (photo quality: ${r.scan.quality}). I can't name the disease or pest while my AI server is ${ai === 'no-key' ? 'missing its API key' : 'offline'}.`;
      respond({
        text,
        steps: ['Remove and destroy badly affected leaves.', 'Avoid wetting the leaves when watering; water at the base.', 'Show the plant to your local Agriculture Instructor if it is spreading.'],
        note: ai === 'no-key' ? 'Add your free GEMINI_API_KEY in services/api/.env for a full AI diagnosis.' : 'Start the AI server (services/api/start.ps1) for a full AI diagnosis.',
        speech: `About ${r.scan.affectedPct} percent of the plant looks damaged. I need my AI server to name the problem.`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not analyse the image.');
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (handledParams.current) return;
    handledParams.current = true;
    const q = params.get('q');
    const voice = params.get('voice');
    if (q || voice) setParams({}, { replace: true });
    if (q) send(q);
    else if (voice) startVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
    setInput('');
  };

  const healthy = fields.filter((f) => f.health != null && f.health >= 85).length;
  const atRisk = fields.filter((f) => f.health != null && f.health < 85 && f.health >= 70).length;
  const infected = fields.filter((f) => f.health != null && f.health < 70).length;
  const healthPct = farmHealth(fields);
  const nextTask = [...tasks].filter((x) => !x.done && new Date(x.due) > new Date()).sort((a, b) => +new Date(a.due) - +new Date(b.due))[0];
  const topAlert = alerts[0];
  const worstField = [...fields].filter((f) => f.health != null).sort((a, b) => (a.health ?? 0) - (b.health ?? 0))[0];

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#03130d] pb-24 text-slate-100 lg:pb-4">
      {/* background */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_25%,rgba(25,214,164,.16),transparent_55%),radial-gradient(ellipse_at_0%_100%,rgba(31,122,61,.35),transparent_45%),radial-gradient(ellipse_at_100%_0%,rgba(31,122,61,.25),transparent_45%)]" />
      <img src={IMG.assistantLeft} alt="" className="pointer-events-none absolute bottom-0 left-0 hidden h-[45%] w-[260px] object-cover opacity-50 [mask-image:linear-gradient(to_right,black,transparent),linear-gradient(to_top,black,transparent)] [mask-composite:intersect] xl:block" />

      {/* header */}
      <header className="relative flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <button className="rounded-lg p-2 hover:bg-white/10 lg:hidden" onClick={() => outlet?.openMenu()} aria-label="Open menu">
          <Menu size={19} />
        </button>
        <span className="hidden items-center gap-2 border-l border-white/20 pl-4 text-[14.5px] text-white/90 sm:flex">
          <Leaf size={17} className="text-[#7cd36b]" /> Your AI Farming Companion
          <span
            title={
              ai === 'online'
                ? 'Connected to the EVO AI server – EVO can answer any farming question.'
                : ai === 'no-key'
                  ? 'The AI server is running but has no API key. Add your free GEMINI_API_KEY to services/api/.env.'
                  : 'The AI server is not running. EVO answers only basic questions offline. Start it from services/api.'
            }
            className={clsx(
              'ml-2 flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium',
              ai === 'online' ? 'border-[#3fd66b]/50 text-[#7cd36b]' : 'border-amber-400/50 text-amber-300',
            )}
          >
            <span className={clsx('h-2 w-2 rounded-full', ai === 'online' ? 'bg-[#3fd66b] shadow-[0_0_6px_#3fd66b]' : 'bg-amber-400')} />
            {ai === 'online' ? 'AI online' : ai === 'no-key' ? 'AI key missing' : 'Offline mode'}
          </span>
        </span>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {LANGS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLang(l.id)}
              className={clsx(
                'flex h-10 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition sm:px-4',
                lang === l.id ? 'border-[#3fd66b] bg-[#1d7a3a] text-white shadow-[0_0_16px_rgba(63,214,107,.5)]' : 'border-white/25 bg-white/5 text-white/90 hover:bg-white/10',
              )}
            >
              <span className="font-semibold">{l.short}</span>
              <span className="hidden md:inline">{l.id === 'en' ? 'English' : l.id === 'si' ? 'Sinhala' : 'Tamil'}</span>
            </button>
          ))}
          <button className="relative hidden rounded-full p-2 text-white/90 hover:bg-white/10 sm:block" aria-label="Notifications">
            <Bell size={19} />
            <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#3fd66b]" />
          </button>
          <img src={IMG.user} alt="" className="hidden h-10 w-10 rounded-full border-2 border-white/30 object-cover sm:block" />
        </div>
      </header>

      <div className="relative mx-auto grid max-w-[1460px] grid-cols-1 gap-4 px-4 sm:px-6 xl:grid-cols-[minmax(0,0.86fr)_minmax(0,1fr)_minmax(0,1.04fr)]">
        {/* centre */}
        <section className="flex flex-col items-center xl:order-2">
          <EvoHero state={state} energy={energy} />
          <h1 className="relative z-10 -mt-6 text-[33px] font-bold tracking-wide text-white [text-shadow:0_0_18px_rgba(62,240,192,.5)]">EVO</h1>
          <p className="flex items-center gap-3 text-[13.5px] text-white/85">
            <span className="h-px w-10 bg-white/40" /> AI Crop Assistant <span className="h-px w-10 bg-white/40" />
          </p>
          <div className={clsx('mt-4 flex h-10 items-center gap-2 rounded-full border-2 px-7 text-[16px] font-semibold', state === 'idle' ? 'border-white/20 text-white/80' : 'border-[#3fd66b] bg-[#16632f] text-white shadow-[0_0_22px_rgba(63,214,107,.55)]')}>
            <AudioLines size={19} /> {t(`state.${state}` as const)}
          </div>
          <Waveform active={speaking || listening} />
          {listening && <p className="max-w-md text-center text-sm italic text-holo-400">{interim ? `“${interim}”` : 'Listening… speak now'}</p>}

          <div className="mt-1 flex items-end gap-6 sm:gap-9">
            <Control label="Listen Again" onClick={() => speak(lastSpeech, speechLang)} disabled={speaking}>
              <Volume2 size={19} />
            </Control>
            <button
              onClick={startVoice}
              className={clsx('grid h-[67px] w-[67px] place-items-center rounded-full border-[3px] text-white transition', listening ? 'scale-105 border-holo-400 bg-holo-600 shadow-[0_0_30px_rgba(62,240,192,.8)]' : 'border-[#5ee38a] bg-[#1f9a45] shadow-[0_0_26px_rgba(63,214,107,.6)] hover:bg-[#25ad4f]')}
              aria-label={listening ? 'Stop listening' : 'Start talking'}
            >
              <Mic size={27} />
            </button>
            <Control label="Interrupt" onClick={stopSpeaking} disabled={!speaking} red>
              <Square size={17} fill="currentColor" />
            </Control>
            <Control label="Type" onClick={() => inputRef.current?.focus()}>
              <Keyboard size={19} />
            </Control>
          </div>
          {/* hologram base */}
          <div className="relative mt-3 h-10 w-[320px]" aria-hidden>
            <div className="absolute inset-x-0 top-2 mx-auto h-9 w-full rounded-[50%] border-2 border-holo-400/70 shadow-[0_0_30px_rgba(62,240,192,.6),inset_0_0_20px_rgba(62,240,192,.4)]" />
            <div className="absolute inset-x-10 top-4 mx-auto h-5 rounded-[50%] border border-holo-400/50" />
          </div>
          <button onClick={() => setVoiceReplies(!voiceReplies)} className="mt-1 flex items-center gap-1.5 text-xs text-white/50 hover:text-white/80">
            {voiceReplies ? <Volume2 size={13} /> : <VolumeX size={13} />} Voice replies {voiceReplies ? 'on' : 'off'}
          </button>
          {error && <p className="mt-2 max-w-md rounded-xl bg-red-500/15 px-4 py-2 text-center text-sm text-red-200">{error}</p>}
        </section>

        {/* conversation */}
        <section className="flex max-h-[790px] min-h-[460px] flex-col rounded-2xl border border-holo-400/25 bg-[#062a1d]/70 backdrop-blur xl:order-1">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-white">
              <MessageSquareText size={19} className="text-[#7cd36b]" /> Conversation with EVO
            </h2>
            <div className="flex items-center gap-1">
              {chat.length > 0 && (
                <button onClick={clearChat} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Clear conversation">
                  <Trash2 size={15} />
                </button>
              )}
              <button onClick={() => setCollapsed((c) => !c)} className="rounded-lg p-1.5 text-white/80 hover:bg-white/10" aria-label="Collapse conversation">
                <ChevronDown size={17} className={clsx('transition', !collapsed && 'rotate-180')} />
              </button>
            </div>
          </div>
          {!collapsed && (
            <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto p-4">
              <p className="mx-auto w-fit rounded-full bg-[#1d7a3a]/60 px-4 py-1 text-[12px] text-white">Today</p>
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="animate-fade-up">
                    <div className="flex items-start gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/40 text-white/90">
                        <User size={15} />
                      </span>
                      <div className="rounded-2xl rounded-tl-sm border border-[#3fd66b]/40 bg-[#1d6b35]/60 px-4 py-3 text-[13.5px] leading-snug text-white">
                        {m.image && <img src={m.image} alt="Uploaded crop" className="mb-2 max-h-40 rounded-lg" />}
                        {m.text}
                      </div>
                    </div>
                    <p className="mt-1 text-right text-[12px] text-white/60">{m.time ? formatTime(m.time) : '10:21 AM'}</p>
                  </div>
                ) : (
                  <div key={m.id} className="flex animate-fade-up gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#3fd66b]/60 bg-[#14532d] text-[#7cd36b]">
                      <Leaf size={15} />
                    </span>
                    <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-holo-400/25 bg-white/[0.06] px-4 py-3 text-[13.5px] leading-snug text-white/95">
                      <p className="mb-1 flex justify-between text-[13px] font-semibold text-white">
                        EVO <span className="font-normal text-white/60">{m.time ? formatTime(m.time) : '10:21 AM'}</span>
                      </p>
                      <p>
                        <Rich text={m.text} />
                      </p>
                      {m.steps && (
                        <div className="mt-3 rounded-xl border border-holo-400/25 bg-black/20 p-3">
                          <p className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold text-white">
                            <Leaf size={16} className="text-[#7cd36b]" /> Recommended Action Plan
                          </p>
                          <ol className="space-y-1.5">
                            {m.steps.map((s, i) => (
                              <li key={i} className="flex gap-2 text-[13px]">
                                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2f9e44] text-[11px] font-bold text-white">{i + 1}</span>
                                <span>{s}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      {m.note && (
                        <p className="mt-3 flex gap-2 rounded-xl border border-holo-400/25 bg-holo-400/5 p-3 text-[12.5px] text-white/90">
                          <Info size={15} className="mt-0.5 shrink-0 text-holo-400" /> {m.note}
                        </p>
                      )}
                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {m.sources.map((s) => (
                            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="max-w-[220px] truncate rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-holo-400 hover:bg-white/10">
                              🔗 {s.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}
              {thinking && (
                <div className="flex items-center gap-2 text-sm text-white/60">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-holo-400" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </span>
                  EVO is thinking…
                </div>
              )}
              {chat.length === 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {['What tasks do I have today?', 'Will it rain this week?', 'Remind me to spray chili tomorrow'].map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-full border border-holo-400/30 bg-holo-400/5 px-3 py-1.5 text-[12px] text-holo-400 hover:bg-holo-400/10">
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <form onSubmit={submit} className="mt-auto flex items-center gap-2 border-t border-white/10 p-3">
            <button type="button" onClick={() => fileRef.current?.click()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/30 text-white/90 hover:bg-white/10" aria-label="Attach crop photo">
              <Plus size={19} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onImage(e.target.files?.[0])} />
            <div className="relative min-w-0 flex-1">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask EVO anything about your crops..."
                className="h-10 w-full rounded-full border border-white/20 bg-white/5 pl-4 pr-12 text-[13.5px] text-white outline-none placeholder:text-white/50 focus:border-holo-400/60"
              />
              <button type="submit" disabled={!input.trim() || thinking} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-[#7cd36b] disabled:opacity-40" aria-label="Send">
                <Send size={16} />
              </button>
            </div>
          </form>
        </section>

        {/* context */}
        <aside className="space-y-3 xl:order-3">
          <Panel
            title={
              <>
                My Farm <span className="text-[13px] font-normal text-white/70">(Remembered by EVO)</span>
              </>
            }
            icon={<MapPin size={19} />}
            action={
              <Link to="/farm" className="flex items-center gap-1 text-[13px] text-white/90 hover:text-white">
                View All <ArrowRight size={15} />
              </Link>
            }
          >
            {fields.length === 0 && <p className="text-[13px] text-white/75">No fields yet. <Link to="/farm" className="font-semibold text-[#7cd36b] underline">Add your fields</Link> so EVO can give advice for each one.</p>}
            <div className="grid grid-cols-3 gap-2">
              {fields.slice(0, 3).map((f, i) => (
                <Link key={f.id} to={`/farm?field=${f.id}`} className={clsx('flex items-center gap-2 rounded-xl border p-1.5', i === 0 ? 'border-[#3fd66b] bg-[#3fd66b]/10' : 'border-white/15 bg-white/5 hover:border-white/30')}>
                  <CropThumb crop={f.crop} className="h-[53px] w-[45px] shrink-0 rounded-lg text-[20px]" />
                  <span className="min-w-0 text-[12px] leading-tight">
                    <span className="block font-semibold text-white">Field {f.code.slice(1)}</span>
                    <span className="block truncate text-white/85">{CROPS[f.crop].name.split(' ')[0]}</span>
                    <span className="block whitespace-nowrap text-white/60">{f.area} ac</span>
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel title="Crop Health Overview" icon={<Activity size={19} />} action={<span className="text-[12px] text-white/70">Last scan: {scans[0] ? formatWhen(scans[0].createdAt) : '—'}</span>}>
            <div className="flex items-center gap-6">
              <div className="relative grid h-[101px] w-[101px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#3fd66b ${(healthPct ?? 0) * 3.6}deg, rgba(255,255,255,.12) 0)` }}>
                <div className="grid h-[81px] w-[81px] place-items-center rounded-full bg-[#06231a] text-center">
                  <span className="text-[20px] font-bold leading-none text-white">
                    {healthPct == null ? '—' : `${healthPct}%`}<span className="block text-[12px] font-normal text-white/70">{healthPct == null ? 'Not scanned' : 'Healthy'}</span>
                  </span>
                </div>
              </div>
              <ul className="flex-1 space-y-2.5 text-[13.5px]">
                <Legend dot="bg-[#3fd66b]" label="Healthy" value={`${healthy} field${healthy === 1 ? '' : 's'}`} />
                <Legend dot="bg-[#f5c83b]" label="At Risk" value={`${atRisk} field${atRisk === 1 ? '' : 's'}`} />
                <Legend dot="bg-[#ef4444]" label="Infected" value={`${infected} field${infected === 1 ? '' : 's'}`} />
              </ul>
            </div>
          </Panel>

          <Panel title={<>Weather <span className="text-[13px] font-normal text-white/70">(Your Location)</span></>} icon={<CloudSun size={19} />} action={<span className="text-[13px] text-white/90">{weather?.location ?? ''}</span>}>
            {!weather ? (
              <p className="text-[13px] text-white/75">Getting the forecast for your area…</p>
            ) : (
            <div className="flex items-center gap-4">
              <img src={IMG.weather} alt="" className="h-12 w-16 object-contain" />
              <div>
                <p className="text-[26.5px] font-bold leading-none text-white">{weather.tempC}°C</p>
                <p className="text-[12px] text-white/80">{weather.condition}</p>
              </div>
              <dl className="ml-auto space-y-1 border-l border-white/15 pl-4 text-[12.5px]">
                <Wx icon={<Droplets size={14} />} k="Rain (tomorrow)" v={`${weather.daily[1]?.rain ?? 0}%`} />
                <Wx icon={<Droplets size={14} />} k="Humidity" v={`${weather.humidity}%`} />
                <Wx icon={<Wind size={14} />} k="Wind" v={`${weather.windKmh} km/h`} />
              </dl>
            </div>
            )}
          </Panel>

          <Panel title="Suggested Actions for You" icon={<ListChecks size={19} />}>
            <div className="space-y-2">
              {topAlert && <Suggest amber icon={<Bug size={19} />} title={`${topAlert.title} – ${cropName(topAlert.crop)}`} sub={topAlert.message.split(' — ')[0]} onClick={() => send(`What should I do about ${topAlert.title.toLowerCase()} on my ${cropName(topAlert.crop).toLowerCase()}?`)} />}
              <Suggest icon={<CalendarDays size={19} />} title="Next Task" sub={nextTask ? `${nextTask.title}` : 'No upcoming tasks'} onClick={() => send('What tasks do I have today?')} />
              {worstField ? (
                <Suggest icon={<BarChart3 size={19} />} title={`Review ${worstField.code} (${cropName(worstField.crop)})`} sub={`Health ${worstField.health}% from the last scan.`} onClick={() => send('How are my fields doing?')} />
              ) : (
                <Suggest icon={<BarChart3 size={19} />} title="Scan your crops" sub="Scan a leaf so EVO can track each field's health." onClick={() => send('How do I take a good photo of a leaf for scanning?')} />
              )}
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function Control({ label, onClick, disabled, children, red }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; red?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="flex flex-col items-center gap-2 text-[13px] text-white/90 disabled:opacity-50">
      <span className={clsx('grid h-[45px] w-[45px] place-items-center rounded-full border', red ? 'border-red-300/60 bg-[#e53935] text-white shadow-[0_0_16px_rgba(229,57,53,.6)]' : 'border-white/30 bg-white/5 hover:bg-white/10')}>{children}</span>
      {label}
    </button>
  );
}

function Panel({ title, icon, action, children }: { title: React.ReactNode; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-holo-400/25 bg-[#062a1d]/70 p-4 backdrop-blur">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-[16px] font-semibold text-white">
          <span className="shrink-0 text-[#7cd36b]">{icon}</span>
          <span className="truncate">{title}</span>
        </h2>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

function Legend({ dot, label, value }: { dot: string; label: string; value: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={clsx('h-3 w-3 rounded-full', dot)} />
      <span className="flex-1 text-white/90">{label}</span>
      <span className="text-white">{value}</span>
    </li>
  );
}

function Wx({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sky-300">{icon}</span>
      <dt className="w-[89px] text-white/85">{k}</dt>
      <dd className="font-semibold text-white">{v}</dd>
    </div>
  );
}

function Suggest({ icon, title, sub, onClick, amber }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; amber?: boolean }) {
  return (
    <button onClick={onClick} className={clsx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left', amber ? 'border-[#d6b13a] bg-[#5a4a10]/60' : 'border-white/15 bg-white/5 hover:bg-white/10')}>
      <span className={amber ? 'text-[#f5c83b]' : 'text-white/90'}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-white">{title}</span>
        <span className="block truncate text-[12px] text-white/75">{sub}</span>
      </span>
      <ChevronRight size={15} className="shrink-0 text-white/70" />
    </button>
  );
}
