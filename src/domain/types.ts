export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const MEALS = ['Lunch', 'Dinner'] as const

export type Diet = 'Vegetarian' | 'Vegan' | 'Pescatarian' | 'No restrictions'
export type Goal = 'Balanced' | 'Higher protein' | 'More vegetables' | 'Lower cost' | 'Less weekday cooking' | 'Reduce waste'
export type Aisle = 'Produce' | 'Pantry' | 'Dairy & eggs' | 'Seafood & meat' | 'Frozen' | 'Other'
export type Unit = 'g' | 'ml' | 'unit'
export type ComponentKind = 'base' | 'complement' | 'standalone'
export type Resource = 'none' | 'burner' | 'oven' | 'blender'
export type Vessel = 'none' | 'smallPot' | 'largePot' | 'smallPan' | 'largePan' | 'tray'
export type StorageMethod = 'fresh' | 'fridge' | 'freezer'

export interface Macros {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface Ingredient {
  id: string
  name: string
  aisle: Aisle
  unit: Unit
  allergens: string[]
}

export interface ComponentIngredient {
  componentId: string
  ingredientId: string
  perServing: number
}

export interface TaskTemplate {
  id: string
  componentId: string
  order: number
  title: string
  instruction: string
  duration: number
  active: boolean
  resource: Resource
  vessel: Vessel
  ovenTemp: number | null
}

export interface Component {
  id: string
  name: string
  kind: ComponentKind
  emoji: string
  color: string
  baseYield: number
  maxScale: number
  cost: number
  fridgeDays: number
  freezerSafe: boolean
  diets: Diet[]
  goals: Goal[]
  macros: Macros
  preferredVessel: Vessel
  ovenTemp: number | null
}

export interface Dish {
  id: string
  name: string
  emoji: string
  color: string
  componentIds: string[]
  diets: Diet[]
  goals: Goal[]
  assemblyMinutes: number
}

export interface Catalog {
  ingredients: Ingredient[]
  componentIngredients: ComponentIngredient[]
  tasks: TaskTemplate[]
  components: Component[]
  dishes: Dish[]
}

export interface MealSlot {
  id: string
  day: number
  meal: number
  planned: boolean
  servings: number
}

export interface CookWindow {
  id: string
  day: number
  startLabel: string
  minutes: number
  enabled: boolean
}

export interface Equipment {
  burners: number
  smallPots: number
  largePots: number
  smallPans: number
  largePans: number
  oven: boolean
  ovenLevels: number
  ovenTrays: number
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
  diet: Diet | null
  excludedIngredientIds: string[]
  goals: Goal[]
  meals: MealSlot[]
  cookWindows: CookWindow[]
  equipment: Equipment
  containers: Containers
  fridgeCapacity: number
  freezerCapacity: number
  dishOverrides: Record<string, string>
}

export interface Assignment {
  slotId: string
  day: number
  meal: number
  servings: number
  dishId: string
  componentIds: string[]
  storage: StorageMethod
  sessionIds: string[]
}

export interface LotAllocation {
  slotId: string
  servings: number
  useIndex: number
  storage: StorageMethod
}

export interface ProductionLot {
  id: string
  componentId: string
  sessionId: string
  servings: number
  batch: number
  allocations: LotAllocation[]
}

export interface ScheduledTask {
  id: string
  lotId: string
  componentId: string
  title: string
  instruction: string
  start: number
  end: number
  active: boolean
  resource: Resource
  vessel: Vessel
  ovenTemp: number | null
  servings: number
}

export interface SessionPlan {
  id: string
  day: number
  startLabel: string
  available: number
  elapsed: number
  activeMinutes: number
  tasks: ScheduledTask[]
  lotIds: string[]
}

export interface ShoppingItem {
  ingredientId: string
  name: string
  aisle: Aisle
  unit: Unit
  quantity: number
}

export interface StorageSnapshot {
  index: number
  label: string
  containers: Containers
  containerCount: number
  fridgeServings: number
  freezerServings: number
  overflowServings: number
}

export interface Check {
  id: 'demand' | 'catalog' | 'equipment' | 'time' | 'freshness' | 'storage' | 'budget'
  label: string
  status: 'pass' | 'warning' | 'fail'
  summary: string
  detail: string
  shortage?: number
}

export interface Plan {
  status: 'feasible' | 'adjusted' | 'infeasible'
  checks: Check[]
  assignments: Assignment[]
  lots: ProductionLot[]
  sessions: SessionPlan[]
  shopping: ShoppingItem[]
  storage: StorageSnapshot[]
  dishes: Dish[]
  components: Component[]
  totalServings: number
  totalCost: number
  activeMinutes: number
  elapsedMinutes: number
  macros: Macros
  macrosPerPersonDay: Macros
  sharedPrepSavings: number
  peakStorage: StorageSnapshot
  unscheduledLotIds: string[]
}

