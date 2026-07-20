import React, { useState } from "react";

// ============================================================
// MOTOR DE CÁLCULO — Mifflin-St Jeor (1990), validada
// ============================================================
const ACTIVITY = {
  sed: { label: "Sedentário", sub: "trabalho parado, pouco exercício", f: 1.2 },
  light: { label: "Leve", sub: "exercício leve 1-3x/sem", f: 1.375 },
  mod: { label: "Moderado", sub: "exercício 3-5x/sem", f: 1.55 },
  high: { label: "Alto", sub: "exercício intenso 6-7x/sem", f: 1.725 },
};

function calcBMR({ sex, kg, cm, age }) {
  const base = 10 * kg + 6.25 * cm - 5 * age;
  return sex === "f" ? base - 161 : base + 5;
}

// Prescrição por objetivo (do mapa de objetivos v0.2, fundamentado)
const OBJECTIVE_RX = {
  lose:     { proteinPerKg: 2.0, fatPerKg: 0.6, compoundReps: "5-8", isoReps: "10-15", emphasis: "Manter força com compostos pesados + volume moderado. Cardio como ferramenta de déficit.", metric: "peso na média semanal deve cair", cardio: "moderado" },
  gain:     { proteinPerKg: 1.8, fatPerKg: 0.7, compoundReps: "6-12", isoReps: "8-15", emphasis: "Maximizar volume na faixa 6-12, progressão de carga. Cardio mínimo para não competir com a recuperação.", metric: "peso deve subir 0,25-0,5%/semana", cardio: "mínimo" },
  recomp:   { proteinPerKg: 2.2, fatPerKg: 0.6, compoundReps: "6-12", isoReps: "10-15", emphasis: "Estímulo máximo (igual hipertrofia); a dieta segura o resto. Proteína muito alta é o pilar.", metric: "composição corporal (NÃO o peso — a balança pode ficar parada e ser sucesso)", cardio: "leve" },
  maintain: { proteinPerKg: 1.8, fatPerKg: 0.7, compoundReps: "5-10", isoReps: "8-15", emphasis: "Volume de manutenção; pode incluir blocos de força.", metric: "estabilidade de peso e performance", cardio: "a gosto" },
};

function buildPlan(d) {
  const rx = OBJECTIVE_RX[d.objective] || OBJECTIVE_RX.maintain;
  const bmr = calcBMR(d);
  const tdee = Math.round(bmr * ACTIVITY[d.activity].f);
  const weeks = d.weeks;
  const deltaKg = d.targetKg - d.kg;
  const perWeek = weeks > 0 ? deltaKg / weeks : 0;
  const pctPerWeek = Math.abs(perWeek) / d.kg * 100;

  // ALAVANCA 1 — ajuste calórico por objetivo
  let targetKcal;
  if (d.objective === "maintain") {
    targetKcal = tdee;
  } else if (d.objective === "gain") {
    // superávit do mapa: +250 a +500. Usa o que o prazo pede, limitado à faixa segura.
    const wanted = Math.round((perWeek * 7700) / 7);
    targetKcal = tdee + Math.min(500, Math.max(250, wanted > 0 ? wanted : 300));
  } else if (d.objective === "recomp") {
    // recomp: manutenção a déficit leve (0 a -150)
    targetKcal = tdee - 100;
  } else {
    // lose: déficit pedido pelo prazo
    targetKcal = tdee + Math.round((perWeek * 7700) / 7);
  }

  const minKcal = d.sex === "f" ? 1200 : 1500;
  const safePace = d.objective === "gain" ? pctPerWeek <= 0.5 : pctPerWeek <= 1.0;
  const tooLow = targetKcal < minKcal;
  const bmi = d.kg / Math.pow(d.cm / 100, 2);
  const targetBmi = d.targetKg / Math.pow(d.cm / 100, 2);
  const dangerousLowBmi = targetBmi < 18.5;
  if (tooLow) targetKcal = minKcal;

  // ALAVANCA 2 — proteína por objetivo; gordura piso; carbo recebe o ajuste
  let protein = Math.round(d.targetKg * rx.proteinPerKg);
  const proteinCapKcal = targetKcal * 0.45;
  if (protein * 4 > proteinCapKcal) protein = Math.round(proteinCapKcal / 4);
  let fat = Math.round(d.kg * rx.fatPerKg);
  const fatCapKcal = targetKcal * 0.35;
  if (fat * 9 > fatCapKcal) fat = Math.round(fatCapKcal / 9);
  const carb = Math.round(Math.max(0, targetKcal - protein * 4 - fat * 9) / 4);

  const splitMap = { 3: "Full Body 3x", 4: "Upper / Lower (2x cada)", 5: "Push / Pull / Legs + Upper / Lower", 6: "Push / Pull / Legs (2x)" };
  const split = splitMap[d.days] || "Full Body";

  return {
    bmr: Math.round(bmr), tdee, targetKcal, protein, fat, carb,
    perWeek, pctPerWeek, safePace, tooLow, bmi, targetBmi, dangerousLowBmi, split, deltaKg,
    rx, // alavancas 3 e 4 (reps, ênfase, métrica) ficam aqui pra UI usar
    horizonWeeks: Math.abs(deltaKg) > 0 && Math.abs(perWeek) > 0 ? Math.ceil(Math.abs(deltaKg) / Math.min(Math.abs(perWeek), d.kg * 0.01)) : 0,
  };
}

