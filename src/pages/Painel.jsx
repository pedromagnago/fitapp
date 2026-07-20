import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase.js'

// ============ DADOS DE TREINO ============
// rest = descanso (s). cadence = [excêntrica, pausa, concêntrica] em s.
const WORKOUTS = {
  upper: {
    label: "Upper", accent: "#6ee7b7",
    exercises: [
      { name: "Supino reto (barra/halter)",      scheme: "4×5-8",   rest: 150, cadence: [3,0,1] },
      { name: "Remada curvada",                  scheme: "4×6-8",   rest: 150, cadence: [2,1,1] },
      { name: "Desenvolvimento militar",          scheme: "3×6-10",  rest: 120, cadence: [2,0,1] },
      { name: "Puxada alta",                     scheme: "3×8-12",  rest: 90,  cadence: [2,1,1] },
      { name: "Rosca direta",                    scheme: "3×8-12",  rest: 75,  cadence: [2,0,1] },
      { name: "Tríceps testa/corda",             scheme: "3×10-15", rest: 60,  cadence: [2,0,1] },
    ],
  },
  lower: {
    label: "Lower", accent: "#fbbf24",
    exercises: [
      { name: "Agachamento livre",               scheme: "4×5-8",   rest: 180, cadence: [3,0,1] },
      { name: "Terra romeno (RDL)",              scheme: "3×6-10",  rest: 150, cadence: [3,0,1] },
      { name: "Leg press",                       scheme: "3×10-12", rest: 120, cadence: [2,0,1] },
      { name: "Cadeira flexora",                 scheme: "3×10-15", rest: 75,  cadence: [2,1,1] },
      { name: "Panturrilha em pé",               scheme: "4×12-15", rest: 60,  cadence: [2,1,1] },
      { name: "Abdômen",                         scheme: "3 séries", rest: 45, cadence: [2,0,1] },
    ],
  },
  push: {
    label: "Push", accent: "#f87171",
    exercises: [
      { name: "Supino inclinado halter",         scheme: "4×8-12",  rest: 120, cadence: [3,0,1] },
      { name: "Desenvolvimento halter sentado",  scheme: "3×10-12", rest: 105, cadence: [2,0,1] },
      { name: "Crucifixo (cabo/pec deck)",       scheme: "3×12-15", rest: 75,  cadence: [2,1,1] },
      { name: "Elevação lateral",                scheme: "4×12-20", rest: 60,  cadence: [2,0,1] },
      { name: "Tríceps pulley",                  scheme: "3×10-15", rest: 60,  cadence: [2,0,1] },
      { name: "Tríceps francês",                 scheme: "2×12-15", rest: 60,  cadence: [2,0,1] },
    ],
  },
  pull: {
    label: "Pull", accent: "#60a5fa",
    exercises: [
      { name: "Barra fixa/puxada",               scheme: "4×8-12",  rest: 120, cadence: [2,1,1] },
      { name: "Remada cavalinho/máquina",        scheme: "3×10-12", rest: 105, cadence: [2,1,1] },
      { name: "Remada baixa (cabo)",             scheme: "3×10-12", rest: 90,  cadence: [2,1,1] },
      { name: "Crucifixo invertido",             scheme: "3×15-20", rest: 60,  cadence: [2,1,1] },
      { name: "Rosca scott",                     scheme: "3×10-15", rest: 60,  cadence: [2,0,1] },
      { name: "Rosca martelo",                   scheme: "3×12-15", rest: 60,  cadence: [2,0,1] },
    ],
  },
  legs: {
    label: "Legs", accent: "#c084fc",
    exercises: [
      { name: "Agachamento/hack",                scheme: "4×8-12",  rest: 150, cadence: [3,0,1] },
      { name: "RDL/stiff",                       scheme: "3×10-12", rest: 120, cadence: [3,0,1] },
      { name: "Cadeira extensora",               scheme: "3×12-15", rest: 75,  cadence: [2,1,1] },
      { name: "Mesa flexora",                    scheme: "3×12-15", rest: 75,  cadence: [2,1,1] },
      { name: "Panturrilha sentado",             scheme: "4×15-20", rest: 60,  cadence: [2,1,1] },
      { name: "Abdômen",                         scheme: "3 séries", rest: 45, cadence: [2,0,1] },
    ],
  },
}

