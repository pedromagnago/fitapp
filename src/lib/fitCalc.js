// ============================================================
// MOTOR DE CÁLCULO — Mifflin-St Jeor (1990), validada
// Fonte: https://reference.medscape.com/calculator/846/mifflin-st-jeor-equation
// ============================================================

export const ACTIVITY = {
  sed:   { label: "Sedentário",  sub: "trabalho parado, pouco exercício", f: 1.2   },
  light: { label: "Leve",        sub: "exercício leve 1-3x/sem",          f: 1.375 },
  mod:   { label: "Moderado",    sub: "exercício 3-5x/sem",               f: 1.55  },
  high:  { label: "Alto",        sub: "exercício intenso 6-7x/sem",       f: 1.725 },
};

// Prescrição por objetivo (mapa de objetivos v0.2, fundamentado em evidência)
export const OBJECTIVE_RX = {
  lose: {
    proteinPerKg: 2.0, fatPerKg: 0.6,
    compoundReps: "5-8", isoReps: "10-15",
    emphasis: "Manter força com compostos pesados + volume moderado. Cardio como ferramenta de déficit.",
    metric: "peso na média semanal deve cair",
    cardio: "moderado",
  },
  gain: {
    proteinPerKg: 1.8, fatPerKg: 0.7,
    compoundReps: "6-12", isoReps: "8-15",
    emphasis: "Maximizar volume na faixa 6-12, progressão de carga. Cardio mínimo para não competir com a recuperação.",
    metric: "peso deve subir 0,25-0,5%/semana",
    cardio: "mínimo",
  },
  recomp: {
    proteinPerKg: 2.2, fatPerKg: 0.6,
    compoundReps: "6-12", isoReps: "10-15",
    emphasis: "Estímulo máximo (igual hipertrofia); a dieta segura o resto. Proteína muito alta é o pilar.",
    metric: "composição corporal (NÃO o peso — a balança pode ficar parada e ser sucesso)",
    cardio: "leve",
  },
  maintain: {
    proteinPerKg: 1.8, fatPerKg: 0.7,
    compoundReps: "5-10", isoReps: "8-15",
    emphasis: "Volume de manutenção; pode incluir blocos de força.",
    metric: "estabilidade de peso e performance",
    cardio: "a gosto",
  },
};

export function calcBMR({ sex, kg, cm, age }) {
  const base = 10 * kg + 6.25 * cm - 5 * age;
  return sex === "f" ? base - 161 : base + 5;
}

export function buildPlan(d) {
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
    const wanted = Math.round((perWeek * 7700) / 7);
    targetKcal = tdee + Math.min(500, Math.max(250, wanted > 0 ? wanted : 300));
  } else if (d.objective === "recomp") {
    targetKcal = tdee - 100;
  } else {
    targetKcal = tdee + Math.round((perWeek * 7700) / 7);
  }

  const minKcal = d.sex === "f" ? 1200 : 1500;
  const safePace = d.objective === "gain" ? pctPerWeek <= 0.5 : pctPerWeek <= 1.0;
  const tooLow = targetKcal < minKcal;
  const bmi = d.kg / Math.pow(d.cm / 100, 2);
  const targetBmi = d.targetKg / Math.pow(d.cm / 100, 2);
  const dangerousLowBmi = targetBmi < 18.5;
  if (tooLow) targetKcal = minKcal;

  // ALAVANCA 2 — proteína por objetivo; gordura piso; carbo recebe o resto
  let protein = Math.round(d.targetKg * rx.proteinPerKg);
  const proteinCapKcal = targetKcal * 0.45;
  if (protein * 4 > proteinCapKcal) protein = Math.round(proteinCapKcal / 4);
  let fat = Math.round(d.kg * rx.fatPerKg);
  const fatCapKcal = targetKcal * 0.35;
  if (fat * 9 > fatCapKcal) fat = Math.round(fatCapKcal / 9);
  const carb = Math.round(Math.max(0, targetKcal - protein * 4 - fat * 9) / 4);

  const splitMap = {
    3: "Full Body 3x",
    4: "Upper / Lower (2x cada)",
    5: "Push / Pull / Legs + Upper / Lower",
    6: "Push / Pull / Legs (2x)",
  };
  const split = splitMap[d.days] || "Full Body";

  return {
    bmr: Math.round(bmr), tdee, targetKcal, protein, fat, carb,
    perWeek, pctPerWeek, safePace, tooLow, bmi, targetBmi, dangerousLowBmi, split, deltaKg,
    rx,
    horizonWeeks: Math.abs(deltaKg) > 0 && Math.abs(perWeek) > 0
      ? Math.ceil(Math.abs(deltaKg) / Math.min(Math.abs(perWeek), d.kg * 0.01))
      : 0,
  };
}

