import recipesCsv from './data/recipes.csv?raw'

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const

export type Diet = 'Vegetarian' | 'Vegan' | 'Pescatarian' | 'No restrictions'
export type Resource = 'oven' | 'burner' | 'blender' | 'none'
export type Goal =
  | 'Balanced meals'
  | 'More protein'
  | 'More vegetables'
  | 'Lighter meals'
  | 'Batch cooking'
  | 'More variety'
  | 'Stay on budget'
  | 'Quick weekdays'
  | 'Reduce waste'

export interface Slot {
  id: string
  day: number
  meal: number
  planned: boolean
  canCook: boolean
  servings: number
  minutes: number
}

export interface Equipment {
  burners: number
  smallPots: number
  largePots: number
  smallPans: number
  largePans: number
  oven: boolean
  ovenCapacity: number
  microwave: boolean
  blender: boolean
  thermomix: boolean
}

export type Containers = Record<1 | 2 | 3 | 4, number>

export interface Settings {
  household: number
  variety: number
  budget: number
  strictBudget: boolean
  diet: Diet
  nutritionGoals: Goal[]
  lifestyleGoals: Goal[]
  calendar: Slot[]
  equipment: Equipment
  containers: Containers
  /** A user-selected recipe for a particular meal slot. */
  recipeOverrides: Record<string, string>
}

export interface Ingredient {
  name: string
  perServing: number
  unit: 'g' | 'ml' | 'unit'
  aisle: 'Produce' | 'Pantry' | 'Dairy'
}

export interface Recipe {
  id: string
  name: string
  emoji: string
  color: string
  active: number
  passive: number
  baseYield: number
  maxScale: number
  cost: number
  fridgeDays: number
  freezerSafe: boolean
  resource: Resource
  diets: Diet[]
  goals: Goal[]
  macros?: Macros
  ingredients: Ingredient[]
}