// estrutura de dias por nº de treinos/semana, com exercícios reais
const SPLIT_DAYS = {
  3: [
    { day: "Full Body A", ex: ["Agachamento 3×6-10", "Supino 3×6-10", "Remada curvada 3×8-12", "Desenvolvimento 3×8-12", "Rosca + Tríceps 2×12"] },
    { day: "Full Body B", ex: ["Terra romeno 3×6-10", "Supino inclinado 3×8-12", "Puxada 3×8-12", "Leg press 3×10-15", "Panturrilha + Abdômen"] },
    { day: "Full Body C", ex: ["Levantamento terra 3×5-8", "Desenvolvimento 3×8-12", "Remada 3×8-12", "Afundo 3×10-12", "Bíceps + Tríceps 2×12"] },
  ],
  4: [
    { day: "Upper A", ex: ["Supino reto 4×6-8", "Remada 4×6-8", "Desenvolvimento 3×8-12", "Puxada 3×8-12", "Rosca/Tríceps 3×10-15"] },
    { day: "Lower A", ex: ["Agachamento 4×6-8", "RDL 3×8-10", "Leg press 3×10-12", "Flexora 3×12", "Panturrilha 4×12-15"] },
    { day: "Upper B", ex: ["Supino inclinado 4×8-12", "Puxada 4×8-12", "Elevação lateral 4×12-20", "Crucifixo invertido 3×15", "Rosca/Tríceps 3×12"] },
    { day: "Lower B", ex: ["Terra romeno 4×6-10", "Hack 3×10-12", "Extensora 3×12-15", "Flexora 3×12-15", "Panturrilha 4×15"] },
  ],
  5: [
    { day: "Push", ex: ["Supino inclinado 4×8-12", "Desenvolvimento 3×10-12", "Crucifixo 3×12-15", "Elevação lateral 4×12-20", "Tríceps 3×10-15"] },
    { day: "Pull", ex: ["Barra/Puxada 4×8-12", "Remada cavalinho 3×10-12", "Remada baixa 3×10-12", "Crucifixo invertido 3×15-20", "Rosca 3×10-15"] },
    { day: "Legs", ex: ["Agachamento 4×8-12", "RDL 3×10-12", "Extensora 3×12-15", "Flexora 3×12-15", "Panturrilha 4×15-20"] },
    { day: "Upper", ex: ["Supino reto 4×5-8", "Remada curvada 4×6-8", "Desenvolvimento militar 3×6-10", "Puxada 3×8-12", "Rosca/Tríceps 3×10-15"] },
    { day: "Lower", ex: ["Agachamento livre 4×5-8", "Terra romeno 3×6-10", "Leg press 3×10-12", "Flexora 3×10-15", "Panturrilha 4×12-15"] },
  ],
  6: [
    { day: "Push A", ex: ["Supino reto 4×6-8", "Desenvolvimento 3×8-12", "Crucifixo 3×12", "Elevação lateral 4×15", "Tríceps 3×12"] },
    { day: "Pull A", ex: ["Barra 4×8-12", "Remada curvada 4×6-8", "Crucifixo invertido 3×15", "Rosca 3×10-15", "Encolhimento 3×12"] },
    { day: "Legs A", ex: ["Agachamento 4×6-8", "RDL 3×8-10", "Leg press 3×12", "Flexora 3×12", "Panturrilha 4×15"] },
    { day: "Push B", ex: ["Supino inclinado 4×8-12", "Desenvolvimento halter 3×10", "Crossover 3×15", "Elevação lateral 4×20", "Tríceps 3×15"] },
    { day: "Pull B", ex: ["Puxada 4×10-12", "Remada baixa 4×10-12", "Crucifixo invertido 3×20", "Rosca scott 3×12", "Rosca martelo 3×12"] },
    { day: "Legs B", ex: ["Hack 4×10-12", "Stiff 3×10-12", "Extensora 3×15", "Flexora 3×15", "Panturrilha 4×20"] },
  ],
};

// ============================================================
// BANCO DE ALIMENTOS — TACO 4ª ed. (NEPA/UNICAMP) + TBCA/rótulos
// tags: diet[] = dietas que PERMITEM o alimento. Filtro remove o que não bate.
//   v = vegano · vt = vegetariano · lf = sem lactose · gf = sem glúten
// ============================================================
const FOODS = {
  // animais
  frango:    { label: "Frango grelhado (peito s/ pele)", kcal: 159, p: 32.0, c: 0,    f: 2.5,  src: "TACO", group: "prot", diet: ["lf", "gf"] },
  tilapia:   { label: "Tilápia/pescada grelhada",        kcal: 96,  p: 20.5, c: 0,    f: 1.3,  src: "TACO", group: "prot", diet: ["lf", "gf"] },
  ovo:       { label: "Ovo de galinha cozido",           kcal: 146, p: 13.3, c: 0.6,  f: 9.5,  src: "TACO", group: "prot", diet: ["vt", "lf", "gf"] },
  iogurte:   { label: "Iogurte grego natural",           kcal: 97,  p: 9.0,  c: 4.0,  f: 5.0,  src: "rótulo", group: "prot", diet: ["vt", "gf"] },
  whey:      { label: "Whey protein (scoop ~30g)",       kcal: 120, p: 24.0, c: 3.0,  f: 1.5,  src: "rótulo", group: "prot", unit: "scoop", gramsPerUnit: 30, diet: ["vt", "gf"] },
  // vegetais (proteína)
  pts:       { label: "Proteína texturizada de soja (seca)", kcal: 326, p: 51.0, c: 20.0, f: 1.0, src: "TBCA/USP", group: "prot", diet: ["v", "vt", "lf"] },
  tofu:      { label: "Tofu (queijo de soja)",           kcal: 64,  p: 6.6,  c: 2.1,  f: 4.0,  src: "TACO", group: "prot", diet: ["v", "vt", "lf", "gf"] },
  graobico:  { label: "Grão-de-bico cozido",             kcal: 121, p: 8.4,  c: 18.0, f: 2.1,  src: "TACO", group: "prot", diet: ["v", "vt", "lf", "gf"] },
  lentilha:  { label: "Lentilha cozida",                 kcal: 93,  p: 6.3,  c: 16.3, f: 0.5,  src: "TACO", group: "prot", diet: ["v", "vt", "lf", "gf"] },
  proteinaVeg:{ label: "Proteína vegetal em pó (scoop ~30g)", kcal: 110, p: 22.0, c: 4.0, f: 1.5, src: "rótulo", group: "prot", unit: "scoop", gramsPerUnit: 30, diet: ["v", "vt", "lf", "gf"] },
  // carbos
  arroz:     { label: "Arroz branco cozido",             kcal: 128, p: 2.5,  c: 28.1, f: 0.2,  src: "TACO", group: "carb", diet: ["v", "vt", "lf", "gf"] },
  batataDoce:{ label: "Batata-doce cozida",              kcal: 77,  p: 0.6,  c: 18.4, f: 0.1,  src: "TACO", group: "carb", diet: ["v", "vt", "lf", "gf"] },
  pao:       { label: "Pão integral (fatia ~25g)",       kcal: 253, p: 9.4,  c: 49.9, f: 3.7,  src: "TACO", group: "carb", unit: "fatia", gramsPerUnit: 25, diet: ["v", "vt", "lf"] },
  banana:    { label: "Banana (unid ~100g)",             kcal: 92,  p: 1.4,  c: 23.8, f: 0.1,  src: "TACO", group: "carb", unit: "unid", gramsPerUnit: 100, diet: ["v", "vt", "lf", "gf"] },
  aveia:     { label: "Aveia em flocos",                 kcal: 394, p: 13.9, c: 66.6, f: 8.5,  src: "TACO", group: "carb", diet: ["v", "vt", "lf"] },
  // gorduras
  azeite:    { label: "Azeite (csopa ~8g)",              kcal: 884, p: 0,    c: 0,    f: 100,  src: "TACO", group: "fat", unit: "csopa", gramsPerUnit: 8, diet: ["v", "vt", "lf", "gf"] },
  pastaAmend:{ label: "Pasta de amendoim (csopa ~16g)",  kcal: 588, p: 25,   c: 20,   f: 50,   src: "rótulo", group: "fat", unit: "csopa", gramsPerUnit: 16, diet: ["v", "vt", "lf", "gf"], allergen: "amendoim" },
  castanha:  { label: "Castanha-do-pará",                kcal: 643, p: 14.5, c: 15.1, f: 63.5, src: "TACO", group: "fat", diet: ["v", "vt", "lf", "gf"], allergen: "castanha" },
  salada:    { label: "Salada/legumes à vontade",        kcal: 20,  p: 1.5,  c: 3.5,  f: 0.2,  src: "TACO", group: "veg", diet: ["v", "vt", "lf", "gf"] },
};