// ============ CARDÁPIO DE REFERÊNCIA ============
// Valores escalonados dinamicamente pelo componente Diet conforme as metas do perfil
const MEAL_PLAN_BASE = [
  {
    id: "cafe", title: "Café da manhã", kcalBase: 450, proteinBase: 45,
    ingredients: ["4 ovos + 2 claras", "1 fatia de pão integral", "Café/chá sem açúcar"],
    steps: "Bata os ovos e claras com uma pitada de sal. Frigideira antiaderente, fogo médio, mexendo até firmar. Torre o pão. ~6 min.",
    subs: [
      { name: "Iogurte proteico", detail: "200g iogurte grego + 1 scoop whey + 1 fruta. Misture. Zero preparo." },
      { name: "Tapioca proteica", detail: "2 col. goma de tapioca + 4 ovos mexidos de recheio. ~5 min." },
    ],
  },
  {
    id: "almoco", title: "Almoço / pós-treino", kcalBase: 600, proteinBase: 60,
    ingredients: ["200g frango grelhado", "150g arroz ou batata-doce", "Salada à vontade", "1 fio de azeite"],
    steps: "Tempere o frango com sal, alho e limão. Grelhe ~5 min cada lado até dourar. Sirva com o carbo pronto e salada. ~12 min.",
    subs: [
      { name: "Patinho", detail: "200g patinho moído refogado com cebola. Mesmo aporte." },
      { name: "Tilápia", detail: "200g tilápia ao forno 200°C, 15 min, com limão." },
      { name: "Modo rápido", detail: "Pote de proteína + pote de carbo → micro-ondas 3 min." },
    ],
  },
  {
    id: "lanche", title: "Lanche da tarde", kcalBase: 400, proteinBase: 45,
    ingredients: ["1 scoop whey", "1 banana", "200ml leite ou água", "1 col. pasta de amendoim"],
    steps: "Bata tudo com gelo. Sem liquidificador: amasse a banana, misture o whey no leite com a pasta. ~3 min.",
    subs: [
      { name: "Sólido", detail: "150g iogurte grego + 30g castanhas + 1 fruta." },
      { name: "Salgado", detail: "1 lata de atum + 2 ovos cozidos + 3 torradas." },
    ],
  },
  {
    id: "jantar", title: "Jantar", kcalBase: 550, proteinBase: 50,
    ingredients: ["200g proteína magra", "Legumes à vontade", "60g arroz ou batata (porção pequena)"],
    steps: "Refogue legumes no azeite com alho, 5-6 min. Aqueça/grelhe a proteína. ~12 min.",
    subs: [
      { name: "Omelete reforçada", detail: "5 ovos + queijo + legumes. Pra dia sem proteína pronta." },
      { name: "Wrap proteico", detail: "1 wrap + 150g frango desfiado + folhas. Portátil." },
    ],
  },
]

