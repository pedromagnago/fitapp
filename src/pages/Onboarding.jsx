import React, { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import {
  ACTIVITY, OBJECTIVE_RX, SPLIT_DAYS, FOODS,
  buildPlan, buildMenu, parseRestrictions,
} from '../lib/fitCalc.js'

// ============================================================
// Constantes de estilo — idênticas ao protótipo original
// ============================================================
const C = {
  bg: "#0a0b0d", panel: "#131519", panel2: "#1a1d23", line: "#262a31",
  text: "#e8eaed", dim: "#8b9099", accent: "#6ee7b7", warn: "#fbbf24",
  danger: "#f87171", blue: "#60a5fa",
}
const display = `'Space Grotesk', 'Inter', sans-serif`
const font    = `'Inter', -apple-system, system-ui, sans-serif`
const STEPS   = ["welcome","you","goal","target","training","diet","health","review","plan","menu"]

// Inicializa o estado 'd' a partir de um perfil salvo (se existir)
function initD(p) {
  if (!p) return {
    name: "", sex: "m", age: 30, cm: 175, kg: 80,
    objective: "lose", targetKg: 75, weeks: 12,
    level: "inter", days: 5, place: "gym", activity: "mod",
    eatOut: "some", cook: "self", appetite: "normal",
    restrictions: "", meds: [], injuries: "",
    acceptedTrade: false, acceptedTerms: false,
  }
  return {
    name:         p.name         || "",
    sex:          p.sex          || "m",
    age:          p.age          || 30,
    cm:           p.height_cm    ? Number(p.height_cm)  : 175,
    kg:           p.weight_kg    ? Number(p.weight_kg)  : 80,
    objective:    p.objective    || "lose",
    targetKg:     p.target_kg    ? Number(p.target_kg)  : 75,
    weeks:        p.weeks        || 12,
    level:        p.level        || "inter",
    days:         p.days         || 5,
    place:        p.place        || "gym",
    activity:     p.activity     || "mod",
    eatOut:       p.eat_out      || "some",
    cook:         p.cook         || "self",
    appetite:     p.appetite     || "normal",
    restrictions: p.restrictions || "",
    meds:         p.meds         || [],
    injuries:     p.injuries     || "",
    acceptedTrade: false,
    acceptedTerms: !!p.accepted_terms,
  }
}

// ============================================================
// Componente principal — props adicionadas para integração
// ============================================================
export default function Onboarding({ session, initialProfile, onComplete }) {
  const [step, setStep]         = useState(0)
  const [d, setD]               = useState(() => initD(initialProfile))
  const [override, setOverride] = useState({})
  const [editMacros, setEditMacros] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [saveError, setSaveError] = useState('')

  const cur      = STEPS[step]
  const set      = (patch) => setD((p) => ({ ...p, ...patch }))
  const next     = () => setStep((s) => Math.min(STEPS.length - 1, s + 1))
  const back     = () => setStep((s) => Math.max(0, s - 1))
  const plan     = buildPlan(d)
  const finalPlan = { ...plan, ...override }
  const progress  = (step / (STEPS.length - 1)) * 100

  // Salva perfil no Supabase ao confirmar o plano
  const handleSavePlan = async () => {
    setSaveError('')
    setSaving(true)
    const profileRow = {
      id:           session.user.id,
      name:         d.name,
      sex:          d.sex,
      age:          d.age,
      height_cm:    d.cm,
      weight_kg:    d.kg,
      activity:     d.activity,
      objective:    d.objective,
      target_kg:    d.targetKg,
      weeks:        d.weeks,
      level:        d.level,
      days:         d.days,
      place:        d.place,
      eat_out:      d.eatOut,
      cook:         d.cook,
      appetite:     d.appetite,
      restrictions: d.restrictions,
      meds:         d.meds,
      injuries:     d.injuries,
      target_kcal:  finalPlan.targetKcal,
      protein_g:    finalPlan.protein,
      carb_g:       finalPlan.carb,
      fat_g:        finalPlan.fat,
      accepted_terms: d.acceptedTerms,
      updated_at:   new Date().toISOString(),
    }
    const { data, error } = await supabase
      .from('profiles')
      .upsert(profileRow)
      .select()
      .single()

    if (error) {
      setSaveError('Erro ao salvar. Verifique a conexão e tente novamente.')
      setSaving(false)
      return
    }
    onComplete(data)
    next()
    setSaving(false)
  }

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: '100dvh', fontFamily: font, display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        input, select { font-family: inherit; }
        ::placeholder { color: #565b63; }
        .fade { animation: fade .3s ease; }
        @keyframes fade { from { opacity:0; transform: translateY(8px);} to {opacity:1; transform:none;} }
      `}</style>

      {cur !== "welcome" && cur !== "plan" && cur !== "menu" && (
        <div style={{ height: 3, background: C.panel2 }}>
          <div style={{ width: progress + "%", height: "100%", background: C.accent, transition: "width .3s" }} />
        </div>
      )}

      <div style={{ flex: 1, padding: "24px 20px", maxWidth: 480, margin: "0 auto", width: "100%" }}>
        {cur === "welcome"  && <Welcome onStart={next} />}
        {cur === "you"      && <You {...{ d, set }} />}
        {cur === "goal"     && <Goal {...{ d, set }} />}
        {cur === "target"   && <Target {...{ d, set, plan }} />}
        {cur === "training" && <Training {...{ d, set }} />}
        {cur === "diet"     && <DietRoutine {...{ d, set }} />}
        {cur === "health"   && <Health {...{ d, set }} />}
        {cur === "review"   && (
          <Review
            {...{ d, set, plan: finalPlan, editMacros, setEditMacros, setOverride }}
            saveError={saveError}
          />
        )}
        {cur === "plan"  && <PlanScreen {...{ d, plan: finalPlan, onNext: next }} />}
        {cur === "menu"  && <MenuScreen {...{ d, plan: finalPlan }} />}
      </div>

      {cur !== "welcome" && cur !== "plan" && cur !== "menu" && (
        <div style={{
          position: "sticky", bottom: 0,
          background: "rgba(10,11,13,.94)", backdropFilter: "blur(10px)",
          borderTop: `1px solid ${C.line}`, padding: "14px 20px 20px",
          display: "flex", gap: 10, maxWidth: 480, margin: "0 auto", width: "100%",
        }}>
          <button onClick={back} style={{ ...btn("ghost"), flex: "0 0 auto", padding: "13px 20px" }}>Voltar</button>
          <NextButton
            cur={cur} d={d} plan={finalPlan}
            onNext={next}
            onSavePlan={handleSavePlan}
            saving={saving}
          />
        </div>
      )}
    </div>
  )
}

// ============================================================
// Botão Continuar / Gerar plano
// ============================================================
function NextButton({ cur, d, plan, onNext, onSavePlan, saving }) {
  let disabled = false, label = "Continuar"
  if (cur === "you" && (!d.name.trim() || d.age < 14 || d.cm < 120 || d.kg < 35)) disabled = true
  if (cur === "target" && d.objective !== "maintain" && (!plan.safePace || plan.dangerousLowBmi) && !d.acceptedTrade) {
    disabled = true; label = "Veja o alerta acima"
  }
  if (cur === "review" && !d.acceptedTerms) { disabled = true; label = "Aceite os termos" }
  if (cur === "review") label = saving ? "Salvando…" : "Gerar meu plano"

  const handleClick = cur === "review" ? onSavePlan : onNext
  return (
    <button
      onClick={handleClick}
      disabled={disabled || saving}
      style={{ ...btn("primary"), flex: 1, opacity: (disabled || saving) ? 0.45 : 1 }}
    >
      {label}
    </button>
  )
}

// ============================================================
// Telas do onboarding — lógica idêntica ao protótipo original
// ============================================================
function Welcome({ onStart }) {
  return (
    <div className="fade" style={{ minHeight: "70vh", display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 8 }}>⬡</div>
      <h1 style={{ fontFamily: display, fontSize: 32, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>
        Seu plano de treino e dieta, montado pra você.
      </h1>
      <p style={{ color: C.dim, fontSize: 15, lineHeight: 1.6, marginTop: 14 }}>
        Algumas perguntas rápidas (~2 min) e geramos um plano personalizado com metas, treino e cardápio com porções. Você ajusta tudo depois.
      </p>
      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, marginTop: 20, fontSize: 13, color: C.dim, lineHeight: 1.6 }}>
        ⚠️ Este app é uma ferramenta de organização e educação —{' '}
        <b style={{ color: C.text }}>não substitui aconselhamento médico ou nutricional</b>.
        Valide mudanças importantes com um profissional, especialmente se usa medicamentos.
      </div>
      <button onClick={onStart} style={{ ...btn("primary"), marginTop: 24, padding: "15px" }}>Começar</button>
    </div>
  )
}

function You({ d, set }) {
  return (
    <Screen title="Sobre você" sub="Pra calcular seu gasto calórico.">
      <Field label="Como te chamamos?">
        <Input value={d.name} onChange={(v) => set({ name: v })} placeholder="Seu nome" />
      </Field>
      <Field label="Sexo biológico">
        <Seg options={[["m","Masculino"],["f","Feminino"]]} value={d.sex} onChange={(v) => set({ sex: v })} />
      </Field>
      <div style={{ display: "flex", gap: 10 }}>
        <Field label="Idade" flex><NumInput value={d.age}  onChange={(v) => set({ age: v })}  suffix="anos" /></Field>
        <Field label="Altura" flex><NumInput value={d.cm}  onChange={(v) => set({ cm: v })}   suffix="cm"  /></Field>
      </div>
      <Field label="Peso atual">
        <NumInput value={d.kg} onChange={(v) => set({ kg: v })} suffix="kg" step={0.1} />
      </Field>
      <Field label="Nível de atividade diária (fora o treino)">
        <div style={{ display: "grid", gap: 8 }}>
          {Object.entries(ACTIVITY).map(([k, v]) => (
            <Pick key={k} active={d.activity === k} onClick={() => set({ activity: k })} title={v.label} sub={v.sub} />
          ))}
        </div>
      </Field>
    </Screen>
  )
}

function Goal({ d, set }) {
  const opts = [
    ["lose",     "Perder gordura",  "preservando músculo"],
    ["gain",     "Ganhar massa",    "construir músculo"],
    ["recomp",   "Recomposição",    "perder gordura + ganhar músculo"],
    ["maintain", "Manter",          "estabilizar e ganhar força"],
  ]
  return (
    <Screen title="Seu objetivo" sub="O que você quer agora.">
      <div style={{ display: "grid", gap: 10 }}>
        {opts.map(([k, t, s]) => (
          <Pick key={k} active={d.objective === k} onClick={() => set({ objective: k })} title={t} sub={s} big />
        ))}
      </div>
    </Screen>
  )
}

function Target({ d, set, plan }) {
  if (d.objective === "maintain") {
    return (
      <Screen title="Manutenção" sub="Sem meta de peso — manter e treinar.">
        <Info>Seu gasto estimado é <b>{plan.tdee} kcal/dia</b>. Vamos manter por aí, com foco no treino e na composição corporal.</Info>
      </Screen>
    )
  }
  return (
    <Screen title="Sua meta" sub="Peso-alvo e prazo. Mostramos se é realista.">
      <div style={{ display: "flex", gap: 10 }}>
        <Field label="Peso-alvo" flex><NumInput value={d.targetKg} onChange={(v) => set({ targetKg: v })} suffix="kg" step={0.5} /></Field>
        <Field label="Em quantas semanas" flex><NumInput value={d.weeks} onChange={(v) => set({ weeks: v })} suffix="sem" /></Field>
      </div>
      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, marginTop: 8 }}>
        <Label>Prévia do cálculo</Label>
        <RowKV k="Gasto estimado (TDEE)" v={`${plan.tdee} kcal`} />
        <RowKV k="Calorias-alvo" v={`${plan.targetKcal} kcal`} accent />
        <RowKV k="Ritmo" v={`${Math.abs(plan.perWeek).toFixed(2)} kg/sem (${plan.pctPerWeek.toFixed(1)}%)`} danger={!plan.safePace} />
      </div>
      {(!plan.safePace || plan.dangerousLowBmi || plan.tooLow) && (
        <div style={{ background: "#2a1f14", border: `1px solid ${C.warn}`, borderRadius: 14, padding: 16, marginTop: 12 }}>
          <div style={{ color: C.warn, fontWeight: 700, fontSize: 15, marginBottom: 8 }}>⚠️ Atenção a esse ritmo</div>
          <div style={{ fontSize: 13, color: C.text, lineHeight: 1.6 }}>
            {plan.dangerousLowBmi && <p style={{ margin: "0 0 8px" }}>Seu peso-alvo resulta em IMC <b>{plan.targetBmi.toFixed(1)}</b>, abaixo da faixa saudável (18,5). Reconsidere a meta.</p>}
            {!plan.safePace && <p style={{ margin: "0 0 8px" }}>Esse prazo exige perder <b>{plan.pctPerWeek.toFixed(1)}%/semana</b>. A evidência aponta até ~1%/semana para preservar músculo.</p>}
            {plan.tooLow && <p style={{ margin: "0 0 8px" }}>As calorias necessárias ficaram abaixo do piso seguro — travamos em {plan.targetKcal} kcal.</p>}
            <p style={{ margin: "8px 0 0", color: C.dim }}>Num ritmo seguro, sua meta levaria ~<b style={{ color: C.text }}>{plan.horizonWeeks} semanas</b>. Recomendamos conversar com um profissional.</p>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, cursor: "pointer" }}>
            <input type="checkbox" checked={d.acceptedTrade} onChange={(e) => set({ acceptedTrade: e.target.checked })} style={{ width: 18, height: 18, accentColor: C.warn }} />
            <span style={{ fontSize: 13 }}>Entendi o risco e quero seguir mesmo assim</span>
          </label>
        </div>
      )}
    </Screen>
  )
}

function Training({ d, set }) {
  return (
    <Screen title="Seu treino" sub="Pra montar o split certo.">
      <Field label="Nível">
        <Seg options={[["beg","Iniciante"],["inter","Intermediário"],["adv","Avançado"]]} value={d.level} onChange={(v) => set({ level: v })} />
      </Field>
      <Field label="Dias por semana">
        <div style={{ display: "flex", gap: 8 }}>
          {[3,4,5,6].map((n) => (
            <button key={n} onClick={() => set({ days: n })} style={{
              flex: 1, padding: "14px 0", borderRadius: 11,
              border: `1px solid ${d.days === n ? C.accent : C.line}`,
              background: d.days === n ? C.accent + "1a" : C.panel,
              color: d.days === n ? C.accent : C.text,
              fontWeight: 700, fontSize: 18, cursor: "pointer",
            }}>{n}</button>
          ))}
        </div>
      </Field>
      <Field label="Onde treina">
        <div style={{ display: "grid", gap: 8 }}>
          <Pick active={d.place === "gym"}     onClick={() => set({ place: "gym" })}     title="Academia completa"    sub="máquinas, cabos, pesos" />
          <Pick active={d.place === "limited"} onClick={() => set({ place: "limited" })} title="Equipamento limitado" sub="halteres, barra básica" />
          <Pick active={d.place === "home"}    onClick={() => set({ place: "home" })}    title="Casa / peso do corpo" sub="pouco ou nenhum equipamento" />
        </div>
      </Field>
    </Screen>
  )
}

function DietRoutine({ d, set }) {
  return (
    <Screen title="Sua rotina alimentar" sub="Pra dieta caber no seu dia.">
      <Field label="Come fora com que frequência?">
        <Seg options={[["rare","Raro"],["some","Às vezes"],["often","Muito"]]} value={d.eatOut} onChange={(v) => set({ eatOut: v })} />
      </Field>
      <Field label="Quem prepara as refeições?">
        <Seg options={[["self","Eu mesmo"],["help","Tenho ajuda"],["mix","Misto"]]} value={d.cook} onChange={(v) => set({ cook: v })} />
      </Field>
      <Field label="Como está seu apetite?">
        <Seg options={[["low","Baixo"],["normal","Normal"],["high","Alto"]]} value={d.appetite} onChange={(v) => set({ appetite: v })} />
      </Field>
      <Field label="Restrições / alergias (opcional)">
        <Input value={d.restrictions} onChange={(v) => set({ restrictions: v })} placeholder="ex: sem lactose, vegetariano…" />
      </Field>
    </Screen>
  )
}

function Health({ d, set }) {
  const meds = [
    ["glp1",   "GLP-1 / GIP (tirzepatida, semaglutida)"],
    ["trt",    "Testosterona / TRT"],
    ["thyroid","Medicação de tireoide"],
    ["other",  "Outro relevante"],
  ]
  const toggle = (k) => set({ meds: d.meds.includes(k) ? d.meds.filter((x) => x !== k) : [...d.meds, k] })
  return (
    <Screen title="Saúde (opcional)" sub="Ajuda a ajustar treino e proteína. Pode pular.">
      <Info>Perguntamos só para <b>adaptar o plano</b> (ex: priorizar proteína se você usa GLP-1). Não opinamos sobre seus medicamentos — isso é com seu médico.</Info>
      <Field label="Usa algum destes? (toque os que se aplicam)">
        <div style={{ display: "grid", gap: 8 }}>
          {meds.map(([k, t]) => (
            <Pick key={k} active={d.meds.includes(k)} onClick={() => toggle(k)} title={t} check />
          ))}
        </div>
      </Field>
      {(d.meds.includes("glp1") || d.meds.includes("trt")) && (
        <Info warn>Você marcou um medicamento que afeta apetite e/ou recuperação. O plano vai considerar isso, mas <b>confirme com o médico que te acompanha</b>.</Info>
      )}
      <Field label="Lesões ou limitações (opcional)">
        <Input value={d.injuries} onChange={(v) => set({ injuries: v })} placeholder="ex: ombro direito, joelho…" />
      </Field>
    </Screen>
  )
}

function Review({ d, set, plan, editMacros, setEditMacros, setOverride, saveError }) {
  const o = (k, v) => setOverride((p) => ({ ...p, [k]: v }))
  return (
    <Screen title="Tudo certo?" sub="Confira e ajuste antes de gerar.">
      <SumRow label="Objetivo" value={{ lose: "Perder gordura", gain: "Ganhar massa", recomp: "Recomposição", maintain: "Manter" }[d.objective]} />
      {d.objective !== "maintain" && <SumRow label="Meta" value={`${d.targetKg} kg em ${d.weeks} sem`} />}
      <SumRow label="Treino" value={`${plan.split} · ${d.days}x/sem`} />
      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Label>Metas diárias</Label>
          <button onClick={() => setEditMacros(!editMacros)} style={{ background: "none", border: "none", color: C.accent, fontSize: 12, cursor: "pointer", fontWeight: 600 }}>
            {editMacros ? "ok" : "editar"}
          </button>
        </div>
        {!editMacros ? (
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, textAlign: "center" }}>
            <Macro label="Kcal" value={plan.targetKcal} color={C.text} />
            <Macro label="Proteína" value={plan.protein + "g"} color={C.accent} />
            <Macro label="Carbo" value={plan.carb + "g"} color={C.warn} />
            <Macro label="Gordura" value={plan.fat + "g"} color={C.blue} />
          </div>
        ) : (
          <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
            <EditRow label="Calorias"     value={plan.targetKcal} onChange={(v) => o("targetKcal", v)} />
            <EditRow label="Proteína (g)" value={plan.protein}    onChange={(v) => o("protein", v)} />
            <EditRow label="Carbo (g)"    value={plan.carb}       onChange={(v) => o("carb", v)} />
            <EditRow label="Gordura (g)"  value={plan.fat}        onChange={(v) => o("fat", v)} />
          </div>
        )}
      </div>
      {saveError && (
        <div style={{ background: "#2a1416", border: `1px solid ${C.danger}`, borderRadius: 10, padding: "12px 14px", fontSize: 13, color: C.danger, marginTop: 8 }}>
          {saveError}
        </div>
      )}
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 16, cursor: "pointer" }}>
        <input type="checkbox" checked={d.acceptedTerms} onChange={(e) => set({ acceptedTerms: e.target.checked })} style={{ width: 18, height: 18, accentColor: C.accent, marginTop: 2 }} />
        <span style={{ fontSize: 12, color: C.dim, lineHeight: 1.5 }}>
          Entendo que este app é uma ferramenta de organização e não substitui orientação médica ou nutricional profissional.
        </span>
      </label>
    </Screen>
  )
}

function PlanScreen({ d, plan, onNext }) {
  return (
    <div className="fade" style={{ paddingBottom: 30 }}>
      <div style={{ textAlign: "center", padding: "20px 0" }}>
        <div style={{ fontSize: 36 }}>✓</div>
        <h1 style={{ fontFamily: display, fontSize: 26, fontWeight: 700, margin: "8px 0 4px" }}>
          Plano pronto{d.name ? `, ${d.name}` : ""}!
        </h1>
        <p style={{ color: C.dim, fontSize: 14, margin: 0 }}>Personalizado a partir das suas respostas.</p>
      </div>

      <Card>
        <Label>Metas diárias</Label>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, textAlign: "center" }}>
          <Macro label="Kcal" value={plan.targetKcal} color={C.text} />
          <Macro label="Proteína" value={plan.protein + "g"} color={C.accent} />
          <Macro label="Carbo" value={plan.carb + "g"} color={C.warn} />
          <Macro label="Gordura" value={plan.fat + "g"} color={C.blue} />
        </div>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Label>Seu treino</Label>
        <div style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>{plan.split}</div>
        <div style={{ fontSize: 13, color: C.dim, marginBottom: 10 }}>
          {d.days}x por semana · nível {{ beg: "iniciante", inter: "intermediário", adv: "avançado" }[d.level]}
        </div>
        {(SPLIT_DAYS[d.days] || []).map((dia, i) => (
          <details key={i} style={{ borderTop: `1px solid ${C.line}`, padding: "8px 0" }}>
            <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 600, color: C.accent }}>{dia.day}</summary>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: C.dim, fontSize: 13, lineHeight: 1.7 }}>
              {dia.ex.map((e, j) => <li key={j}>{e}</li>)}
            </ul>
          </details>
        ))}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Label>Como treinar para seu objetivo</Label>
        <p style={{ fontSize: 14, color: C.text, lineHeight: 1.6, margin: "8px 0 10px" }}>{plan.rx.emphasis}</p>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: C.dim }}>
          <span>Compostos: <b style={{ color: C.text }}>{plan.rx.compoundReps} reps</b></span>
          <span>Isoladores: <b style={{ color: C.text }}>{plan.rx.isoReps} reps</b></span>
          <span>Cardio: <b style={{ color: C.text }}>{plan.rx.cardio}</b></span>
        </div>
        <div style={{ marginTop: 12, background: C.panel2, borderRadius: 9, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, color: C.dim, textTransform: "uppercase", letterSpacing: .5, fontWeight: 600 }}>Como medir sucesso</div>
          <div style={{ fontSize: 13, color: C.text, marginTop: 4, lineHeight: 1.5 }}>{plan.rx.metric}</div>
        </div>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Label>Por que este treino?</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 12px" }}>A estrutura segue a evidência de hipertrofia. Toque pra ver as fontes.</p>
        <SourceItem claim="10-20 séries por grupo/semana" detail="Faixa de volume semanal mais sustentada pela evidência para hipertrofia em intermediários/avançados, com séries a 1-3 reps da falha." url="https://askvora.com/blog/resistance-training-meta-analysis-muscle-growth" source="Meta-análises (Schoenfeld)" />
        <SourceItem claim={`Cada músculo 2-3x/semana (split ${d.days}x)`} detail="Treinar cada grupo 2-3x por semana gera mais hipertrofia que 1x, com volume equiparado." url="https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2025.1536360/full" source="Frontiers in Sports (2025)" />
        {d.objective === "lose" && <SourceItem claim="Treino de força em déficit" detail="Treino resistido durante perda de peso direciona a perda para gordura e preserva massa magra." url="https://pmc.ncbi.nlm.nih.gov/articles/PMC12444289/" source="PMC" />}
        {d.meds.includes("trt") && <SourceItem claim="Ajuste para TRT" detail="Testosterona melhora recuperação, permitindo tolerar mais volume/frequência — com cautela." url="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11688172/" source="PMC/NCBI" />}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Label>Por que esses números?</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 12px" }}>Cada decisão vem de evidência. Toque pra ver as fontes.</p>
        <SourceItem claim={`TDEE = ${plan.tdee} kcal`} detail="Fórmula Mifflin-St Jeor (1990), apontada por revisão sistemática como a mais precisa." url="https://reference.medscape.com/calculator/846/mifflin-st-jeor-equation" source="Medscape / QxMD" />
        <SourceItem claim={`Proteína = ${plan.protein}g`} detail="1,6-2,4 g/kg em déficit ajuda a preservar massa magra." url="https://www.boltpharmacy.co.uk/guide/calorie-deficit-macro-split" source="Bolt Pharmacy" />
        <SourceItem claim={`Gordura = ${plan.fat}g`} detail="Piso de ~0,5-0,8 g/kg para função hormonal e absorção de vitaminas." url="https://www.boltpharmacy.co.uk/guide/calorie-deficit-macro-split" source="Bolt Pharmacy" />
        {d.objective !== "maintain" && <SourceItem claim="Ritmo ≤ 1%/semana" detail="Perdas mais lentas preservam mais massa magra que perdas rápidas." url="https://pubmed.ncbi.nlm.nih.gov/21558571/" source="PubMed" />}
        {d.meds.includes("glp1") && <SourceItem claim="Ajuste para GLP-1" detail="Treino resistido + proteína alta preservam músculo durante perda com GLP-1." url="https://pmc.ncbi.nlm.nih.gov/articles/PMC12444289/" source="PMC" />}
      </Card>

      <button onClick={onNext} style={{ ...btn("primary"), marginTop: 20, padding: 15 }}>Ver meu cardápio →</button>
    </div>
  )
}

function MenuScreen({ d, plan }) {
  const { meals, warnings, need } = buildMenu(plan.protein, plan.carb, plan.fat, d.restrictions)
  const dayTot = meals.reduce(
    (a, m) => ({ kcal: a.kcal + m.tot.kcal, p: a.p + m.tot.p, c: a.c + m.tot.c, f: a.f + m.tot.f }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  )
  const dietLabel = need.includes("v") ? "vegano" : need.includes("vt") ? "vegetariano" : null

  return (
    <div className="fade" style={{ paddingBottom: 30 }}>
      <div style={{ padding: "8px 0 4px" }}>
        <div style={{ fontSize: 12, letterSpacing: 2, color: C.dim, textTransform: "uppercase", fontWeight: 600 }}>Cardápio do dia</div>
        <h1 style={{ fontFamily: display, fontSize: 24, fontWeight: 700, margin: "2px 0 0" }}>Suas porções</h1>
        <p style={{ color: C.dim, fontSize: 13, margin: "6px 0 0", lineHeight: 1.5 }}>
          Calculado das suas metas: {plan.targetKcal} kcal · {plan.protein}g P.
          {dietLabel && <span style={{ color: C.accent }}> Adaptado para dieta {dietLabel}.</span>}
        </p>
      </div>

      {warnings.length > 0 && (
        <Info warn>
          <b>Atenção:</b> com suas restrições, algumas refeições ficaram sem cobertura ideal no banco atual de alimentos:
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
          <span style={{ display: "block", marginTop: 6 }}>Ampliar o banco de alimentos resolve isso (pendência conhecida).</span>
        </Info>
      )}

      {meals.map((m) => (
        <Card key={m.id} style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 600, fontSize: 16 }}>{m.label}</div>
            <div style={{ fontSize: 12, color: C.dim }}>{Math.round(m.tot.kcal)} kcal · {Math.round(m.tot.p)}g P</div>
          </div>
          <div style={{ marginTop: 10 }}>
            {m.items.length === 0 && (
              <div style={{ fontSize: 13, color: C.dim, fontStyle: "italic" }}>Sem opção compatível — ajuste as restrições ou amplie o banco.</div>
            )}
            {m.items.map((it, i) => {
              const food = FOODS[it.key]
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: i < m.items.length - 1 ? `1px solid ${C.line}` : "none" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14 }}>{food.label}</div>
                    <div style={{ fontSize: 11, color: C.dim }}>fonte: {food.src}</div>
                  </div>
                  <div style={{ textAlign: "right", marginLeft: 10 }}>
                    <div style={{ fontWeight: 700, color: C.accent, fontSize: 14 }}>
                      {it.free ? "à vontade" : it.unit ? `${it.qty} ${it.unit}` : `${it.grams}g`}
                    </div>
                    {!it.free && <div style={{ fontSize: 11, color: C.dim }}>{Math.round(it.macros.p)}P · {Math.round(it.macros.c)}C · {Math.round(it.macros.f)}G</div>}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      ))}

      <Card style={{ marginTop: 12 }}>
        <Label>Total vs. meta</Label>
        <div style={{ marginTop: 12 }}>
          <CompareBar label="Calorias" got={dayTot.kcal} goal={plan.targetKcal} unit="" color={C.text} />
          <CompareBar label="Proteína" got={dayTot.p}    goal={plan.protein}    unit="g" color={C.accent} />
          <CompareBar label="Carbo"    got={dayTot.c}    goal={plan.carb}       unit="g" color={C.warn} />
          <CompareBar label="Gordura"  got={dayTot.f}    goal={plan.fat}        unit="g" color={C.blue} />
        </div>
        <div style={{ fontSize: 11, color: C.dim, marginTop: 12, lineHeight: 1.5, fontStyle: "italic" }}>
          Pequenas diferenças são normais — prioriza bater a proteína. Ajuste fino vem da balança.
        </div>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Label>De onde vêm os números</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 10px" }}>
          Valores por 100g da Tabela TACO (NEPA/UNICAMP); proteína de soja via TBCA/USP. Industrializados usam dados de rótulo.
        </p>
        <a href="https://nepa.unicamp.br/categoria/taco/" target="_blank" rel="noreferrer" style={{ fontSize: 13, color: C.accent, textDecoration: "none", fontWeight: 600 }}>↗ TACO — NEPA/UNICAMP</a>
      </Card>

      <div style={{ textAlign: "center", marginTop: 24 }}>
        <p style={{ color: C.dim, fontSize: 13, marginBottom: 8 }}>Plano salvo! Abra o app novamente para acessar seu painel de acompanhamento.</p>
        <button onClick={() => window.location.reload()} style={{ ...btn("primary"), padding: "13px 28px" }}>
          Ir para o painel →
        </button>
      </div>
    </div>
  )
}

// ============================================================
// Componentes de UI — idênticos ao protótipo original
// ============================================================
function Screen({ title, sub, children }) {
  return (
    <div className="fade">
      <h2 style={{ fontFamily: display, fontSize: 24, fontWeight: 700, margin: 0 }}>{title}</h2>
      {sub && <p style={{ color: C.dim, fontSize: 14, margin: "6px 0 20px" }}>{sub}</p>}
      <div style={{ display: "grid", gap: 18 }}>{children}</div>
    </div>
  )
}
function Field({ label, children, flex }) {
  return (
    <div style={{ flex: flex ? 1 : undefined }}>
      <Label>{label}</Label>
      <div style={{ marginTop: 8 }}>{children}</div>
    </div>
  )
}
const Label = ({ children }) => (
  <div style={{ fontSize: 12, letterSpacing: .5, textTransform: "uppercase", color: C.dim, fontWeight: 600 }}>{children}</div>
)
function Input({ value, onChange, placeholder }) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: "100%", background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 11, padding: "13px 14px", fontSize: 15, outline: "none" }} />
  )
}
function NumInput({ value, onChange, suffix, step = 1 }) {
  return (
    <div style={{ display: "flex", alignItems: "center", background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 11, padding: "0 14px" }}>
      <input type="number" value={value} step={step} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} inputMode="decimal"
        style={{ flex: 1, background: "transparent", border: "none", color: C.text, padding: "13px 0", fontSize: 15, outline: "none", width: "100%" }} />
      {suffix && <span style={{ color: C.dim, fontSize: 13 }}>{suffix}</span>}
    </div>
  )
}
function Seg({ options, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 6, background: C.panel2, padding: 4, borderRadius: 12 }}>
      {options.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} style={{
          flex: 1, padding: "11px 4px", borderRadius: 9, border: "none",
          background: value === k ? C.accent : "transparent",
          color: value === k ? "#06251a" : C.dim,
          fontWeight: 600, fontSize: 13, cursor: "pointer",
        }}>{l}</button>
      ))}
    </div>
  )
}
function Pick({ active, onClick, title, sub, big, check }) {
  return (
    <button onClick={onClick} style={{
      textAlign: "left", background: active ? C.accent + "14" : C.panel,
      border: `1px solid ${active ? C.accent : C.line}`, borderRadius: 12,
      padding: big ? "16px" : "13px 14px", cursor: "pointer",
      display: "flex", alignItems: "center", gap: 12,
    }}>
      {check && (
        <span style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${active ? C.accent : C.dim}`, background: active ? C.accent : "transparent", color: "#06251a", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0 }}>
          {active ? "✓" : ""}
        </span>
      )}
      <div>
        <div style={{ color: active ? C.accent : C.text, fontWeight: 600, fontSize: big ? 16 : 14 }}>{title}</div>
        {sub && <div style={{ color: C.dim, fontSize: 12, marginTop: 2 }}>{sub}</div>}
      </div>
    </button>
  )
}
const Card = ({ children, style }) => (
  <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16, ...style }}>{children}</div>
)
function Info({ children, warn }) {
  return (
    <div style={{ background: warn ? "#2a1f14" : C.panel, border: `1px solid ${warn ? C.warn : C.line}`, borderRadius: 12, padding: 14, fontSize: 13, color: warn ? "#f3e3c0" : C.dim, lineHeight: 1.6 }}>
      {children}
    </div>
  )
}
function SumRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: `1px solid ${C.line}` }}>
      <span style={{ color: C.dim, fontSize: 14 }}>{label}</span>
      <b style={{ fontSize: 14 }}>{value}</b>
    </div>
  )
}
function RowKV({ k, v, accent, danger }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 14 }}>
      <span style={{ color: C.dim }}>{k}</span>
      <b style={{ color: danger ? C.danger : accent ? C.accent : C.text }}>{v}</b>
    </div>
  )
}
function Macro({ label, value, color }) {
  return (
    <div>
      <div style={{ fontFamily: display, fontSize: 20, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 11, color: C.dim, marginTop: 2 }}>{label}</div>
    </div>
  )
}
function EditRow({ label, value, onChange }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <span style={{ fontSize: 13, color: C.dim }}>{label}</span>
      <input type="number" value={value} onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        style={{ width: 90, background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 8, padding: "8px 10px", fontSize: 14, outline: "none", textAlign: "right" }} />
    </div>
  )
}
function SourceItem({ claim, detail, url, source }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ borderTop: `1px solid ${C.line}`, padding: "10px 0" }}>
      <button onClick={() => setOpen(!open)} style={{ width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", padding: 0, textAlign: "left" }}>
        <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{claim}</span>
        <span style={{ color: C.dim, fontSize: 12, marginLeft: 8 }}>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div style={{ marginTop: 8 }}>
          <p style={{ fontSize: 12, color: C.dim, lineHeight: 1.5, margin: "0 0 8px" }}>{detail}</p>
          <a href={url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.accent, textDecoration: "none", fontWeight: 600 }}>↗ {source}</a>
        </div>
      )}
    </div>
  )
}
function CompareBar({ label, got, goal, unit, color }) {
  const pct  = goal > 0 ? Math.min(120, (got / goal) * 100) : 0
  const diff = Math.round(got - goal)
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
        <span style={{ color: C.dim }}>{label}</span>
        <span style={{ fontWeight: 600 }}>
          {Math.round(got)}{unit} <span style={{ color: C.dim }}>/ {goal}{unit}</span>
          <span style={{ color: Math.abs(diff) <= goal * 0.08 ? C.accent : C.warn, marginLeft: 6, fontSize: 12 }}>
            {diff >= 0 ? "+" : ""}{diff}
          </span>
        </span>
      </div>
      <div style={{ height: 7, background: C.panel2, borderRadius: 5, overflow: "hidden" }}>
        <div style={{ width: pct + "%", height: "100%", background: color, borderRadius: 5, transition: "width .3s" }} />
      </div>
    </div>
  )
}
function btn(kind) {
  const base = { border: "none", borderRadius: 12, fontWeight: 700, fontSize: 15, cursor: "pointer", padding: "13px" }
  if (kind === "primary") return { ...base, background: C.accent, color: "#06251a" }
  if (kind === "ghost")   return { ...base, background: C.panel2, color: C.text }
  return base
}