// candidatos por papel na refeição, em ordem de preferência (filtrados por dieta depois)
const ROLE_CANDIDATES = {
  cafe:   { prot: ["ovo", "iogurte", "tofu", "proteinaVeg"], carb: ["pao", "aveia", "banana"], fat: null },
  almoco: { prot: ["frango", "tilapia", "pts", "graobico"], carb: ["arroz", "batataDoce"], fat: ["azeite"], veg: "salada" },
  lanche: { prot: ["whey", "proteinaVeg", "iogurte"], carb: ["banana", "aveia"], fat: ["pastaAmend", "castanha"] },
  jantar: { prot: ["tilapia", "frango", "tofu", "lentilha"], carb: ["batataDoce", "arroz"], fat: ["azeite"], veg: "salada" },
};

// resolve restrições do texto livre + flags em uma lista de tags exigidas e alérgenos a evitar
function parseRestrictions(text) {
  const t = (text || "").toLowerCase();
  const need = [];
  if (/(vegan|vegano|vegana)/.test(t)) need.push("v");
  else if (/(vegetarian|vegetariano|vegetariana)/.test(t)) need.push("vt");
  if (/(lactose|leite)/.test(t)) need.push("lf");
  if (/(gl[úu]ten|gluten|cel[íi]aco)/.test(t)) need.push("gf");
  const avoid = [];
  if (/amendoim/.test(t)) avoid.push("amendoim");
  if (/castanh|noz|am[êe]ndoa/.test(t)) avoid.push("castanha");
  return { need, avoid };
}
function allowed(foodKey, need, avoid) {
  const f = FOODS[foodKey];
  if (avoid.includes(f.allergen)) return false;
  return need.every((tag) => f.diet.includes(tag));
}
function pickFood(candidates, need, avoid) {
  for (const k of candidates) if (allowed(k, need, avoid)) return k;
  return null; // nenhum candidato compatível para esse papel
}
function gramsFor(k, target, macro) { const f = FOODS[k]; if (!f || !f[macro]) return 0; return (target / f[macro]) * 100; }
function portion(k, g) { const f = FOODS[k]; if (f.unit) return { qty: Math.max(1, Math.round(g / f.gramsPerUnit)), unit: f.unit }; return { grams: Math.round(g / 5) * 5 }; }
function macrosOf(k, g) { const f = FOODS[k]; const x = g / 100; return { kcal: f.kcal * x, p: f.p * x, c: f.c * x, f: f.f * x }; }

const MEAL_SPLIT = [
  { id: "cafe", label: "Café da manhã", pPct: 0.22, cPct: 0.20, fPct: 0.25 },
  { id: "almoco", label: "Almoço / pós-treino", pPct: 0.30, cPct: 0.35, fPct: 0.25 },
  { id: "lanche", label: "Lanche da tarde", pPct: 0.23, cPct: 0.20, fPct: 0.20 },
  { id: "jantar", label: "Jantar", pPct: 0.25, cPct: 0.25, fPct: 0.30 },
];