const todayKey  = () => new Date().toISOString().slice(0, 10)
const fmtDay    = (k) => new Date(k + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const ytSearch  = (n) => `https://www.youtube.com/results?search_query=${encodeURIComponent(n + ' execução correta musculação')}`
const mmss      = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const objLabels = { lose: 'Emagrecimento', gain: 'Hipertrofia', recomp: 'Recomposição', maintain: 'Manutenção' }

// ============================================================
export default function Painel({ session, profile, onLogout }) {
  const [tab, setTab]           = useState('home')
  const [ready, setReady]       = useState(false)
  const [weights, setWeights]   = useState([])        // [{ id, date, kg }]
  const [workoutLogs, setWorkoutLogs] = useState({})  // { date: { id?, type, sets } }
  const [meals, setMeals]       = useState({})        // { date: [{ id, name, protein, kcal }] }

  const userId       = session.user.id
  const GOAL_PROTEIN = profile?.protein_g    || 200
  const GOAL_KCAL    = profile?.target_kcal  || 2000

  const headerSub = profile?.objective
    ? profile.objective === 'maintain'
      ? `${objLabels[profile.objective]} · ${profile.weight_kg}kg`
      : `${objLabels[profile.objective] || profile.objective} · ${profile.weight_kg} → ${profile.target_kg}kg`
    : ''

  // Escala o cardápio de referência de acordo com as metas reais do usuário
  const proteinScale = GOAL_PROTEIN / 200
  const kcalScale    = GOAL_KCAL / 2000
  const MEAL_PLAN = MEAL_PLAN_BASE.map(m => ({
    ...m,
    protein: Math.round(m.proteinBase * proteinScale),
    kcal:    Math.round(m.kcalBase    * kcalScale),
  }))

  // Carrega todos os dados do Supabase na montagem
  useEffect(() => {
    Promise.all([
      supabase.from('weights').select('*').eq('user_id', userId).order('date', { ascending: true }),
      supabase.from('workout_logs').select('*').eq('user_id', userId),
      supabase.from('meals').select('*').eq('user_id', userId),
    ]).then(([weightsRes, logsRes, mealsRes]) => {
      if (weightsRes.data) {
        setWeights(weightsRes.data.map(r => ({ id: r.id, date: r.date, kg: Number(r.kg) })))
      }
      if (logsRes.data) {
        const logs = {}
        logsRes.data.forEach(r => { logs[r.date] = { id: r.id, type: r.type, sets: r.sets || {} } })
        setWorkoutLogs(logs)
      }
      if (mealsRes.data) {
        const m = {}
        mealsRes.data.forEach(r => {
          if (!m[r.date]) m[r.date] = []
          m[r.date].push({ id: r.id, name: r.name, protein: Number(r.protein_g), kcal: Number(r.kcal) })
        })
        setMeals(m)
      }
      setReady(true)
    })
  }, [userId])

  const C = { bg: "#0a0b0d", panel: "#131519", panel2: "#1a1d23", line: "#262a31", text: "#e8eaed", dim: "#8b9099", accent: "#6ee7b7" }
  const font    = `'Inter', -apple-system, system-ui, sans-serif`
  const display = `'Space Grotesk', 'Inter', sans-serif`

  if (!ready) {
    return (
      <div style={{ background: C.bg, color: C.dim, minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font }}>
        Carregando…
      </div>
    )
  }

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: '100dvh', fontFamily: font, paddingBottom: 90 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        input { font-family: inherit; }
        ::placeholder { color: #565b63; }
        .fade { animation: fade .35s ease; }
        @keyframes fade { from { opacity:0; transform: translateY(6px);} to {opacity:1; transform:none;} }
      `}</style>

      <div style={{ padding: "22px 18px 8px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: 2, color: C.dim, textTransform: "uppercase", fontWeight: 600 }}>{headerSub}</div>
          <div style={{ fontFamily: display, fontSize: 26, fontWeight: 700, marginTop: 2 }}>
            {tab === 'home' && 'Hoje'}{tab === 'train' && 'Treino'}{tab === 'diet' && 'Dieta'}
          </div>
        </div>
        <button onClick={onLogout} style={{ background: 'none', border: `1px solid ${C.line}`, color: C.dim, borderRadius: 9, padding: '8px 12px', fontSize: 12, cursor: 'pointer', marginTop: 4 }}>
          Sair
        </button>
      </div>

      <div style={{ padding: "0 14px" }}>
        {tab === 'home'  && <Home  {...{ C, display, weights, setWeights, workoutLogs, meals, userId, GOAL_PROTEIN, GOAL_KCAL }} />}
        {tab === 'train' && <Train {...{ C, display, workoutLogs, setWorkoutLogs, userId }} />}
        {tab === 'diet'  && <Diet  {...{ C, display, meals, setMeals, userId, GOAL_PROTEIN, GOAL_KCAL, MEAL_PLAN, session }} />}
      </div>

      {/* Navbar fixa */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(10,11,13,.92)", backdropFilter: "blur(12px)", borderTop: `1px solid ${C.line}`, display: "flex", padding: "8px 12px 18px", gap: 6 }}>
        {[{ id: 'home', label: 'Hoje', icon: '◎' }, { id: 'train', label: 'Treino', icon: '▤' }, { id: 'diet', label: 'Dieta', icon: '◍' }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, background: tab === t.id ? C.panel2 : 'transparent', border: 'none', color: tab === t.id ? C.accent : C.dim, padding: '10px 0', borderRadius: 12, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, transition: 'all .2s' }}>
            <span style={{ fontSize: 18 }}>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// ABA HOJE
// ============================================================
function Home({ C, display, weights, setWeights, workoutLogs, meals, userId, GOAL_PROTEIN, GOAL_KCAL }) {
  const [input, setInput] = useState('')
  const sorted   = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  const last     = sorted[sorted.length - 1]
  const last7    = sorted.slice(-7)
  const avg7     = last7.length ? last7.reduce((s, w) => s + w.kg, 0) / last7.length : null
  const prev7    = sorted.slice(-14, -7)
  const avgPrev  = prev7.length ? prev7.reduce((s, w) => s + w.kg, 0) / prev7.length : null
  const trend    = avg7 != null && avgPrev != null ? avg7 - avgPrev : null
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - 6)
  const trainCount = Object.keys(workoutLogs).filter(d => new Date(d + 'T12:00:00') >= weekStart).length
  const todayMeals = meals[todayKey()] || []
  const pSum = todayMeals.reduce((s, m) => s + (+m.protein || 0), 0)
  const kSum = todayMeals.reduce((s, m) => s + (+m.kcal    || 0), 0)
  const trainGoal = 5

  const addWeight = async () => {
    const kg = parseFloat(input.replace(',', '.'))
    if (!kg || kg < 40 || kg > 250) return
    const today    = todayKey()
    const existing = weights.find(w => w.date === today)
    if (existing) {
      await supabase.from('weights').update({ kg }).eq('id', existing.id)
      setWeights(prev => prev.map(w => w.date === today ? { ...w, kg } : w))
    } else {
      const { data } = await supabase.from('weights').insert({ user_id: userId, date: today, kg }).select().single()
      if (data) setWeights(prev => [...prev, { id: data.id, date: today, kg }])
    }
    setInput('')
  }

  return (
    <div className="fade">
      <Card C={C}>
        <Row>
          <div>
            <Label C={C}>Peso atual</Label>
            <div style={{ fontFamily: display, fontSize: 34, fontWeight: 700 }}>
              {last ? last.kg.toFixed(1) : '—'} <span style={{ fontSize: 16, color: C.dim }}>kg</span>
            </div>
            {last && <div style={{ fontSize: 11, color: C.dim }}>registrado {fmtDay(last.date)}</div>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <Label C={C}>Média 7d</Label>
            <div style={{ fontFamily: display, fontSize: 26, fontWeight: 600, color: C.accent }}>{avg7 != null ? avg7.toFixed(1) : '—'}</div>
            {trend != null && (
              <div style={{ fontSize: 12, color: trend < 0 ? C.accent : '#f87171' }}>
                {trend < 0 ? '▼' : '▲'} {Math.abs(trend).toFixed(2)} kg/sem
              </div>
            )}
          </div>
        </Row>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addWeight()}
            placeholder="Peso de hoje (kg)"
            inputMode="decimal"
            style={inputStyle(C)}
          />
          <button onClick={addWeight} style={btnStyle(C)}>Registrar</button>
        </div>
      </Card>

      {sorted.length > 1 && <Spark C={C} display={display} data={sorted.slice(-21)} />}

      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <MiniCard C={C} label="Treinos / sem" value={`${trainCount}`} sub={`meta ${trainGoal}`} accent={trainCount >= trainGoal ? C.accent : C.text} />
        <MiniCard C={C} label="Proteína hoje" value={`${pSum}g`}      sub={`meta ${GOAL_PROTEIN}`} accent={pSum >= GOAL_PROTEIN ? C.accent : C.text} />
        <MiniCard C={C} label="Kcal hoje"     value={`${kSum}`}       sub={`meta ${GOAL_KCAL}`}    accent={kSum > GOAL_KCAL + 150 ? '#f87171' : C.text} />
      </div>

      <Card C={C} style={{ marginTop: 12 }}>
        <Label C={C}>Lembretes do protocolo</Label>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: C.dim, fontSize: 13, lineHeight: 1.7 }}>
          <li>Proteína primeiro, sempre — mesmo sem fome.</li>
          <li>3+ litros de água/dia.</li>
          <li>Pesar de manhã, jejum. O que importa é a média.</li>
        </ul>
      </Card>
    </div>
  )
}

// ============================================================
// ABA TREINO
// ============================================================
function Train({ C, display, workoutLogs, setWorkoutLogs, userId }) {
  const [type, setType]         = useState('upper')
  const w  = WORKOUTS[type]
  const tk = todayKey()
  const todayLog   = workoutLogs[tk]
  const activeToday = todayLog && todayLog.type === type

  const lastSame = Object.entries(workoutLogs)
    .filter(([d, l]) => l.type === type && d !== tk)
    .sort((a, b) => b[0].localeCompare(a[0]))[0]

  const [sessionStart, setSessionStart] = useState(null)
  const [elapsed, setElapsed]           = useState(0)
  useEffect(() => {
    if (!sessionStart) return
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - sessionStart) / 1000)), 1000)
    return () => clearInterval(id)
  }, [sessionStart])

  const [rest, setRest]       = useState(null)
  const restRef               = useRef(null)
  const [metroFor, setMetroFor] = useState(null)
  const saveTimer             = useRef(null)

  const startRest = (sec) => {
    clearInterval(restRef.current); setRest(sec)
    restRef.current = setInterval(() => setRest(r => {
      if (r <= 1) { clearInterval(restRef.current); beep(); return null }
      return r - 1
    }), 1000)
  }
  useEffect(() => () => clearInterval(restRef.current), [])

  const startToday = async () => {
    const { data } = await supabase.from('workout_logs').insert({
      user_id: userId, date: tk, type, sets: {},
    }).select().single()
    if (data) {
      setWorkoutLogs(prev => ({ ...prev, [tk]: { id: data.id, type, sets: {} } }))
      setSessionStart(Date.now())
      setElapsed(0)
    }
  }

  const updateSet = (ei, si, f, v) => {
    setWorkoutLogs(prev => {
      const log  = prev[tk] || { type, sets: {} }
      const sets = { ...log.sets }
      const ex   = [...(sets[ei] || [])]
      ex[si]     = { ...(ex[si] || {}), [f]: v }
      sets[ei]   = ex
      const updated = { ...prev, [tk]: { ...log, sets } }
      // Debounce: salva no Supabase 600ms após a última tecla
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        const rowId = updated[tk]?.id
        if (rowId) supabase.from('workout_logs').update({ sets: updated[tk].sets }).eq('id', rowId)
      }, 600)
      return updated
    })
  }

  const addSet = (ei) => {
    setWorkoutLogs(prev => {
      const log  = prev[tk] || { type, sets: {} }
      const sets = { ...log.sets }
      sets[ei]   = [...(sets[ei] || []), { w: '', r: '', rir: '' }]
      const updated = { ...prev, [tk]: { ...log, sets } }
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        const rowId = updated[tk]?.id
        if (rowId) supabase.from('workout_logs').update({ sets: updated[tk].sets }).eq('id', rowId)
      }, 600)
      return updated
    })
  }

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  return (
    <div className="fade">
      {/* Seletor de tipo */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
        {Object.entries(WORKOUTS).map(([k, v]) => (
          <button key={k} onClick={() => setType(k)} style={{ flex: '0 0 auto', padding: '9px 16px', borderRadius: 11, cursor: 'pointer', border: `1px solid ${type === k ? v.accent : C.line}`, background: type === k ? v.accent + '1a' : C.panel, color: type === k ? v.accent : C.dim, fontWeight: 600, fontSize: 14 }}>
            {v.label}
          </button>
        ))}
      </div>

      {/* Timer de sessão */}
      {activeToday && (
        <Card C={C} style={{ marginTop: 12 }}>
          <Row>
            <div><Label C={C}>Duração da sessão</Label>
              <div style={{ fontFamily: display, fontSize: 28, fontWeight: 700 }}>{mmss(elapsed)}</div></div>
            <div style={{ textAlign: 'right' }}><Label C={C}>Treino</Label>
              <div style={{ fontSize: 18, fontWeight: 700, color: w.accent }}>{w.label}</div></div>
          </Row>
        </Card>
      )}

      {/* Iniciar treino */}
      {!activeToday && (
        <Card C={C} style={{ marginTop: 12, textAlign: 'center' }}>
          <div style={{ color: C.dim, fontSize: 14, marginBottom: 10 }}>Treino de {w.label} ainda não iniciado hoje.</div>
          <button onClick={startToday} style={{ ...btnStyle(C), width: '100%', background: w.accent }}>Iniciar treino de {w.label}</button>
        </Card>
      )}

      {/* Exercícios */}
      {activeToday && w.exercises.map((ex, i) => {
        const sets     = todayLog.sets[i] || []
        const prevSets = lastSame ? (lastSame[1].sets[i] || []) : []
        return (
          <Card C={C} key={i} style={{ marginTop: 12 }}>
            <Row>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{ex.name}</div>
                <div style={{ fontSize: 12, color: C.dim }}>{ex.scheme} · descanso {ex.rest}s · cadência {ex.cadence[0]}-{ex.cadence[1]}-{ex.cadence[2]}</div>
              </div>
              {prevSets.length > 0 && (
                <div style={{ textAlign: 'right', fontSize: 11, color: C.dim }}>
                  <div style={{ color: w.accent, fontWeight: 600 }}>Última vez</div>
                  {prevSets.map((s, j) => <div key={j}>{s.w || '?'}kg×{s.r || '?'}</div>)}
                </div>
              )}
            </Row>
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <a href={ytSearch(ex.name)} target="_blank" rel="noreferrer" style={chip(C)}>▶ vídeo</a>
              <button onClick={() => startRest(ex.rest)} style={chip(C)}>⏱ descanso</button>
              <button onClick={() => setMetroFor(metroFor === i ? null : i)} style={{ ...chip(C), color: metroFor === i ? w.accent : C.dim, borderColor: metroFor === i ? w.accent : C.line }}>♪ cadência</button>
            </div>
            {metroFor === i && <Metronome C={C} cadence={ex.cadence} accent={w.accent} />}
            {sets.map((s, j) => (
              <div key={j} style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center' }}>
                <span style={{ color: C.dim, fontSize: 12, width: 20 }}>{j + 1}</span>
                <MiniInput C={C} val={s.w}   ph="kg"   onChange={v => updateSet(i, j, 'w',   v)} />
                <MiniInput C={C} val={s.r}   ph="reps" onChange={v => updateSet(i, j, 'r',   v)} />
                <MiniInput C={C} val={s.rir} ph="RIR"  onChange={v => updateSet(i, j, 'rir', v)} />
              </div>
            ))}
            <button onClick={() => addSet(i)} style={{ marginTop: 8, background: 'transparent', border: `1px dashed ${C.line}`, color: C.dim, padding: '7px 0', width: '100%', borderRadius: 9, cursor: 'pointer', fontSize: 13 }}>
              + série
            </button>
          </Card>
        )
      })}

      {/* Timer de descanso */}
      {rest != null && (
        <div style={{ position: 'fixed', bottom: 80, left: 14, right: 14, background: w.accent, color: '#06251a', borderRadius: 14, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, boxShadow: '0 8px 30px rgba(0,0,0,.5)', zIndex: 50 }}>
          <span>Descanso</span>
          <span style={{ fontFamily: display, fontSize: 24 }}>{mmss(rest)}</span>
          <button onClick={() => { clearInterval(restRef.current); setRest(null) }} style={{ background: '#06251a', color: w.accent, border: 'none', borderRadius: 8, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}>parar</button>
        </div>
      )}
    </div>
  )
}

// ============================================================
// METRÔNOMO
// ============================================================
function Metronome({ C, cadence, accent }) {
  const [on, setOn]     = useState(false)
  const [phase, setPhase] = useState('')
  const tRef            = useRef(null)
  const total           = cadence[0] + cadence[1] + cadence[2]
  useEffect(() => {
    if (!on) { clearInterval(tRef.current); setPhase(''); return }
    let t = 0
    const tick = () => {
      const mod = t % total
      if (mod < cadence[0])                    setPhase('desça')
      else if (mod < cadence[0] + cadence[1])  setPhase('segure')
      else                                     setPhase('suba')
      click(); t++
    }
    tick(); tRef.current = setInterval(tick, 1000)
    return () => clearInterval(tRef.current)
  }, [on])
  return (
    <div style={{ marginTop: 8, background: '#0f1115', borderRadius: 10, padding: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <div style={{ fontSize: 11, color: C.dim }}>Cadência {cadence[0]}-{cadence[1]}-{cadence[2]} (desce-segura-sobe)</div>
        {on && <div style={{ fontSize: 18, fontWeight: 700, color: accent, textTransform: 'capitalize' }}>{phase}</div>}
      </div>
      <button onClick={() => setOn(!on)} style={{ background: on ? '#f87171' : accent, color: '#06251a', border: 'none', borderRadius: 9, padding: '9px 16px', fontWeight: 700, cursor: 'pointer' }}>
        {on ? 'parar' : 'iniciar'}
      </button>
    </div>
  )
}

// ============================================================
// ABA DIETA
// ============================================================
function Diet({ C, display, meals, setMeals, userId, GOAL_PROTEIN, GOAL_KCAL, MEAL_PLAN, session }) {
  const tk           = todayKey()
  const todayMeals   = meals[tk] || []
  const pSum         = todayMeals.reduce((s, m) => s + (+m.protein || 0), 0)
  const kSum         = todayMeals.reduce((s, m) => s + (+m.kcal    || 0), 0)
  const [view, setView] = useState('plano')
  const [open, setOpen] = useState(null)
  const [name, setName] = useState('')
  const [protein, setProtein] = useState('')
  const [kcal, setKcal]       = useState('')
  const fileRef               = useRef()
  const [analyzing, setAnalyzing] = useState(false)
  const [aiResult, setAiResult]   = useState(null)
  const [aiError, setAiError]     = useState('')

  // Registra uma refeição do cardápio de referência
  const logPlanned = async (m) => {
    const { data } = await supabase.from('meals').insert({
      user_id: userId, date: tk, name: m.title,
      protein_g: m.protein, kcal: m.kcal, source: 'plan',
    }).select().single()
    if (data) setMeals(prev => ({
      ...prev, [tk]: [...(prev[tk] || []), { id: data.id, name: m.title, protein: m.protein, kcal: m.kcal }],
    }))
  }

  // Registra uma refeição manual
  const addMeal = async () => {
    if (!name.trim()) return
    const pVal = +protein || 0; const kVal = +kcal || 0
    const { data } = await supabase.from('meals').insert({
      user_id: userId, date: tk, name: name.trim(),
      protein_g: pVal, kcal: kVal, source: 'manual',
    }).select().single()
    if (data) setMeals(prev => ({
      ...prev, [tk]: [...(prev[tk] || []), { id: data.id, name: name.trim(), protein: pVal, kcal: kVal }],
    }))
    setName(''); setProtein(''); setKcal('')
  }

  // Remove refeição pelo id
  const removeMeal = async (mealId) => {
    await supabase.from('meals').delete().eq('id', mealId)
    setMeals(prev => ({ ...prev, [tk]: (prev[tk] || []).filter(m => m.id !== mealId) }))
  }

  // Análise de foto via Supabase Edge Function
  const onPhoto = async (e) => {
    const file = e.target.files?.[0]; if (!file) return
    setAnalyzing(true); setAiError(''); setAiResult(null)
    try {
      const b64 = await new Promise((res, rej) => {
        const r = new FileReader()
        r.onload  = () => res(r.result.split(',')[1])
        r.onerror = rej
        r.readAsDataURL(file)
      })
      const { data, error } = await supabase.functions.invoke('analyze-food', {
        body: { image: b64, mimeType: file.type || 'image/jpeg' },
      })
      if (error) throw new Error(error.message)
      setAiResult(data)
    } catch (err) {
      console.error(err)
      setAiError('Não consegui analisar. Tente outra foto ou registre manual.')
    } finally {
      setAnalyzing(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const confirmAi = async (items) => {
    const p = items.reduce((s, it) => s + (+it.protein || 0), 0)
    const k = items.reduce((s, it) => s + (+it.kcal    || 0), 0)
    const mealName = items.map(it => it.food).join(', ')
    const { data } = await supabase.from('meals').insert({
      user_id: userId, date: tk, name: mealName,
      protein_g: Math.round(p), kcal: Math.round(k), source: 'ai-photo',
    }).select().single()
    if (data) setMeals(prev => ({
      ...prev, [tk]: [...(prev[tk] || []), { id: data.id, name: mealName, protein: Math.round(p), kcal: Math.round(k) }],
    }))
    setAiResult(null)
  }

  return (
    <div className="fade">
      <Card C={C}>
        <Bar C={C} label="Proteína"  val={pSum} goal={GOAL_PROTEIN} unit="g" color={C.accent} />
        <div style={{ height: 12 }} />
        <Bar C={C} label="Calorias"  val={kSum} goal={GOAL_KCAL}    unit="" color="#fbbf24" />
      </Card>

      <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
        {[['plano','Cardápio do dia'],['registro','Registrar']].map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} style={{ flex: 1, padding: '9px 0', borderRadius: 10, border: `1px solid ${view === k ? C.accent : C.line}`, background: view === k ? C.accent + '1a' : C.panel, color: view === k ? C.accent : C.dim, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{l}</button>
        ))}
      </div>

      {/* Cardápio de referência */}
      {view === 'plano' && MEAL_PLAN.map(m => (
        <Card C={C} key={m.id} style={{ marginTop: 12 }}>
          <Row>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{m.title}</div>
              <div style={{ fontSize: 12, color: C.dim }}>{m.protein}g P · {m.kcal} kcal</div>
            </div>
            <button onClick={() => logPlanned(m)} style={{ ...chip(C), flex: '0 0 auto', color: C.accent, borderColor: C.accent }}>+ registrar</button>
          </Row>
          <button onClick={() => setOpen(open === m.id ? null : m.id)} style={{ marginTop: 10, background: 'transparent', border: 'none', color: C.dim, fontSize: 13, cursor: 'pointer', padding: 0 }}>
            {open === m.id ? '▾ ocultar receita' : '▸ ver receita e substitutos'}
          </button>
          {open === m.id && (
            <div style={{ marginTop: 10 }}>
              <LabelC C={C}>Ingredientes</LabelC>
              <ul style={{ margin: '6px 0 12px', paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                {m.ingredients.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
              <LabelC C={C}>Modo de preparo</LabelC>
              <p style={{ margin: '6px 0 12px', color: C.dim, fontSize: 13, lineHeight: 1.6 }}>{m.steps}</p>
              <LabelC C={C}>Substitutos</LabelC>
              {m.subs.map((s, i) => (
                <div key={i} style={{ background: C.panel2, borderRadius: 9, padding: '8px 10px', marginTop: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.accent }}>{s.name}</div>
                  <div style={{ fontSize: 12, color: C.dim, lineHeight: 1.5 }}>{s.detail}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ))}

      {/* Registro de refeições */}
      {view === 'registro' && (
        <>
          <Card C={C} style={{ marginTop: 12 }}>
            <LabelC C={C}>Analisar por foto</LabelC>
            <div style={{ fontSize: 12, color: C.dim, margin: '4px 0 10px' }}>A IA estima — você confirma os pesos antes de salvar.</div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPhoto} style={{ display: 'none' }} />
            <button onClick={() => fileRef.current?.click()} disabled={analyzing} style={{ ...btnStyle(C), width: '100%', opacity: analyzing ? .6 : 1 }}>
              {analyzing ? 'Analisando…' : '📷 Tirar / enviar foto'}
            </button>
            {aiError && <Note C={C} danger>{aiError}</Note>}
            {aiResult && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: C.accent, fontWeight: 600, marginBottom: 6 }}>Ajuste os pesos:</div>
                <AiEditor C={C} result={aiResult} onConfirm={confirmAi} onCancel={() => setAiResult(null)} />
              </div>
            )}
          </Card>
          <Card C={C} style={{ marginTop: 12 }}>
            <LabelC C={C}>Registrar manual</LabelC>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Refeição" style={{ ...inputStyle(C), marginTop: 8 }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input value={protein} onChange={e => setProtein(e.target.value)} placeholder="Proteína (g)" inputMode="numeric" style={inputStyle(C)} />
              <input value={kcal}    onChange={e => setKcal(e.target.value)}    placeholder="Kcal"         inputMode="numeric" style={inputStyle(C)} />
            </div>
            <button onClick={addMeal} style={{ ...btnStyle(C), width: '100%', marginTop: 8 }}>Adicionar</button>
          </Card>
        </>
      )}

      {/* Lista do dia */}
      {todayMeals.length > 0 && (
        <Card C={C} style={{ marginTop: 12 }}>
          <LabelC C={C}>Refeições de hoje</LabelC>
          {todayMeals.map((m, i) => (
            <div key={m.id || i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: i < todayMeals.length - 1 ? `1px solid ${C.line}` : 'none' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</div>
                <div style={{ fontSize: 12, color: C.dim }}>{m.protein}g P · {m.kcal} kcal</div>
              </div>
              <button onClick={() => removeMeal(m.id)} style={{ background: 'none', border: 'none', color: C.dim, cursor: 'pointer', fontSize: 18, padding: '0 6px' }}>×</button>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}

// ============================================================
// EDITOR DE RESULTADO DE IA
// ============================================================
function AiEditor({ C, result, onConfirm, onCancel }) {
  const [items, setItems] = useState(result.items || [])
  const upd = (i, f, v) => setItems(prev => prev.map((it, j) => j === i ? { ...it, [f]: v } : it))
  const p = items.reduce((s, it) => s + (+it.protein || 0), 0)
  const k = items.reduce((s, it) => s + (+it.kcal    || 0), 0)
  return (
    <div>
      {items.map((it, i) => (
        <div key={i} style={{ background: C.panel2, borderRadius: 10, padding: 10, marginBottom: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{it.food}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <LabeledMini C={C} label="g"    val={it.grams}   onChange={v => upd(i, 'grams',   v)} />
            <LabeledMini C={C} label="P"    val={it.protein} onChange={v => upd(i, 'protein', v)} />
            <LabeledMini C={C} label="kcal" val={it.kcal}    onChange={v => upd(i, 'kcal',    v)} />
          </div>
        </div>
      ))}
      {result.note && <div style={{ fontSize: 11, color: C.dim, marginBottom: 8, fontStyle: 'italic' }}>⚠ {result.note}</div>}
      <div style={{ fontSize: 13, color: C.accent, marginBottom: 8 }}>Total: {Math.round(p)}g P · {Math.round(k)} kcal</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={onCancel}               style={{ ...btnStyle(C), flex: 1, background: C.panel2, color: C.dim }}>Cancelar</button>
        <button onClick={() => onConfirm(items)} style={{ ...btnStyle(C), flex: 2 }}>Confirmar e salvar</button>
      </div>
    </div>
  )
}

// ============================================================
// ÁUDIO (idêntico ao protótipo original)
// ============================================================
let actx
function tone(freq, dur) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator(), g = actx.createGain()
    o.frequency.value = freq; o.connect(g); g.connect(actx.destination)
    g.gain.setValueAtTime(.18, actx.currentTime)
    g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + dur)
    o.start(); o.stop(actx.currentTime + dur)
  } catch {}
}
const beep  = () => { tone(880, .15); setTimeout(() => tone(1175, .25), 160) }
const click = () => tone(660, .05)

// ============================================================
// COMPONENTES DE UI (idênticos ao protótipo)
// ============================================================
const Card      = ({ C, children, style }) => <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16, ...style }}>{children}</div>
const Row       = ({ children }) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>{children}</div>
const Label     = ({ C, children }) => <div style={{ fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: C.dim, fontWeight: 600 }}>{children}</div>
const LabelC    = ({ C, children }) => <div style={{ fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: C.dim, fontWeight: 600 }}>{children}</div>
const Note      = ({ C, children, danger }) => <div style={{ marginTop: 10, fontSize: 12, color: danger ? '#f87171' : C.dim, background: C.panel2, padding: '8px 10px', borderRadius: 8 }}>{children}</div>
const chip      = (C) => ({ flex: 1, textAlign: 'center', textDecoration: 'none', background: C.panel2, border: `1px solid ${C.line}`, color: C.dim, borderRadius: 9, padding: '8px 6px', fontSize: 12, fontWeight: 600, cursor: 'pointer' })
const inputStyle = (C) => ({ flex: 1, background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 10, padding: '11px 12px', fontSize: 14, outline: 'none', minWidth: 0 })
const btnStyle   = (C) => ({ background: C.accent, color: '#06251a', border: 'none', borderRadius: 10, padding: '11px 18px', fontWeight: 700, fontSize: 14, cursor: 'pointer', whiteSpace: 'nowrap' })

function MiniCard({ C, label, value, sub, accent }) {
  return (
    <div style={{ flex: 1, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 12 }}>
      <div style={{ fontSize: 10, color: C.dim, textTransform: 'uppercase', letterSpacing: .5, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: accent || C.text, marginTop: 4 }}>{value}</div>
      <div style={{ fontSize: 11, color: C.dim }}>{sub}</div>
    </div>
  )
}
function Bar({ C, label, val, goal, unit, color }) {
  const pct = Math.min(100, (val / goal) * 100)
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
        <span style={{ color: C.dim }}>{label}</span>
        <span style={{ fontWeight: 600 }}>{val}{unit} <span style={{ color: C.dim }}>/ {goal}{unit}</span></span>
      </div>
      <div style={{ height: 8, background: C.panel2, borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ width: pct + '%', height: '100%', background: color, borderRadius: 6, transition: 'width .4s' }} />
      </div>
    </div>
  )
}
function Spark({ C, display, data }) {
  const kgs = data.map(d => d.kg)
  const min = Math.min(...kgs), max = Math.max(...kgs), range = max - min || 1
  const W = 320, H = 60, pad = 4
  const pts = data.map((d, i) =>
    `${pad + (i / (data.length - 1 || 1)) * (W - pad * 2)},${pad + (1 - (d.kg - min) / range) * (H - pad * 2)}`
  ).join(' ')
  return (
    <Card C={C} style={{ marginTop: 12 }}>
      <Label C={C}>Tendência ({data.length} registros)</Label>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 60, marginTop: 8 }}>
        <polyline points={pts} fill="none" stroke={C.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.dim }}>
        <span>{min.toFixed(1)} kg</span><span>{max.toFixed(1)} kg</span>
      </div>
    </Card>
  )
}
function MiniInput({ C, val, ph, onChange }) {
  return (
    <input value={val || ''} onChange={e => onChange(e.target.value)} placeholder={ph} inputMode="numeric"
      style={{ flex: 1, background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 9, padding: '9px 8px', fontSize: 14, outline: 'none', textAlign: 'center', minWidth: 0 }} />
  )
}
function LabeledMini({ C, label, val, onChange }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 10, color: C.dim, marginBottom: 3 }}>{label}</div>
      <input value={val || ''} onChange={e => onChange(e.target.value)} inputMode="numeric"
        style={{ width: '100%', background: '#0f1115', border: `1px solid ${C.line}`, color: C.text, borderRadius: 8, padding: '8px', fontSize: 14, outline: 'none', textAlign: 'center' }} />
    </div>
  )
}