// Estrutura de dias por nº de treinos/semana com exercícios reais
export const SPLIT_DAYS = {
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
    { day: "Push",  ex: ["Supino inclinado 4×8-12", "Desenvolvimento 3×10-12", "Crucifixo 3×12-15", "Elevação lateral 4×12-20", "Tríceps 3×10-15"] },
    { day: "Pull",  ex: ["Barra/Puxada 4×8-12", "Remada cavalinho 3×10-12", "Remada baixa 3×10-12", "Crucifixo invertido 3×15-20", "Rosca 3×10-15"] },
    { day: "Legs",  ex: ["Agachamento 4×8-12", "RDL 3×10-12", "Extensora 3×12-15", "Flexora 3×12-15", "Panturrilha 4×15-20"] },
    { day: "Upper", ex: ["Supino reto 4×5-8", "Remada curvada 4×6-8", "Desenvolvimento militar 3×6-10", "Puxada 3×8-12", "Rosca/Tríceps 3×10-15"] },
    { day: "Lower", ex: ["Agachamento livre 4×5-8", "Terra romeno 3×6-10", "Leg press 3×10-12", "Flexora 3×10-15", "Panturrilha 4×12-15"] },
  ],
  6: [
    { day: "Push A", ex: ["Supino reto 4×6-8",     "Desenvolvimento 3×8-12",  "Crucifixo 3×12",        "Elevação lateral 4×15",  "Tríceps 3×12"] },
    { day: "Pull A", ex: ["Barra 4×8-12",           "Remada curvada 4×6-8",    "Crucifixo invertido 3×15", "Rosca 3×10-15",        "Encolhimento 3×12"] },
    { day: "Legs A", ex: ["Agachamento 4×6-8",      "RDL 3×8-10",              "Leg press 3×12",         "Flexora 3×12",           "Panturrilha 4×15"] },
    { day: "Push B", ex: ["Supino inclinado 4×8-12","Desenvolvimento halter 3×10","Crossover 3×15",      "Elevação lateral 4×20",  "Tríceps 3×15"] },
    { day: "Pull B", ex: ["Puxada 4×10-12",         "Remada baixa 4×10-12",    "Crucifixo invertido 3×20","Rosca scott 3×12",     "Rosca martelo 3×12"] },
    { day: "Legs B", ex: ["Hack 4×10-12",           "Stiff 3×10-12",           "Extensora 3×15",         "Flexora 3×15",           "Panturrilha 4×20"] },
  ],
};