function buildMenu(protein, carb, fat, restrictions) {
  const { need, avoid } = parseRestrictions(restrictions);
  const warnings = [];
  const meals = MEAL_SPLIT.map((m) => {
    const roles = ROLE_CANDIDATES[m.id];
    const items = [];
    const protKey = pickFood(roles.prot, need, avoid);
    if (protKey) { const g = gramsFor(protKey, protein * m.pPct, "p"); items.push({ key: protKey, ...portion(protKey, g), macros: macrosOf(protKey, g) }); }
    else warnings.push(`${m.label}: sem fonte de proteína compatível no banco atual.`);
    const carbKey = pickFood(roles.carb, need, avoid);
    if (carbKey) { const g = gramsFor(carbKey, carb * m.cPct, "c"); items.push({ key: carbKey, ...portion(carbKey, g), macros: macrosOf(carbKey, g) }); }
    if (roles.fat) {
      const fatKey = pickFood(roles.fat, need, avoid);
      if (fatKey) { const fromOthers = items.reduce((s, it) => s + it.macros.f, 0); const nd = Math.max(0, fat * m.fPct - fromOthers); if (nd > 1) { const g = gramsFor(fatKey, nd, "f"); items.push({ key: fatKey, ...portion(fatKey, g), macros: macrosOf(fatKey, g) }); } }
    }
    if (roles.veg) { const vegKey = pickFood([roles.veg], need, avoid); if (vegKey) items.push({ key: vegKey, free: true, macros: macrosOf(vegKey, 100) }); }
    const tot = items.reduce((a, it) => ({ kcal: a.kcal + it.macros.kcal, p: a.p + it.macros.p, c: a.c + it.macros.c, f: a.f + it.macros.f }), { kcal: 0, p: 0, c: 0, f: 0 });
    return { ...m, items, tot };
  });
  return { meals, warnings, need, avoid };
}

// ============================================================
const C = { bg: "#0a0b0d", panel: "#131519", panel2: "#1a1d23", line: "#262a31", text: "#e8eaed", dim: "#8b9099", accent: "#6ee7b7", warn: "#fbbf24", danger: "#f87171", blue: "#60a5fa" };
const display = `'Space Grotesk', 'Inter', sans-serif`;
const font = `'Inter', -apple-system, system-ui, sans-serif`;
const STEPS = ["welcome", "you", "goal", "target", "training", "diet", "health", "review", "plan", "menu"];