export interface Macros {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface Assignment {
  slotId: string
  day: number
  meal: number
  servings: number
  recipeId: string
  storage: 'fresh' | 'fridge' | 'freezer'
  sessionId: string | null
}

export interface Run {
  id: string
  recipeId: string
  servings: number
  active: number
  passive: number
  resource: Resource
}

export interface Session {
  slotId: string
  day: number
  meal: number
  available: number
  elapsed: number
  active: number
  runs: Run[]
}

export interface Check {
  id: string
  label: string
  status: 'pass' | 'adjusted' | 'fail'
  summary: string
  detail: string
}

export interface ShoppingItem {
  name: string
  quantity: number
  unit: Ingredient['unit']
  aisle: Ingredient['aisle']
}

export interface Plan {
  status: 'feasible' | 'adjusted' | 'infeasible'
  checks: Check[]
  adjustments: string[]
  recipes: Recipe[]
  assignments: Assignment[]
  sessions: Session[]
  shopping: ShoppingItem[]
  totalServings: number
  totalCost: number
  activeMinutes: number
  peakContainers: Containers
  macros: Macros
}

const ALL_DIETS: Diet[] = ['Vegetarian', 'Vegan', 'Pescatarian', 'No restrictions']
const VEGETARIAN_DIETS: Diet[] = ['Vegetarian', 'Pescatarian', 'No restrictions']

const FALLBACK_RECIPES: Recipe[] = [
  {
    id: 'curry',
    name: 'Chickpea vegetable curry',
    emoji: '🍛',
    color: '#d97745',
    active: 20,
    passive: 35,
    baseYield: 4,
    maxScale: 3,
    cost: 3.1,
    fridgeDays: 4,
    freezerSafe: true,
    resource: 'burner',
    diets: ALL_DIETS,
    goals: ['Balanced meals', 'More protein', 'More vegetables', 'Batch cooking', 'Stay on budget'],
    ingredients: [
      { name: 'Chickpeas', perServing: 120, unit: 'g', aisle: 'Pantry' },
      { name: 'Mixed vegetables', perServing: 180, unit: 'g', aisle: 'Produce' },
      { name: 'Coconut milk', perServing: 90, unit: 'ml', aisle: 'Pantry' },
      { name: 'Rice', perServing: 75, unit: 'g', aisle: 'Pantry' },
    ],
  },
  {
    id: 'bolognese',
    name: 'Slow lentil bolognese',
    emoji: '🍝',
    color: '#b94b3d',
    active: 22,
    passive: 45,
    baseYield: 6,
    maxScale: 2,
    cost: 2.8,
    fridgeDays: 4,
    freezerSafe: true,
    resource: 'burner',
    diets: ALL_DIETS,
    goals: ['Balanced meals', 'More protein', 'More vegetables', 'Batch cooking', 'Stay on budget', 'Reduce waste'],
    ingredients: [
      { name: 'Brown lentils', perServing: 80, unit: 'g', aisle: 'Pantry' },
      { name: 'Crushed tomatoes', perServing: 150, unit: 'g', aisle: 'Pantry' },
      { name: 'Mirepoix vegetables', perServing: 140, unit: 'g', aisle: 'Produce' },
      { name: 'Whole-wheat pasta', perServing: 90, unit: 'g', aisle: 'Pantry' },
    ],
  },
  {
    id: 'sheetpan',
    name: 'Mediterranean sheet-pan bowls',
    emoji: '🥙',
    color: '#d3a53b',
    active: 18,
    passive: 35,
    baseYield: 6,
    maxScale: 2,
    cost: 3.6,
    fridgeDays: 4,
    freezerSafe: true,
    resource: 'oven',
    diets: ALL_DIETS,
    goals: ['Balanced meals', 'More vegetables', 'Lighter meals', 'Batch cooking', 'Quick weekdays', 'Reduce waste'],
    ingredients: [
      { name: 'Mediterranean vegetables', perServing: 220, unit: 'g', aisle: 'Produce' },
      { name: 'Chickpeas', perServing: 90, unit: 'g', aisle: 'Pantry' },
      { name: 'Couscous', perServing: 70, unit: 'g', aisle: 'Pantry' },
      { name: 'Tahini', perServing: 20, unit: 'g', aisle: 'Pantry' },
    ],
  },
  {
    id: 'sweetpotato',
    name: 'Sweet potato & black bean bowls',
    emoji: '🍠',
    color: '#e18b45',
    active: 20,
    passive: 40,
    baseYield: 4,
    maxScale: 3,
    cost: 3.35,
    fridgeDays: 4,
    freezerSafe: true,
    resource: 'oven',
    diets: VEGETARIAN_DIETS,
    goals: ['Balanced meals', 'More protein', 'More vegetables', 'Batch cooking', 'Stay on budget'],
    ingredients: [
      { name: 'Sweet potatoes', perServing: 220, unit: 'g', aisle: 'Produce' },
      { name: 'Black beans', perServing: 110, unit: 'g', aisle: 'Pantry' },
      { name: 'Cabbage', perServing: 90, unit: 'g', aisle: 'Produce' },
      { name: 'Greek yogurt', perServing: 45, unit: 'g', aisle: 'Dairy' },
    ],
  },
  {
    id: 'ratatouille',
    name: 'Ratatouille & lemon couscous',
    emoji: '🍅',
    color: '#a95843',
    active: 20,
    passive: 50,
    baseYield: 6,
    maxScale: 2,
    cost: 3,
    fridgeDays: 5,
    freezerSafe: true,
    resource: 'burner',
    diets: ALL_DIETS,
    goals: ['More vegetables', 'Lighter meals', 'Batch cooking', 'Stay on budget', 'Reduce waste'],
    ingredients: [
      { name: 'Eggplant', perServing: 100, unit: 'g', aisle: 'Produce' },
      { name: 'Zucchini', perServing: 100, unit: 'g', aisle: 'Produce' },
      { name: 'Tomatoes', perServing: 160, unit: 'g', aisle: 'Produce' },
      { name: 'Couscous', perServing: 75, unit: 'g', aisle: 'Pantry' },
    ],
  },
  {
    id: 'quinoa',
    name: 'Warm quinoa vegetable salad',
    emoji: '🥗',
    color: '#78955b',
    active: 22,
    passive: 30,
    baseYield: 4,
    maxScale: 2,
    cost: 4.15,
    fridgeDays: 3,
    freezerSafe: false,
    resource: 'oven',
    diets: ALL_DIETS,
    goals: ['Balanced meals', 'More protein', 'More vegetables', 'Lighter meals', 'Quick weekdays'],
    ingredients: [
      { name: 'Quinoa', perServing: 75, unit: 'g', aisle: 'Pantry' },
      { name: 'Roasting vegetables', perServing: 220, unit: 'g', aisle: 'Produce' },
      { name: 'Pumpkin seeds', perServing: 20, unit: 'g', aisle: 'Pantry' },
      { name: 'Fresh herbs', perServing: 15, unit: 'g', aisle: 'Produce' },
    ],
  },
  {
    id: 'cannelloni',
    name: 'Spinach ricotta cannelloni',
    emoji: '🧀',
    color: '#a96655',
    active: 32,
    passive: 40,
    baseYield: 6,
    maxScale: 2,
    cost: 4.45,
    fridgeDays: 3,
    freezerSafe: true,
    resource: 'oven',
    diets: VEGETARIAN_DIETS,
    goals: ['Balanced meals', 'More protein', 'Batch cooking', 'Reduce waste'],
    ingredients: [
      { name: 'Cannelloni', perServing: 90, unit: 'g', aisle: 'Pantry' },
      { name: 'Ricotta', perServing: 100, unit: 'g', aisle: 'Dairy' },
      { name: 'Spinach', perServing: 100, unit: 'g', aisle: 'Produce' },
      { name: 'Tomato sauce', perServing: 130, unit: 'g', aisle: 'Pantry' },
    ],
  },
  {
    id: 'mushroom',
    name: 'Mushroom & burrata pasta',
    emoji: '🍄',
    color: '#88745c',
    active: 22,
    passive: 20,
    baseYield: 4,
    maxScale: 2,
    cost: 4.7,
    fridgeDays: 3,
    freezerSafe: false,
    resource: 'burner',
    diets: VEGETARIAN_DIETS,
    goals: ['Balanced meals', 'More vegetables', 'Quick weekdays'],
    ingredients: [
      { name: 'Mushrooms', perServing: 180, unit: 'g', aisle: 'Produce' },
      { name: 'Short pasta', perServing: 95, unit: 'g', aisle: 'Pantry' },
      { name: 'Burrata', perServing: 55, unit: 'g', aisle: 'Dairy' },
      { name: 'Baby spinach', perServing: 55, unit: 'g', aisle: 'Produce' },
    ],
  },
  {
    id: 'soup',
    name: 'Butternut soup & crunchy chickpeas',
    emoji: '🥣',
    color: '#d18d35',
    active: 18,
    passive: 35,
    baseYield: 6,
    maxScale: 2,
    cost: 2.75,
    fridgeDays: 4,
    freezerSafe: true,
    resource: 'blender',
    diets: VEGETARIAN_DIETS,
    goals: ['More vegetables', 'Lighter meals', 'Batch cooking', 'Stay on budget', 'Quick weekdays'],
    ingredients: [
      { name: 'Butternut squash', perServing: 260, unit: 'g', aisle: 'Produce' },
      { name: 'Vegetable stock', perServing: 180, unit: 'ml', aisle: 'Pantry' },
      { name: 'Chickpeas', perServing: 70, unit: 'g', aisle: 'Pantry' },
      { name: 'Greek yogurt', perServing: 30, unit: 'g', aisle: 'Dairy' },
    ],
  },
  {
    id: 'greek',
    name: 'Greek chickpea herb salad',
    emoji: '🥒',
    color: '#4f8c79',
    active: 18,
    passive: 0,
    baseYield: 4,
    maxScale: 3,
    cost: 3.45,
    fridgeDays: 3,
    freezerSafe: false,
    resource: 'none',
    diets: VEGETARIAN_DIETS,
    goals: ['More protein', 'More vegetables', 'Lighter meals', 'Quick weekdays', 'Stay on budget'],
    ingredients: [
      { name: 'Chickpeas', perServing: 125, unit: 'g', aisle: 'Pantry' },
      { name: 'Cucumber', perServing: 100, unit: 'g', aisle: 'Produce' },
      { name: 'Tomatoes', perServing: 100, unit: 'g', aisle: 'Produce' },
      { name: 'Feta', perServing: 45, unit: 'g', aisle: 'Dairy' },
    ],
  },
]

/**
 * The recipe catalogue is deliberately data-first.  Edit `src/data/recipes.csv`
 * in GitHub to add or amend recipes; the UI and planner read the same data.
 * Pipes are used inside fields so ordinary recipe names remain easy to edit.
 */
function parseRecipes(csv: string): Recipe[] {
  const [header, ...rows] = csv.trim().split(/\r?\n/)
  const columns = header.split(',')
  return rows.map((row) => {
    const values = row.split(',')
    const item = Object.fromEntries(columns.map((column, index) => [column, values[index] ?? '']))
    const ingredients = item.ingredients.split('|').map((ingredient) => {
      const [name, quantity, unit, aisle] = ingredient.split(':')
      return { name, perServing: Number(quantity), unit: unit as Ingredient['unit'], aisle: aisle as Ingredient['aisle'] }
    })
    return {
      id: item.id,
      name: item.name,
      emoji: item.emoji,
      color: item.color,
      active: Number(item.active),
      passive: Number(item.passive),
      baseYield: Number(item.baseYield),
      maxScale: Number(item.maxScale),
      cost: Number(item.cost),
      fridgeDays: Number(item.fridgeDays),
      freezerSafe: item.freezerSafe === 'true',
      resource: item.resource as Resource,
      diets: item.diets.split('|') as Diet[],
      goals: item.goals.split('|') as Goal[],
      macros: { calories: Number(item.calories), protein: Number(item.protein), carbs: Number(item.carbs), fat: Number(item.fat) },
      ingredients,
    }
  })
}

export const RECIPES = parseRecipes(recipesCsv)
// Keep the former inline catalogue available only as a migration reference while
// the application itself exclusively reads the CSV above.
void FALLBACK_RECIPES

export const NUTRITION_GOALS: Goal[] = ['Balanced meals', 'More protein', 'More vegetables', 'Lighter meals']
export const LIFESTYLE_GOALS: Goal[] = ['Batch cooking', 'More variety', 'Stay on budget', 'Quick weekdays', 'Reduce waste']
// These are deliberate guardrails for the first version of the planner. They
// prevent a plan that looks affordable or quick on paper but is impossible to fulfil.
export const MINUTES_PER_SERVING = 15
export const MINIMUM_BUDGET_PER_SERVING = 3

export function makeCalendar(household = 2): Slot[] {
  return DAYS.flatMap((_, day) =>
    MEALS.map((_, meal) => ({
      id: `${day}-${meal}`,
      day,
      meal,
      planned: meal > 0,
      canCook: (day === 0 || day === 3) && meal === 0,
      servings: household,
      minutes: day === 0 && meal === 0 ? 240 : day === 3 && meal === 0 ? 180 : 0,
    })),
  )
}

export const DEFAULT_SETTINGS: Settings = {
  household: 2,
  variety: 4,
  budget: 110,
  strictBudget: false,
  diet: 'Vegetarian',
  nutritionGoals: ['Balanced meals', 'More vegetables'],
  lifestyleGoals: ['Batch cooking', 'Quick weekdays', 'Reduce waste'],
  calendar: makeCalendar(2),
  equipment: {
    burners: 4,
    smallPots: 1,
    largePots: 1,
    smallPans: 1,
    largePans: 1,
    oven: true,
    ovenCapacity: 8,
    microwave: true,
    blender: true,
    thermomix: true,
  },
  containers: { 1: 2, 2: 4, 3: 2, 4: 3 },
  recipeOverrides: {},
}

const order = (slot: Pick<Slot, 'day' | 'meal'>) => slot.day * 3 + slot.meal

export function stovetopCapacity(equipment: Equipment) {
  const vessels = [
    ...Array(equipment.smallPots).fill(4),
    ...Array(equipment.largePots).fill(8),
    ...Array(equipment.smallPans).fill(2),
    ...Array(equipment.largePans).fill(4),
  ].sort((a, b) => b - a)
  const activeVessels = vessels.slice(0, Math.max(0, equipment.burners))
  return {
    vesselCount: vessels.length,
    parallelTasks: activeVessels.length,
    largestRun: activeVessels[0] ?? 0,
    parallelServings: activeVessels.reduce((sum, capacity) => sum + capacity, 0),
  }
}

function hasEquipment(recipe: Recipe, equipment: Equipment) {
  if (recipe.resource === 'oven') return equipment.oven && equipment.ovenCapacity > 0
  if (recipe.resource === 'burner') return stovetopCapacity(equipment).largestRun > 0
  if (recipe.resource === 'blender') return equipment.blender || equipment.thermomix
  return true
}

export function eligibleRecipes(settings: Pick<Settings, 'diet' | 'equipment'>) {
  return RECIPES.filter((recipe) => recipe.diets.includes(settings.diet) && hasEquipment(recipe, settings.equipment))
}

function capacity(recipe: Recipe, equipment: Equipment) {
  let result = recipe.baseYield * recipe.maxScale
  if (recipe.resource === 'oven') result = Math.min(result, equipment.ovenCapacity)
  if (recipe.resource === 'burner') result = Math.min(result, stovetopCapacity(equipment).largestRun)
  if (recipe.resource === 'blender') result = Math.min(result, 8)
  return Math.max(1, Math.floor(result))
}

function elapsed(runs: Run[], equipment: Equipment) {
  let cookFree = 0
  const resources: Record<Resource, number[]> = {
    oven: [0],
    burner: Array.from({ length: Math.max(1, stovetopCapacity(equipment).parallelTasks) }, () => 0),
    blender: [0],
    none: [0],
  }
  for (const run of [...runs].sort((a, b) => b.passive - a.passive)) {
    const prepEnd = cookFree + run.active
    cookFree = prepEnd
    if (run.passive === 0 || run.resource === 'none') continue
    const track = resources[run.resource]
    const unit = track.indexOf(Math.min(...track))
    track[unit] = Math.max(prepEnd, track[unit]) + run.passive
  }
  return Math.max(cookFree, ...Object.values(resources).flat())
}

function pack(servings: number, inventory: Containers) {
  const used: Containers = { 1: 0, 2: 0, 3: 0, 4: 0 }
  let left = servings
  for (const size of [4, 3, 2, 1] as const) {
    while (left >= size && used[size] < inventory[size]) {
      used[size] += 1
      left -= size
    }
  }
  if (left > 0) {
    const fit = ([1, 2, 3, 4] as const).find((size) => size >= left && used[size] < inventory[size])
    if (fit) {
      used[fit] += 1
      left = 0
    }
  }
  return { used, complete: left === 0 }
}

export function generatePlan(settings: Settings): Plan {
  const meals = settings.calendar.filter((slot) => slot.planned).sort((a, b) => order(a) - order(b))
  const cookSlots = settings.calendar.filter((slot) => slot.canCook && slot.minutes > 0).sort((a, b) => order(a) - order(b))
  const totalServings = meals.reduce((sum, slot) => sum + slot.servings, 0)
  const goals = [...settings.nutritionGoals, ...settings.lifestyleGoals]
  const candidates = eligibleRecipes(settings)
    .sort((a, b) => {
      const score = (recipe: Recipe) =>
        goals.filter((goal) => recipe.goals.includes(goal)).length * 10 -
        recipe.active / 10 -
        (settings.lifestyleGoals.includes('Stay on budget') ? recipe.cost : 0)
      return score(b) - score(a)
    })

  const effectiveVariety = Math.min(settings.variety, meals.length, candidates.length)
  const selectedRecipes = candidates.slice(0, effectiveVariety)
  const adjustments: string[] = []
  if (effectiveVariety < settings.variety) adjustments.push(`Variety adjusted from ${settings.variety} to ${effectiveVariety} recipes.`)

  const secondCookDay = cookSlots[1]?.day
  const recipeSplit = Math.ceil(selectedRecipes.length / 2)
  const earlyRecipes = secondCookDay === undefined ? selectedRecipes : selectedRecipes.slice(0, recipeSplit)
  const lateRecipes = secondCookDay === undefined ? selectedRecipes : selectedRecipes.slice(recipeSplit)
  let earlyIndex = 0
  let lateIndex = 0
  const assignments: Assignment[] = meals.map((slot) => {
    const isLate = secondCookDay !== undefined && slot.day >= secondCookDay && lateRecipes.length > 0
    const pool = isLate ? lateRecipes : earlyRecipes
    const index = isLate ? lateIndex++ : earlyIndex++
    return {
      slotId: slot.id,
      day: slot.day,
      meal: slot.meal,
      servings: slot.servings,
      recipeId: pool[index % Math.max(1, pool.length)]?.id ?? '',
      storage: 'fridge',
      sessionId: null,
    }
  })

  // A substitution is only offered in the UI from this eligible pool. Applying
  // it here means every downstream check (time, capacity, freshness and cost)
  // is recalculated rather than merely changing the label on screen.
  assignments.forEach((assignment) => {
    const override = settings.recipeOverrides[assignment.slotId]
    if (override && candidates.some((recipe) => recipe.id === override)) assignment.recipeId = override
  })
  const recipes = [...new Set(assignments.map((assignment) => assignment.recipeId))]
    .map((id) => RECIPES.find((recipe) => recipe.id === id))
    .filter((recipe): recipe is Recipe => Boolean(recipe))

  const servingsByRecipe = new Map<string, number>()
  assignments.forEach((item) => servingsByRecipe.set(item.recipeId, (servingsByRecipe.get(item.recipeId) ?? 0) + item.servings))

  const runs: Run[] = []
  recipes.forEach((recipe) => {
    let left = servingsByRecipe.get(recipe.id) ?? 0
    let index = 0
    const perRun = capacity(recipe, settings.equipment)
    while (left > 0) {
      const servings = Math.min(left, perRun)
      runs.push({ id: `${recipe.id}-${index}`, recipeId: recipe.id, servings, active: recipe.active, passive: recipe.passive, resource: recipe.resource })
      left -= servings
      index += 1
    }
  })

  const sessions: Session[] = cookSlots.map((slot) => ({
    slotId: slot.id,
    day: slot.day,
    meal: slot.meal,
    available: slot.minutes,
    elapsed: 0,
    active: 0,
    runs: [],
  }))

  const unscheduled: Run[] = []
  for (const run of runs) {
    const firstMeal = Math.min(...assignments.filter((a) => a.recipeId === run.recipeId).map((a) => a.day * 3 + a.meal))
    const eligible = sessions.filter((session) => session.day * 3 + session.meal <= firstMeal)
    const target = eligible.find((session) => elapsed([...session.runs, run], settings.equipment) <= session.available)
    if (!target) {
      unscheduled.push(run)
      continue
    }
    target.runs.push(run)
    target.elapsed = elapsed(target.runs, settings.equipment)
    target.active = target.runs.reduce((sum, item) => sum + item.active, 0)
  }

  let freshnessOk = true
  assignments.forEach((assignment) => {
    const recipe = recipes.find((item) => item.id === assignment.recipeId)
    const session = [...sessions]
      .filter((item) => item.runs.some((run) => run.recipeId === assignment.recipeId) && item.day * 3 + item.meal <= assignment.day * 3 + assignment.meal)
      .sort((a, b) => b.day * 3 + b.meal - (a.day * 3 + a.meal))[0]
    if (!recipe || !session) {
      freshnessOk = false
      return
    }
    assignment.sessionId = session.slotId
    const days = assignment.day - session.day
    if (session.day === assignment.day && session.meal === assignment.meal) assignment.storage = 'fresh'
    else if (days <= recipe.fridgeDays) assignment.storage = 'fridge'
    else if (recipe.freezerSafe) assignment.storage = 'freezer'
    else freshnessOk = false
  })

  const peakContainers: Containers = { 1: 0, 2: 0, 3: 0, 4: 0 }
  const occupancy = Array.from({ length: 21 }, () => ({ 1: 0, 2: 0, 3: 0, 4: 0 } as Containers))
  let containersOk = true
  assignments.forEach((assignment) => {
    if (!assignment.sessionId || assignment.storage === 'fresh') return
    const session = sessions.find((item) => item.slotId === assignment.sessionId)
    if (!session) return
    const packed = pack(assignment.servings, settings.containers)
    if (!packed.complete) containersOk = false
    for (let i = session.day * 3 + session.meal; i < assignment.day * 3 + assignment.meal; i += 1) {
      ;([1, 2, 3, 4] as const).forEach((size) => {
        occupancy[i][size] += packed.used[size]
        peakContainers[size] = Math.max(peakContainers[size], occupancy[i][size])
        if (occupancy[i][size] > settings.containers[size]) containersOk = false
      })
    }
  })

  const totalCost = assignments.reduce((sum, item) => sum + (recipes.find((recipe) => recipe.id === item.recipeId)?.cost ?? 0) * item.servings, 0)
  const macros = assignments.reduce<Macros>((totals, assignment) => {
    const recipeMacros = recipes.find((recipe) => recipe.id === assignment.recipeId)?.macros
    return {
      calories: totals.calories + (recipeMacros?.calories ?? 0) * assignment.servings,
      protein: totals.protein + (recipeMacros?.protein ?? 0) * assignment.servings,
      carbs: totals.carbs + (recipeMacros?.carbs ?? 0) * assignment.servings,
      fat: totals.fat + (recipeMacros?.fat ?? 0) * assignment.servings,
    }
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 })
  const budgetOver = totalCost > settings.budget
  if (budgetOver && !settings.strictBudget) adjustments.push(`Estimated cost is $${Math.ceil(totalCost - settings.budget)} above the target budget.`)
  const activeMinutes = sessions.reduce((sum, session) => sum + session.active, 0)
  const availableMinutes = cookSlots.reduce((sum, slot) => sum + slot.minutes, 0)
  const minimumMinutes = totalServings * MINUTES_PER_SERVING
  const minimumTimeMet = availableMinutes >= minimumMinutes
  const hasTimeConflict = !minimumTimeMet || unscheduled.length > 0
  const minimumBudget = totalServings * MINIMUM_BUDGET_PER_SERVING
  const ticketTooLow = settings.budget < minimumBudget

  const checks: Check[] = [
    { id: 'demand', label: 'Meals covered', status: meals.length && assignments.every((a) => a.recipeId) ? 'pass' : 'fail', summary: `${totalServings} servings`, detail: `${meals.length} planned meals have a recipe and serving quantity.` },
    { id: 'variety', label: 'Target variety', status: effectiveVariety === settings.variety ? 'pass' : 'adjusted', summary: `${effectiveVariety} of ${settings.variety} recipes`, detail: effectiveVariety === settings.variety ? 'Your preferred variety is achievable.' : 'The plan uses the highest achievable variety.' },
    { id: 'time', label: 'Cooking time', status: hasTimeConflict ? 'fail' : 'pass', summary: hasTimeConflict ? `${formatMinutes(availableMinutes)} available · ${formatMinutes(minimumMinutes)} minimum` : `${formatMinutes(availableMinutes)} available`, detail: !minimumTimeMet ? `Every serving needs at least ${MINUTES_PER_SERVING} minutes. Add ${formatMinutes(minimumMinutes - availableMinutes)} of cooking time or reduce planned servings.` : unscheduled.length ? 'Add an earlier cooking window or increase its duration.' : `${sessions.filter((s) => s.runs.length).length} sessions fit your available time.` },
    { id: 'equipment', label: 'Kitchen capacity', status: candidates.length ? 'pass' : 'fail', summary: candidates.length ? 'Equipment matched' : 'No eligible recipes', detail: candidates.length ? 'Every chosen recipe fits your appliances.' : 'Enable an oven, burner, blender or Thermomix.' },
    { id: 'containers', label: 'Containers', status: containersOk ? 'pass' : 'fail', summary: containersOk ? `${Object.values(peakContainers).reduce((a, b) => a + b, 0)} needed at peak` : 'Storage exceeded', detail: containersOk ? 'Stored meals fit while accounting for reuse.' : 'Add containers or more serve-fresh meals.' },
    { id: 'freshness', label: 'Freshness', status: freshnessOk ? 'pass' : 'fail', summary: freshnessOk ? 'All meals stored safely' : 'Storage window exceeded', detail: freshnessOk ? 'Fridge and freezer rules are respected.' : 'Add a later cooking window or freezer-safe recipe.' },
    { id: 'budget', label: 'Weekly budget', status: ticketTooLow || budgetOver ? (ticketTooLow || settings.strictBudget ? 'fail' : 'adjusted') : 'pass', summary: ticketTooLow ? `$${settings.budget} set · $${minimumBudget} minimum` : `$${Math.round(totalCost)} of $${settings.budget}`, detail: ticketTooLow ? `The minimum food budget is $${MINIMUM_BUDGET_PER_SERVING} per serving. Increase the budget to at least $${minimumBudget} or reduce planned servings.` : budgetOver ? (settings.strictBudget ? 'The strict limit is exceeded.' : 'Budget is a target, so generation remains available.') : 'Estimated ingredient use is within budget.' },
  ]

  const shoppingMap = new Map<string, ShoppingItem>()
  recipes.forEach((recipe) => {
    const servings = servingsByRecipe.get(recipe.id) ?? 0
    recipe.ingredients.forEach((ingredient) => {
      const current = shoppingMap.get(ingredient.name)
      const quantity = ingredient.perServing * servings
      if (current) current.quantity += quantity
      else shoppingMap.set(ingredient.name, { name: ingredient.name, quantity, unit: ingredient.unit, aisle: ingredient.aisle })
    })
  })

  const failed = checks.some((check) => check.status === 'fail')
  return {
    status: failed ? 'infeasible' : adjustments.length ? 'adjusted' : 'feasible',
    checks,
    adjustments,
    recipes,
    assignments,
    sessions: sessions.filter((session) => session.runs.length),
    shopping: [...shoppingMap.values()].sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name)),
    totalServings,
    totalCost,
    activeMinutes,
    peakContainers,
    macros,
  }
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`
}