// ============================================================
// BANCO DE ALIMENTOS — TACO 4ª ed. (NEPA/UNICAMP) + TBCA/rótulos
// tags diet[]: v=vegano · vt=vegetariano · lf=sem lactose · gf=sem glúten
// ============================================================
export const FOODS = {
  frango:     { label: "Frango grelhado (peito s/ pele)",       kcal: 159, p: 32.0, c: 0,    f: 2.5,  src: "TACO",      group: "prot", diet: ["lf","gf"] },
  tilapia:    { label: "Tilápia/pescada grelhada",              kcal: 96,  p: 20.5, c: 0,    f: 1.3,  src: "TACO",      group: "prot", diet: ["lf","gf"] },
  ovo:        { label: "Ovo de galinha cozido",                 kcal: 146, p: 13.3, c: 0.6,  f: 9.5,  src: "TACO",      group: "prot", diet: ["vt","lf","gf"] },
  iogurte:    { label: "Iogurte grego natural",                 kcal: 97,  p: 9.0,  c: 4.0,  f: 5.0,  src: "rótulo",    group: "prot", diet: ["vt","gf"] },
  whey:       { label: "Whey protein (scoop ~30g)",             kcal: 120, p: 24.0, c: 3.0,  f: 1.5,  src: "rótulo",    group: "prot", unit: "scoop", gramsPerUnit: 30, diet: ["vt","gf"] },
  pts:        { label: "Proteína texturizada de soja (seca)",   kcal: 326, p: 51.0, c: 20.0, f: 1.0,  src: "TBCA/USP",  group: "prot", diet: ["v","vt","lf"] },
  tofu:       { label: "Tofu (queijo de soja)",                 kcal: 64,  p: 6.6,  c: 2.1,  f: 4.0,  src: "TACO",      group: "prot", diet: ["v","vt","lf","gf"] },
  graobico:   { label: "Grão-de-bico cozido",                   kcal: 121, p: 8.4,  c: 18.0, f: 2.1,  src: "TACO",      group: "prot", diet: ["v","vt","lf","gf"] },
  lentilha:   { label: "Lentilha cozida",                       kcal: 93,  p: 6.3,  c: 16.3, f: 0.5,  src: "TACO",      group: "prot", diet: ["v","vt","lf","gf"] },
  proteinaVeg:{ label: "Proteína vegetal em pó (scoop ~30g)",   kcal: 110, p: 22.0, c: 4.0,  f: 1.5,  src: "rótulo",    group: "prot", unit: "scoop", gramsPerUnit: 30, diet: ["v","vt","lf","gf"] },
  arroz:      { label: "Arroz branco cozido",                   kcal: 128, p: 2.5,  c: 28.1, f: 0.2,  src: "TACO",      group: "carb", diet: ["v","vt","lf","gf"] },
  batataDoce: { label: "Batata-doce cozida",                    kcal: 77,  p: 0.6,  c: 18.4, f: 0.1,  src: "TACO",      group: "carb", diet: ["v","vt","lf","gf"] },
  pao:        { label: "Pão integral (fatia ~25g)",             kcal: 253, p: 9.4,  c: 49.9, f: 3.7,  src: "TACO",      group: "carb", unit: "fatia", gramsPerUnit: 25, diet: ["v","vt","lf"] },
  banana:     { label: "Banana (unid ~100g)",                   kcal: 92,  p: 1.4,  c: 23.8, f: 0.1,  src: "TACO",      group: "carb", unit: "unid", gramsPerUnit: 100, diet: ["v","vt","lf","gf"] },
  aveia:      { label: "Aveia em flocos",                       kcal: 394, p: 13.9, c: 66.6, f: 8.5,  src: "TACO",      group: "carb", diet: ["v","vt","lf"] },
  azeite:     { label: "Azeite (csopa ~8g)",                    kcal: 884, p: 0,    c: 0,    f: 100,  src: "TACO",      group: "fat",  unit: "csopa", gramsPerUnit: 8, diet: ["v","vt","lf","gf"] },
  pastaAmend: { label: "Pasta de amendoim (csopa ~16g)",        kcal: 588, p: 25,   c: 20,   f: 50,   src: "rótulo",    group: "fat",  unit: "csopa", gramsPerUnit: 16, diet: ["v","vt","lf","gf"], allergen: "amendoim" },
  castanha:   { label: "Castanha-do-pará",                      kcal: 643, p: 14.5, c: 15.1, f: 63.5, src: "TACO",      group: "fat",  diet: ["v","vt","lf","gf"], allergen: "castanha" },
  salada:     { label: "Salada/legumes à vontade",              kcal: 20,  p: 1.5,  c: 3.5,  f: 0.2,  src: "TACO",      group: "veg",  diet: ["v","vt","lf","gf"] },
};