export default function App() {
  const [step, setStep] = useState(0);
  const [d, setD] = useState({
    name: "", sex: "m", age: 30, cm: 175, kg: 80, objective: "lose", targetKg: 75, weeks: 12,
    level: "inter", days: 5, place: "gym", activity: "mod", eatOut: "some", cook: "self",
    appetite: "normal", restrictions: "", meds: [], injuries: "", acceptedTrade: false, acceptedTerms: false,
  });
  const [override, setOverride] = useState({});
  const [editMacros, setEditMacros] = useState(false);

  const cur = STEPS[step];
  const set = (patch) => setD((p) => ({ ...p, ...patch }));
  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));
  const plan = buildPlan(d);
  const finalPlan = { ...plan, ...override };
  const progress = (step / (STEPS.length - 1)) * 100;

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: "100vh", fontFamily: font, display: "flex", flexDirection: "column" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        input, select { font-family: inherit; }
        ::placeholder { color: #565b63; }
        .fade { animation: fade .3s ease; }
        @keyframes fade { from { opacity:0; transform: translateY(8px);} to {opacity:1; transform:none;} }
      `}</style>

      {cur !== "welcome" && cur !== "plan" && cur !== "menu" && (
        <div style={{ height: 3, background: C.panel2 }}><div style={{ width: progress + "%", height: "100%", background: C.accent, transition: "width .3s" }} /></div>
      )}

      <div style={{ flex: 1, padding: "24px 20px", maxWidth: 480, margin: "0 auto", width: "100%" }}>
        {cur === "welcome" && <Welcome onStart={next} />}
        {cur === "you" && <You {...{ d, set }} />}
        {cur === "goal" && <Goal {...{ d, set }} />}
        {cur === "target" && <Target {...{ d, set, plan }} />}
        {cur === "training" && <Training {...{ d, set }} />}
        {cur === "diet" && <DietRoutine {...{ d, set }} />}
        {cur === "health" && <Health {...{ d, set }} />}
        {cur === "review" && <Review {...{ d, set, plan: finalPlan, editMacros, setEditMacros, setOverride }} />}
        {cur === "plan" && <PlanScreen {...{ d, plan: finalPlan, onNext: next }} />}
        {cur === "menu" && <MenuScreen {...{ d, plan: finalPlan }} />}
      </div>

      {cur !== "welcome" && cur !== "plan" && cur !== "menu" && (
        <div style={{ position: "sticky", bottom: 0, background: "rgba(10,11,13,.94)", backdropFilter: "blur(10px)", borderTop: `1px solid ${C.line}`, padding: "14px 20px 20px", display: "flex", gap: 10, maxWidth: 480, margin: "0 auto", width: "100%" }}>
          <button onClick={back} style={{ ...btn("ghost"), flex: "0 0 auto", padding: "13px 20px" }}>Voltar</button>
          <NextButton cur={cur} d={d} plan={finalPlan} onNext={next} />
        </div>
      )}
    </div>
  );
}

function NextButton({ cur, d, plan, onNext }) {
  let disabled = false, label = "Continuar";
  if (cur === "you" && (!d.name.trim() || d.age < 14 || d.cm < 120 || d.kg < 35)) disabled = true;
  if (cur === "target" && d.objective !== "maintain" && (!plan.safePace || plan.dangerousLowBmi) && !d.acceptedTrade) { disabled = true; label = "Veja o alerta acima"; }
  if (cur === "review" && !d.acceptedTerms) { disabled = true; label = "Aceite os termos"; }
  if (cur === "review") label = "Gerar meu plano";
  return <button onClick={onNext} disabled={disabled} style={{ ...btn("primary"), flex: 1, opacity: disabled ? .45 : 1 }}>{label}</button>;
}

function Welcome({ onStart }) {
  return (
    <div className="fade" style={{ minHeight: "70vh", display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 8 }}>⬡</div>
      <h1 style={{ fontFamily: display, fontSize: 32, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>Seu plano de treino e dieta, montado pra você.</h1>
      <p style={{ color: C.dim, fontSize: 15, lineHeight: 1.6, marginTop: 14 }}>Algumas perguntas rápidas (~2 min) e geramos um plano personalizado com metas, treino e cardápio com porções. Você ajusta tudo depois.</p>
      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, marginTop: 20, fontSize: 13, color: C.dim, lineHeight: 1.6 }}>
        ⚠️ Este app é uma ferramenta de organização e educação — <b style={{ color: C.text }}>não substitui aconselhamento médico ou nutricional</b>. Valide mudanças importantes com um profissional, especialmente se usa medicamentos.
      </div>
      <button onClick={onStart} style={{ ...btn("primary"), marginTop: 24, padding: "15px" }}>Começar</button>
    </div>
  );
}

function You({ d, set }) {
  return (
    <Screen title="Sobre você" sub="Pra calcular seu gasto calórico.">
      <Field label="Como te chamamos?"><Input value={d.name} onChange={(v) => set({ name: v })} placeholder="Seu nome" /></Field>
      <Field label="Sexo biológico"><Seg options={[["m", "Masculino"], ["f", "Feminino"]]} value={d.sex} onChange={(v) => set({ sex: v })} /></Field>
      <div style={{ display: "flex", gap: 10 }}>
        <Field label="Idade" flex><NumInput value={d.age} onChange={(v) => set({ age: v })} suffix="anos" /></Field>
        <Field label="Altura" flex><NumInput value={d.cm} onChange={(v) => set({ cm: v })} suffix="cm" /></Field>
      </div>
      <Field label="Peso atual"><NumInput value={d.kg} onChange={(v) => set({ kg: v })} suffix="kg" step={0.1} /></Field>
      <Field label="Nível de atividade diária (fora o treino)">
        <div style={{ display: "grid", gap: 8 }}>{Object.entries(ACTIVITY).map(([k, v]) => <Pick key={k} active={d.activity === k} onClick={() => set({ activity: k })} title={v.label} sub={v.sub} />)}</div>
      </Field>
    </Screen>
  );
}

function Goal({ d, set }) {
  const opts = [["lose", "Perder gordura", "preservando músculo"], ["gain", "Ganhar massa", "construir músculo"], ["recomp", "Recomposição", "perder gordura + ganhar músculo"], ["maintain", "Manter", "estabilizar e ganhar força"]];
  return <Screen title="Seu objetivo" sub="O que você quer agora."><div style={{ display: "grid", gap: 10 }}>{opts.map(([k, t, s]) => <Pick key={k} active={d.objective === k} onClick={() => set({ objective: k })} title={t} sub={s} big />)}</div></Screen>;
}

function Target({ d, set, plan }) {
  if (d.objective === "maintain") return <Screen title="Manutenção" sub="Sem meta de peso — manter e treinar."><Info>Seu gasto estimado é <b>{plan.tdee} kcal/dia</b>. Vamos manter por aí, com foco no treino e na composição corporal.</Info></Screen>;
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
  );
}

function Training({ d, set }) {
  return (
    <Screen title="Seu treino" sub="Pra montar o split certo.">
      <Field label="Nível"><Seg options={[["beg", "Iniciante"], ["inter", "Intermediário"], ["adv", "Avançado"]]} value={d.level} onChange={(v) => set({ level: v })} /></Field>
      <Field label="Dias por semana"><div style={{ display: "flex", gap: 8 }}>{[3, 4, 5, 6].map((n) => <button key={n} onClick={() => set({ days: n })} style={{ flex: 1, padding: "14px 0", borderRadius: 11, border: `1px solid ${d.days === n ? C.accent : C.line}`, background: d.days === n ? C.accent + "1a" : C.panel, color: d.days === n ? C.accent : C.text, fontWeight: 700, fontSize: 18, cursor: "pointer" }}>{n}</button>)}</div></Field>
      <Field label="Onde treina"><div style={{ display: "grid", gap: 8 }}>
        <Pick active={d.place === "gym"} onClick={() => set({ place: "gym" })} title="Academia completa" sub="máquinas, cabos, pesos" />
        <Pick active={d.place === "limited"} onClick={() => set({ place: "limited" })} title="Equipamento limitado" sub="halteres, barra básica" />
        <Pick active={d.place === "home"} onClick={() => set({ place: "home" })} title="Casa / peso do corpo" sub="pouco ou nenhum equipamento" />
      </div></Field>
    </Screen>
  );
}

function DietRoutine({ d, set }) {
  return (
    <Screen title="Sua rotina alimentar" sub="Pra dieta caber no seu dia.">
      <Field label="Come fora com que frequência?"><Seg options={[["rare", "Raro"], ["some", "Às vezes"], ["often", "Muito"]]} value={d.eatOut} onChange={(v) => set({ eatOut: v })} /></Field>
      <Field label="Quem prepara as refeições?"><Seg options={[["self", "Eu mesmo"], ["help", "Tenho ajuda"], ["mix", "Misto"]]} value={d.cook} onChange={(v) => set({ cook: v })} /></Field>
      <Field label="Como está seu apetite?"><Seg options={[["low", "Baixo"], ["normal", "Normal"], ["high", "Alto"]]} value={d.appetite} onChange={(v) => set({ appetite: v })} /></Field>
      <Field label="Restrições / alergias (opcional)"><Input value={d.restrictions} onChange={(v) => set({ restrictions: v })} placeholder="ex: sem lactose, vegetariano…" /></Field>
    </Screen>
  );
}

function Health({ d, set }) {
  const meds = [["glp1", "GLP-1 / GIP (tirzepatida, semaglutida)"], ["trt", "Testosterona / TRT"], ["thyroid", "Medicação de tireoide"], ["other", "Outro relevante"]];
  const toggle = (k) => set({ meds: d.meds.includes(k) ? d.meds.filter((x) => x !== k) : [...d.meds, k] });
  return (
    <Screen title="Saúde (opcional)" sub="Ajuda a ajustar treino e proteína. Pode pular.">
      <Info>Perguntamos só para <b>adaptar o plano</b> (ex: priorizar proteína se você usa GLP-1). Não opinamos sobre seus medicamentos — isso é com seu médico.</Info>
      <Field label="Usa algum destes? (toque os que se aplicam)"><div style={{ display: "grid", gap: 8 }}>{meds.map(([k, t]) => <Pick key={k} active={d.meds.includes(k)} onClick={() => toggle(k)} title={t} check />)}</div></Field>
      {(d.meds.includes("glp1") || d.meds.includes("trt")) && <Info warn>Você marcou um medicamento que afeta apetite e/ou recuperação. O plano vai considerar isso, mas <b>confirme com o médico que te acompanha</b>.</Info>}
      <Field label="Lesões ou limitações (opcional)"><Input value={d.injuries} onChange={(v) => set({ injuries: v })} placeholder="ex: ombro direito, joelho…" /></Field>
    </Screen>
  );
}

function Review({ d, set, plan, editMacros, setEditMacros, setOverride }) {
  const o = (k, v) => setOverride((p) => ({ ...p, [k]: v }));
  return (
    <Screen title="Tudo certo?" sub="Confira e ajuste antes de gerar.">
      <SumRow label="Objetivo" value={{ lose: "Perder gordura", gain: "Ganhar massa", recomp: "Recomposição", maintain: "Manter" }[d.objective]} />
      {d.objective !== "maintain" && <SumRow label="Meta" value={`${d.targetKg} kg em ${d.weeks} sem`} />}
      <SumRow label="Treino" value={`${plan.split} · ${d.days}x/sem`} />
      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Label>Metas diárias</Label>
          <button onClick={() => setEditMacros(!editMacros)} style={{ background: "none", border: "none", color: C.accent, fontSize: 12, cursor: "pointer", fontWeight: 600 }}>{editMacros ? "ok" : "editar"}</button>
        </div>
        {!editMacros ? (
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, textAlign: "center" }}>
            <Macro label="Kcal" value={plan.targetKcal} color={C.text} /><Macro label="Proteína" value={plan.protein + "g"} color={C.accent} /><Macro label="Carbo" value={plan.carb + "g"} color={C.warn} /><Macro label="Gordura" value={plan.fat + "g"} color={C.blue} />
          </div>
        ) : (
          <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
            <EditRow label="Calorias" value={plan.targetKcal} onChange={(v) => o("targetKcal", v)} /><EditRow label="Proteína (g)" value={plan.protein} onChange={(v) => o("protein", v)} /><EditRow label="Carbo (g)" value={plan.carb} onChange={(v) => o("carb", v)} /><EditRow label="Gordura (g)" value={plan.fat} onChange={(v) => o("fat", v)} />
          </div>
        )}
      </div>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 16, cursor: "pointer" }}>
        <input type="checkbox" checked={d.acceptedTerms} onChange={(e) => set({ acceptedTerms: e.target.checked })} style={{ width: 18, height: 18, accentColor: C.accent, marginTop: 2 }} />
        <span style={{ fontSize: 12, color: C.dim, lineHeight: 1.5 }}>Entendo que este app é uma ferramenta de organização e não substitui orientação médica ou nutricional profissional.</span>
      </label>
    </Screen>
  );
}

function PlanScreen({ d, plan, onNext }) {
  return (
    <div className="fade" style={{ paddingBottom: 30 }}>
      <div style={{ textAlign: "center", padding: "20px 0" }}>
        <div style={{ fontSize: 36 }}>✓</div>
        <h1 style={{ fontFamily: display, fontSize: 26, fontWeight: 700, margin: "8px 0 4px" }}>Plano pronto{d.name ? `, ${d.name}` : ""}!</h1>
        <p style={{ color: C.dim, fontSize: 14, margin: 0 }}>Personalizado a partir das suas respostas.</p>
      </div>
      <Card><Label>Metas diárias</Label>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, textAlign: "center" }}>
          <Macro label="Kcal" value={plan.targetKcal} color={C.text} /><Macro label="Proteína" value={plan.protein + "g"} color={C.accent} /><Macro label="Carbo" value={plan.carb + "g"} color={C.warn} /><Macro label="Gordura" value={plan.fat + "g"} color={C.blue} />
        </div>
      </Card>
      <Card style={{ marginTop: 12 }}><Label>Seu treino</Label>
        <div style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>{plan.split}</div>
        <div style={{ fontSize: 13, color: C.dim, marginBottom: 10 }}>{d.days}x por semana · nível {{ beg: "iniciante", inter: "intermediário", adv: "avançado" }[d.level]}</div>
        {(SPLIT_DAYS[d.days] || []).map((dia, i) => (
          <details key={i} style={{ borderTop: `1px solid ${C.line}`, padding: "8px 0" }}>
            <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 600, color: C.accent }}>{dia.day}</summary>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: C.dim, fontSize: 13, lineHeight: 1.7 }}>
              {dia.ex.map((e, j) => <li key={j}>{e}</li>)}
            </ul>
          </details>
        ))}
      </Card>
      <Card style={{ marginTop: 12 }}><Label>Como treinar para seu objetivo</Label>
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
      <Card style={{ marginTop: 12 }}><Label>Por que este treino?</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 12px" }}>A estrutura segue a evidência de hipertrofia. Toque pra ver as fontes.</p>
        <SourceItem claim="10-20 séries por grupo/semana" detail="Faixa de volume semanal mais sustentada pela evidência para hipertrofia em intermediários/avançados, com séries a 1-3 reps da falha." url="https://askvora.com/blog/resistance-training-meta-analysis-muscle-growth" source="Meta-análises (Schoenfeld)" />
        <SourceItem claim={`Cada músculo 2-3x/semana (split ${d.days}x)`} detail="Treinar cada grupo 2-3x por semana gera mais hipertrofia que 1x, com volume equiparado." url="https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2025.1536360/full" source="Frontiers in Sports (2025)" />
        {d.objective === "lose" && <SourceItem claim="Treino de força em déficit" detail="Treino resistido durante perda de peso direciona a perda para gordura e preserva massa magra." url="https://pmc.ncbi.nlm.nih.gov/articles/PMC12444289/" source="PMC" />}
        {d.meds.includes("trt") && <SourceItem claim="Ajuste para TRT" detail="Testosterona melhora recuperação, permitindo tolerar mais volume/frequência — com cautela." url="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11688172/" source="PMC/NCBI" />}
      </Card>
      <Card style={{ marginTop: 12 }}><Label>Por que esses números?</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 12px" }}>Cada decisão vem de evidência. Toque pra ver as fontes.</p>
        <SourceItem claim={`TDEE = ${plan.tdee} kcal`} detail="Fórmula Mifflin-St Jeor (1990), apontada por revisão sistemática como a mais precisa." url="https://reference.medscape.com/calculator/846/mifflin-st-jeor-equation" source="Medscape / QxMD" />
        <SourceItem claim={`Proteína = ${plan.protein}g`} detail="1,6-2,4 g/kg em déficit ajuda a preservar massa magra." url="https://www.boltpharmacy.co.uk/guide/calorie-deficit-macro-split" source="Bolt Pharmacy" />
        <SourceItem claim={`Gordura = ${plan.fat}g`} detail="Piso de ~0,5-0,8 g/kg para função hormonal e absorção de vitaminas." url="https://www.boltpharmacy.co.uk/guide/calorie-deficit-macro-split" source="Bolt Pharmacy" />
        {d.objective !== "maintain" && <SourceItem claim="Ritmo ≤ 1%/semana" detail="Perdas mais lentas preservam mais massa magra que perdas rápidas." url="https://pubmed.ncbi.nlm.nih.gov/21558571/" source="PubMed" />}
        {d.meds.includes("glp1") && <SourceItem claim="Ajuste para GLP-1" detail="Treino resistido + proteína alta preservam músculo durante perda com GLP-1." url="https://pmc.ncbi.nlm.nih.gov/articles/PMC12444289/" source="PMC" />}
      </Card>
      <button onClick={onNext} style={{ ...btn("primary"), marginTop: 20, padding: 15 }}>Ver meu cardápio →</button>
    </div>
  );
}

function MenuScreen({ d, plan }) {
  const { meals, warnings, need } = buildMenu(plan.protein, plan.carb, plan.fat, d.restrictions);
  const dayTot = meals.reduce((a, m) => ({ kcal: a.kcal + m.tot.kcal, p: a.p + m.tot.p, c: a.c + m.tot.c, f: a.f + m.tot.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  const dietLabel = need.includes("v") ? "vegano" : need.includes("vt") ? "vegetariano" : null;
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
            {m.items.length === 0 && <div style={{ fontSize: 13, color: C.dim, fontStyle: "italic" }}>Sem opção compatível — ajuste as restrições ou amplie o banco.</div>}
            {m.items.map((it, i) => { const food = FOODS[it.key]; return (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: i < m.items.length - 1 ? `1px solid ${C.line}` : "none" }}>
                <div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{food.label}</div><div style={{ fontSize: 11, color: C.dim }}>fonte: {food.src}</div></div>
                <div style={{ textAlign: "right", marginLeft: 10 }}>
                  <div style={{ fontWeight: 700, color: C.accent, fontSize: 14 }}>{it.free ? "à vontade" : it.unit ? `${it.qty} ${it.unit}` : `${it.grams}g`}</div>
                  {!it.free && <div style={{ fontSize: 11, color: C.dim }}>{Math.round(it.macros.p)}P · {Math.round(it.macros.c)}C · {Math.round(it.macros.f)}G</div>}
                </div>
              </div>
            ); })}
          </div>
        </Card>
      ))}
      <Card style={{ marginTop: 12 }}><Label>Total vs. meta</Label>
        <div style={{ marginTop: 12 }}>
          <CompareBar label="Calorias" got={dayTot.kcal} goal={plan.targetKcal} unit="" color={C.text} />
          <CompareBar label="Proteína" got={dayTot.p} goal={plan.protein} unit="g" color={C.accent} />
          <CompareBar label="Carbo" got={dayTot.c} goal={plan.carb} unit="g" color={C.warn} />
          <CompareBar label="Gordura" got={dayTot.f} goal={plan.fat} unit="g" color={C.blue} />
        </div>
        <div style={{ fontSize: 11, color: C.dim, marginTop: 12, lineHeight: 1.5, fontStyle: "italic" }}>Pequenas diferenças são normais — prioriza bater a proteína. Ajuste fino vem da balança.</div>
      </Card>
      <Card style={{ marginTop: 12 }}><Label>De onde vêm os números</Label>
        <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: "8px 0 10px" }}>Valores por 100g da Tabela TACO (NEPA/UNICAMP); proteína de soja via TBCA/USP. Industrializados usam dados de rótulo.</p>
        <a href="https://nepa.unicamp.br/categoria/taco/" target="_blank" rel="noreferrer" style={{ fontSize: 13, color: C.accent, textDecoration: "none", fontWeight: 600 }}>↗ TACO — NEPA/UNICAMP</a>
      </Card>
      <p style={{ textAlign: "center", color: C.dim, fontSize: 12, marginTop: 16 }}>(No app final, daqui você iria para o painel de acompanhamento diário.)</p>
    </div>
  );
}

// ===== componentes =====
function Screen({ title, sub, children }) {
  return <div className="fade"><h2 style={{ fontFamily: display, fontSize: 24, fontWeight: 700, margin: 0 }}>{title}</h2>{sub && <p style={{ color: C.dim, fontSize: 14, margin: "6px 0 20px" }}>{sub}</p>}<div style={{ display: "grid", gap: 18 }}>{children}</div></div>;
}
function Field({ label, children, flex }) { return <div style={{ flex: flex ? 1 : undefined }}><Label>{label}</Label><div style={{ marginTop: 8 }}>{children}</div></div>; }
const Label = ({ children }) => <div style={{ fontSize: 12, letterSpacing: .5, textTransform: "uppercase", color: C.dim, fontWeight: 600 }}>{children}</div>;
function Input({ value, onChange, placeholder }) { return <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ width: "100%", background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 11, padding: "13px 14px", fontSize: 15, outline: "none" }} />; }
function NumInput({ value, onChange, suffix, step = 1 }) {
  return <div style={{ display: "flex", alignItems: "center", background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 11, padding: "0 14px" }}>
    <input type="number" value={value} step={step} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} inputMode="decimal" style={{ flex: 1, background: "transparent", border: "none", color: C.text, padding: "13px 0", fontSize: 15, outline: "none", width: "100%" }} />
    {suffix && <span style={{ color: C.dim, fontSize: 13 }}>{suffix}</span>}
  </div>;
}
function Seg({ options, value, onChange }) {
  return <div style={{ display: "flex", gap: 6, background: C.panel2, padding: 4, borderRadius: 12 }}>{options.map(([k, l]) => <button key={k} onClick={() => onChange(k)} style={{ flex: 1, padding: "11px 4px", borderRadius: 9, border: "none", background: value === k ? C.accent : "transparent", color: value === k ? "#06251a" : C.dim, fontWeight: 600, fontSize: 13, cursor: "pointer" }}>{l}</button>)}</div>;
}
function Pick({ active, onClick, title, sub, big, check }) {
  return <button onClick={onClick} style={{ textAlign: "left", background: active ? C.accent + "14" : C.panel, border: `1px solid ${active ? C.accent : C.line}`, borderRadius: 12, padding: big ? "16px" : "13px 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}>
    {check && <span style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${active ? C.accent : C.dim}`, background: active ? C.accent : "transparent", color: "#06251a", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0 }}>{active ? "✓" : ""}</span>}
    <div><div style={{ color: active ? C.accent : C.text, fontWeight: 600, fontSize: big ? 16 : 14 }}>{title}</div>{sub && <div style={{ color: C.dim, fontSize: 12, marginTop: 2 }}>{sub}</div>}</div>
  </button>;
}
const Card = ({ children, style }) => <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16, ...style }}>{children}</div>;
function Info({ children, warn }) { return <div style={{ background: warn ? "#2a1f14" : C.panel, border: `1px solid ${warn ? C.warn : C.line}`, borderRadius: 12, padding: 14, fontSize: 13, color: warn ? "#f3e3c0" : C.dim, lineHeight: 1.6 }}>{children}</div>; }
function SumRow({ label, value }) { return <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: `1px solid ${C.line}` }}><span style={{ color: C.dim, fontSize: 14 }}>{label}</span><b style={{ fontSize: 14 }}>{value}</b></div>; }
function RowKV({ k, v, accent, danger }) { return <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 14 }}><span style={{ color: C.dim }}>{k}</span><b style={{ color: danger ? C.danger : accent ? C.accent : C.text }}>{v}</b></div>; }
function Macro({ label, value, color }) { return <div><div style={{ fontFamily: display, fontSize: 20, fontWeight: 700, color }}>{value}</div><div style={{ fontSize: 11, color: C.dim, marginTop: 2 }}>{label}</div></div>; }
function EditRow({ label, value, onChange }) { return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}><span style={{ fontSize: 13, color: C.dim }}>{label}</span><input type="number" value={value} onChange={(e) => onChange(parseInt(e.target.value) || 0)} style={{ width: 90, background: C.panel2, border: `1px solid ${C.line}`, color: C.text, borderRadius: 8, padding: "8px 10px", fontSize: 14, outline: "none", textAlign: "right" }} /></div>; }
function SourceItem({ claim, detail, url, source }) {
  const [open, setOpen] = useState(false);
  return <div style={{ borderTop: `1px solid ${C.line}`, padding: "10px 0" }}>
    <button onClick={() => setOpen(!open)} style={{ width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", padding: 0, textAlign: "left" }}>
      <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{claim}</span><span style={{ color: C.dim, fontSize: 12, marginLeft: 8 }}>{open ? "−" : "+"}</span>
    </button>
    {open && <div style={{ marginTop: 8 }}><p style={{ fontSize: 12, color: C.dim, lineHeight: 1.5, margin: "0 0 8px" }}>{detail}</p><a href={url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.accent, textDecoration: "none", fontWeight: 600 }}>↗ {source}</a></div>}
  </div>;
}
function CompareBar({ label, got, goal, unit, color }) {
  const pct = goal > 0 ? Math.min(120, (got / goal) * 100) : 0; const diff = Math.round(got - goal);
  return <div style={{ marginBottom: 12 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
      <span style={{ color: C.dim }}>{label}</span>
      <span style={{ fontWeight: 600 }}>{Math.round(got)}{unit} <span style={{ color: C.dim }}>/ {goal}{unit}</span><span style={{ color: Math.abs(diff) <= goal * 0.08 ? C.accent : C.warn, marginLeft: 6, fontSize: 12 }}>{diff >= 0 ? "+" : ""}{diff}</span></span>
    </div>
    <div style={{ height: 7, background: C.panel2, borderRadius: 5, overflow: "hidden" }}><div style={{ width: pct + "%", height: "100%", background: color, borderRadius: 5, transition: "width .3s" }} /></div>
  </div>;
}
function btn(kind) {
  const base = { border: "none", borderRadius: 12, fontWeight: 700, fontSize: 15, cursor: "pointer", padding: "13px" };
  if (kind === "primary") return { ...base, background: C.accent, color: "#06251a" };
  if (kind === "ghost") return { ...base, background: C.panel2, color: C.text };
  return base;
}