const ROLE_CANDIDATES = {
  cafe:   { prot: ["ovo","iogurte","tofu","proteinaVeg"],             carb: ["pao","aveia","banana"],        fat: null },
  almoco: { prot: ["frango","tilapia","pts","graobico"],              carb: ["arroz","batataDoce"],           fat: ["azeite"], veg: "salada" },
  lanche: { prot: ["whey","proteinaVeg","iogurte"],                   carb: ["banana","aveia"],               fat: ["pastaAmend","castanha"] },
  jantar: { prot: ["tilapia","frango","tofu","lentilha"],             carb: ["batataDoce","arroz"],            fat: ["azeite"], veg: "salada" },
};

const MEAL_SPLIT = [
  { id: "cafe",   label: "Café da manhã",      pPct: 0.22, cPct: 0.20, fPct: 0.25 },
  { id: "almoco", label: "Almoço / pós-treino", pPct: 0.30, cPct: 0.35, fPct: 0.25 },
  { id: "lanche", label: "Lanche da tarde",    pPct: 0.23, cPct: 0.20, fPct: 0.20 },
  { id: "jantar", label: "Jantar",             pPct: 0.25, cPct: 0.25, fPct: 0.30 },
];

export function parseRestrictions(text) {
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
  return null;
}

function gramsFor(k, target, macro) {
  const f = FOODS[k];
  if (!f || !f[macro]) return 0;
  return (target / f[macro]) * 100;
}

function portion(k, g) {
  const f = FOODS[k];
  if (f.unit) return { qty: Math.max(1, Math.round(g / f.gramsPerUnit)), unit: f.unit };
  return { grams: Math.round(g / 5) * 5 };
}

function macrosOf(k, g) {
  const f = FOODS[k];
  const x = g / 100;
  return { kcal: f.kcal * x, p: f.p * x, c: f.c * x, f: f.f * x };
}

export function buildMenu(protein, carb, fat, restrictions) {
  const { need, avoid } = parseRestrictions(restrictions);
  const warnings = [];
  const meals = MEAL_SPLIT.map((m) => {
    const roles = ROLE_CANDIDATES[m.id];
    const items = [];

    const protKey = pickFood(roles.prot, need, avoid);
    if (protKey) {
      const g = gramsFor(protKey, protein * m.pPct, "p");
      items.push({ key: protKey, ...portion(protKey, g), macros: macrosOf(protKey, g) });
    } else {
      warnings.push(`${m.label}: sem fonte de proteína compatível no banco atual.`);
    }

    const carbKey = pickFood(roles.carb, need, avoid);
    if (carbKey) {
      const g = gramsFor(carbKey, carb * m.cPct, "c");
      items.push({ key: carbKey, ...portion(carbKey, g), macros: macrosOf(carbKey, g) });
    }

    if (roles.fat) {
      const fatKey = pickFood(roles.fat, need, avoid);
      if (fatKey) {
        const fromOthers = items.reduce((s, it) => s + it.macros.f, 0);
        const nd = Math.max(0, fat * m.fPct - fromOthers);
        if (nd > 1) {
          const g = gramsFor(fatKey, nd, "f");
          items.push({ key: fatKey, ...portion(fatKey, g), macros: macrosOf(fatKey, g) });
        }
      }
    }

    if (roles.veg) {
      const vegKey = pickFood([roles.veg], need, avoid);
      if (vegKey) items.push({ key: vegKey, free: true, macros: macrosOf(vegKey, 100) });
    }

    const tot = items.reduce(
      (a, it) => ({ kcal: a.kcal + it.macros.kcal, p: a.p + it.macros.p, c: a.c + it.macros.c, f: a.f + it.macros.f }),
      { kcal: 0, p: 0, c: 0, f: 0 }
    );
    return { ...m, items, tot };
  });

  return { meals, warnings, need, avoid };
}
