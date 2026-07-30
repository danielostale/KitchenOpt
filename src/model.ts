import { BUILT_IN_CATALOG } from './data/catalog'
import {
  DAYS,
  MEALS,
  type Assignment,
  type Catalog,
  type Check,
  type Component,
  type Containers,
  type CookWindow,
  type Diet,
  type Dish,
  type Equipment,
  type Goal,
  type LotAllocation,
  type Macros,
  type MealSlot,
  type Plan,
  type ProductionLot,
  type ScheduledTask,
  type SessionPlan,
  type Settings,
  type ShoppingItem,
  type StorageMethod,
  type StorageSnapshot,
  type TaskTemplate,
  type Vessel,
} from './domain/types'

export { DAYS, MEALS }
export type { Catalog, Containers, Diet, Goal, Settings }

export const GOALS: Goal[] = ['Balanced', 'Higher protein', 'More vegetables', 'Lower cost', 'Less weekday cooking', 'Reduce waste']
export const DIETS: Diet[] = ['Vegetarian', 'Vegan', 'Pescatarian', 'No restrictions']

const mealIndex = (day: number, meal: number) => day * MEALS.length + meal
const MEAL_CLOCK_MINUTES = [12 * 60 + 30, 19 * 60 + 30]

function parseClock(label: string) {
  const match = label.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i)
  if (!match) return 9 * 60
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  const suffix = match[3]?.toUpperCase()
  if (suffix === 'PM' && hour < 12) hour += 12
  if (suffix === 'AM' && hour === 12) hour = 0
  return Math.min(23 * 60 + 59, Math.max(0, hour * 60 + minute))
}

const mealMoment = (day: number, meal: number) => day * 24 * 60 + MEAL_CLOCK_MINUTES[meal]
const cookMoment = (window: Pick<CookWindow, 'day' | 'startLabel'>) => window.day * 24 * 60 + parseClock(window.startLabel)

export function makeMeals(household = 2): MealSlot[] {
  return DAYS.flatMap((_, day) => MEALS.map((_, meal) => ({
    id: `${day}-${meal}`,
    day,
    meal,
    planned: day < 5,
    servings: household,
  })))
}

export function makeCookWindows(): CookWindow[] {
  return DAYS.map((_, day) => ({
    id: `cook-${day}`,
    day,
    startLabel: day === 0 ? '9:00 AM' : '6:00 PM',
    minutes: day === 0 ? 240 : day === 3 ? 180 : 60,
    enabled: day === 0 || day === 3,
  }))
}

export const DEFAULT_SETTINGS: Settings = {
  household: 2,
  variety: 4,
  budget: 110,
  strictBudget: false,
  diet: null,
  excludedIngredientIds: [],
  goals: [],
  meals: makeMeals(2),
  cookWindows: makeCookWindows(),
  equipment: {
    burners: 4,
    smallPots: 1,
    largePots: 1,
    smallPans: 1,
    largePans: 1,
    oven: true,
    ovenLevels: 2,
    ovenTrays: 2,
    microwave: true,
    blender: true,
    thermomix: true,
  },
  containers: { 1: 2, 2: 4, 3: 2, 4: 3 },
  fridgeCapacity: 30,
  freezerCapacity: 12,
  dishOverrides: {},
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${Math.max(0, Math.round(minutes))} min`
  const hours = Math.floor(minutes / 60)
  const remainder = Math.round(minutes % 60)
  return `${hours}h${remainder ? ` ${remainder}m` : ''}`
}

export function formatQuantity(quantity: number, unit: 'g' | 'ml' | 'unit') {
  if (unit === 'unit') return `${Math.ceil(quantity * 10) / 10}`
  if (quantity >= 1000) return `${(quantity / 1000).toFixed(quantity % 1000 ? 1 : 0)} ${unit === 'g' ? 'kg' : 'L'}`
  return `${Math.ceil(quantity / 5) * 5} ${unit}`
}

function componentSetForDish(dish: Dish, catalog: Catalog) {
  return dish.componentIds
    .map((id) => catalog.components.find((component) => component.id === id))
    .filter((component): component is Component => Boolean(component))
}

export function eligibleDishes(settings: Settings, catalog = BUILT_IN_CATALOG) {
  const excluded = new Set(settings.excludedIngredientIds)
  return catalog.dishes.filter((dish) => {
    const components = componentSetForDish(dish, catalog)
    if (settings.diet && (!dish.diets.includes(settings.diet) || components.some((component) => !component.diets.includes(settings.diet!)))) return false
    return components.every((component) => !catalog.componentIngredients.some((link) => link.componentId === component.id && excluded.has(link.ingredientId)))
  })
}

function dishScore(dish: Dish, settings: Settings, catalog: Catalog) {
  const components = componentSetForDish(dish, catalog)
  const goalScore = settings.goals.filter((goal) => dish.goals.includes(goal)).length * 12
  const cost = components.reduce((sum, component) => sum + component.cost, 0)
  const reuse = catalog.dishes.filter((candidate) => candidate.id !== dish.id && candidate.componentIds.some((id) => dish.componentIds.includes(id))).length
  return goalScore + reuse * 1.5 - (settings.goals.includes('Lower cost') ? cost * 2 : cost * 0.15)
}

function vesselCapacity(vessel: Vessel, equipment: Equipment) {
  switch (vessel) {
    case 'smallPot': return equipment.smallPots ? 4 : 0
    case 'largePot': return equipment.largePots ? 8 : 0
    case 'smallPan': return equipment.smallPans ? 2 : 0
    case 'largePan': return equipment.largePans ? 4 : 0
    case 'tray': return equipment.oven ? Math.min(equipment.ovenLevels, equipment.ovenTrays) * 4 : 0
    default: return Number.POSITIVE_INFINITY
  }
}

export function componentBatchCapacity(component: Component, equipment: Equipment) {
  const recipeLimit = component.baseYield * component.maxScale
  const kitchenLimit = vesselCapacity(component.preferredVessel, equipment)
  if (!Number.isFinite(kitchenLimit)) return recipeLimit
  return Math.max(0, Math.min(recipeLimit, kitchenLimit))
}

export function kitchenSummary(equipment: Equipment) {
  const vesselCount = equipment.smallPots + equipment.largePots + equipment.smallPans + equipment.largePans
  const stoveTasks = Math.min(equipment.burners, vesselCount)
  const ovenTrays = equipment.oven ? Math.min(equipment.ovenLevels, equipment.ovenTrays) : 0
  return {
    stoveTasks,
    stovetopServings:
      [...Array(equipment.largePots).fill(8), ...Array(equipment.smallPots).fill(4), ...Array(equipment.largePans).fill(4), ...Array(equipment.smallPans).fill(2)]
        .sort((a, b) => b - a)
        .slice(0, equipment.burners)
        .reduce((sum, value) => sum + value, 0),
    ovenTrays,
    ovenServings: ovenTrays * 4,
  }
}

interface ComponentDemand {
  componentId: string
  sessionId: string
  allocations: LotAllocation[]
}

function latestSessionFor(component: Component, useDay: number, useMeal: number, windows: CookWindow[]) {
  const useIndex = mealIndex(useDay, useMeal)
  const eligible = windows.filter((window) => cookMoment(window) <= mealMoment(useDay, useMeal))
  const fresh = eligible.filter((window) => useDay - window.day <= component.fridgeDays)
  const session = [...(fresh.length ? fresh : component.freezerSafe ? eligible : [])].sort((a, b) => b.day - a.day)[0]
  if (!session) return null
  const dayGap = Math.floor(useIndex / MEALS.length) - session.day
  const storage: StorageMethod = dayGap === 0 ? 'fresh' : dayGap <= component.fridgeDays ? 'fridge' : 'freezer'
  return { session, storage }
}

function splitAllocations(allocations: LotAllocation[], capacity: number) {
  const queue = allocations.map((allocation) => ({ ...allocation }))
  const batches: LotAllocation[][] = []
  while (queue.some((item) => item.servings > 0)) {
    let left = capacity
    const batch: LotAllocation[] = []
    for (const allocation of queue) {
      if (!left || !allocation.servings) continue
      const servings = Math.min(left, allocation.servings)
      batch.push({ ...allocation, servings })
      allocation.servings -= servings
      left -= servings
    }
    batches.push(batch)
  }
  return batches
}

interface Occupancy {
  user: number[]
  burner: number[]
  oven: number[]
  blender: number[]
  vessel: Record<Vessel, number[]>
  ovenTemps: Array<Set<number>>
}

const horizon = 24 * 60
const line = () => Array.from({ length: horizon }, () => 0)

function makeOccupancy(): Occupancy {
  return {
    user: line(),
    burner: line(),
    oven: line(),
    blender: line(),
    vessel: {
      none: line(),
      smallPot: line(),
      largePot: line(),
      smallPan: line(),
      largePan: line(),
      tray: line(),
    },
    ovenTemps: Array.from({ length: horizon }, () => new Set<number>()),
  }
}

function vesselCount(vessel: Vessel, equipment: Equipment) {
  if (vessel === 'smallPot') return equipment.smallPots
  if (vessel === 'largePot') return equipment.largePots
  if (vessel === 'smallPan') return equipment.smallPans
  if (vessel === 'largePan') return equipment.largePans
  if (vessel === 'tray') return equipment.oven ? Math.min(equipment.ovenLevels, equipment.ovenTrays) : 0
  return Number.POSITIVE_INFINITY
}

function resourceQuantity(task: TaskTemplate, servings: number) {
  return task.resource === 'oven' || task.vessel === 'tray' ? Math.max(1, Math.ceil(servings / 4)) : 1
}

function componentHasEquipment(component: Component, catalog: Catalog, equipment: Equipment) {
  if (componentBatchCapacity(component, equipment) <= 0) return false
  return catalog.tasks.filter((task) => task.componentId === component.id).every((task) => {
    if (task.resource === 'burner' && equipment.burners <= 0) return false
    if (task.resource === 'oven' && (!equipment.oven || Math.min(equipment.ovenLevels, equipment.ovenTrays) <= 0)) return false
    if (task.resource === 'blender' && !equipment.blender && !equipment.thermomix) return false
    return task.vessel === 'none' || vesselCount(task.vessel, equipment) > 0
  })
}

function canPlace(
  occupancy: Occupancy,
  task: TaskTemplate,
  servings: number,
  start: number,
  duration: number,
  equipment: Equipment,
) {
  const quantity = resourceQuantity(task, servings)
  const burners = Math.min(equipment.burners, equipment.smallPots + equipment.largePots + equipment.smallPans + equipment.largePans)
  const oven = equipment.oven ? Math.min(equipment.ovenLevels, equipment.ovenTrays) : 0
  const blender = equipment.blender || equipment.thermomix ? 1 : 0
  for (let minute = start; minute < start + duration; minute += 1) {
    if (task.active && occupancy.user[minute] >= 1) return false
    if (task.resource === 'burner' && occupancy.burner[minute] + quantity > burners) return false
    if (task.resource === 'oven' && occupancy.oven[minute] + quantity > oven) return false
    if (task.resource === 'blender' && occupancy.blender[minute] + quantity > blender) return false
    if (task.vessel !== 'none' && occupancy.vessel[task.vessel][minute] + quantity > vesselCount(task.vessel, equipment)) return false
    if (task.resource === 'oven' && task.ovenTemp && occupancy.ovenTemps[minute].size) {
      if ([...occupancy.ovenTemps[minute]].some((temperature) => Math.abs(temperature - task.ovenTemp!) > 15)) return false
    }
  }
  return true
}

function reserve(
  occupancy: Occupancy,
  task: TaskTemplate,
  servings: number,
  start: number,
  duration: number,
) {
  const quantity = resourceQuantity(task, servings)
  for (let minute = start; minute < start + duration; minute += 1) {
    if (task.active) occupancy.user[minute] += 1
    if (task.resource === 'burner') occupancy.burner[minute] += quantity
    if (task.resource === 'oven') occupancy.oven[minute] += quantity
    if (task.resource === 'blender') occupancy.blender[minute] += quantity
    if (task.vessel !== 'none') occupancy.vessel[task.vessel][minute] += quantity
    if (task.resource === 'oven' && task.ovenTemp) occupancy.ovenTemps[minute].add(task.ovenTemp)
  }
}

function taskDuration(template: TaskTemplate, component: Component, servings: number) {
  const extraBaseYields = Math.max(0, servings / component.baseYield - 1)
  const marginalRate = template.active ? 0.2 : 0.05
  return Math.max(1, Math.ceil(template.duration * (1 + extraBaseYields * marginalRate)))
}

function scheduleSession(
  window: CookWindow,
  lots: ProductionLot[],
  catalog: Catalog,
  equipment: Equipment,
): SessionPlan {
  const occupancy = makeOccupancy()
  const scheduled: ScheduledTask[] = []
  for (const lot of lots) {
    const component = catalog.components.find((item) => item.id === lot.componentId)
    if (!component) continue
    const templates = catalog.tasks.filter((task) => task.componentId === component.id).sort((a, b) => a.order - b.order)
    let dependencyEnd = 0
    let ovenReady = 0
    for (const template of templates) {
      const duration = taskDuration(template, component, lot.servings)
      const preheat = template.title.toLowerCase().includes('heat oven')
      const earliest = preheat ? 0 : Math.max(dependencyEnd, template.resource === 'oven' ? ovenReady : 0)
      let start = earliest
      while (start < horizon - duration && !canPlace(occupancy, template, lot.servings, start, duration, equipment)) start += 1
      reserve(occupancy, template, lot.servings, start, duration)
      const task: ScheduledTask = {
        id: `${lot.id}-${template.id}`,
        lotId: lot.id,
        componentId: component.id,
        title: template.title,
        instruction: template.instruction,
        start,
        end: start + duration,
        active: template.active,
        resource: template.resource,
        vessel: template.vessel,
        ovenTemp: template.ovenTemp,
        servings: lot.servings,
      }
      scheduled.push(task)
      if (preheat) ovenReady = Math.max(ovenReady, task.end)
      else dependencyEnd = task.end
    }
  }
  scheduled.sort((a, b) => a.start - b.start || Number(b.active) - Number(a.active))
  return {
    id: window.id,
    day: window.day,
    startLabel: window.startLabel,
    available: window.minutes,
    elapsed: Math.max(0, ...scheduled.map((task) => task.end)),
    activeMinutes: scheduled.filter((task) => task.active).reduce((sum, task) => sum + task.end - task.start, 0),
    tasks: scheduled,
    lotIds: lots.map((lot) => lot.id),
  }
}

function packWithInventory(servings: number, available: Containers) {
  const used: Containers = { 1: 0, 2: 0, 3: 0, 4: 0 }
  let remaining = servings
  for (const size of [4, 3, 2, 1] as const) {
    while (remaining > 0 && available[size] > 0) {
      used[size] += 1
      available[size] -= 1
      remaining -= Math.min(size, remaining)
    }
  }
  return { used, overflow: Math.max(0, remaining) }
}

function storageSnapshots(lots: ProductionLot[], sessions: SessionPlan[], settings: Settings) {
  return DAYS.flatMap((day, dayIndex) => MEALS.map((meal, mealNumber) => {
    const index = mealIndex(dayIndex, mealNumber)
    const available = { ...settings.containers }
    const containers: Containers = { 1: 0, 2: 0, 3: 0, 4: 0 }
    let fridgeServings = 0
    let freezerServings = 0
    let overflowServings = 0
    lots.forEach((lot) => {
      const session = sessions.find((item) => item.id === lot.sessionId)
      if (!session || cookMoment(session) > mealMoment(dayIndex, mealNumber)) return
      // Same-day food still occupies cold storage between the cooking session
      // and the meal, even though the calendar describes it as "fresh".
      const fridge = lot.allocations.filter((allocation) => allocation.useIndex > index && allocation.storage !== 'freezer').reduce((sum, item) => sum + item.servings, 0)
      const freezer = lot.allocations.filter((allocation) => allocation.useIndex > index && allocation.storage === 'freezer').reduce((sum, item) => sum + item.servings, 0)
      ;[fridge, freezer].filter(Boolean).forEach((servings) => {
        const packed = packWithInventory(servings, available)
        ;([1, 2, 3, 4] as const).forEach((size) => { containers[size] += packed.used[size] })
        overflowServings += packed.overflow
      })
      fridgeServings += fridge
      freezerServings += freezer
    })
    overflowServings += Math.max(0, fridgeServings - settings.fridgeCapacity)
    overflowServings += Math.max(0, freezerServings - settings.freezerCapacity)
    return {
      index,
      label: `${day.slice(0, 3)} ${meal}`,
      containers,
      containerCount: Object.values(containers).reduce((sum, value) => sum + value, 0),
      fridgeServings,
      freezerServings,
      overflowServings,
    }
  }))
}

function sumMacros(left: Macros, right: Macros, factor = 1): Macros {
  return {
    calories: left.calories + right.calories * factor,
    protein: left.protein + right.protein * factor,
    carbs: left.carbs + right.carbs * factor,
    fat: left.fat + right.fat * factor,
  }
}

function createChecks(input: {
  totalServings: number
  candidates: Dish[]
  missingEquipment: Component[]
  unscheduledLots: string[]
  freshnessFailures: number
  peakStorage: StorageSnapshot
  totalCost: number
  settings: Settings
  sessions: SessionPlan[]
}): Check[] {
  const { totalServings, candidates, missingEquipment, unscheduledLots, freshnessFailures, peakStorage, totalCost, settings, sessions } = input
  const available = settings.cookWindows.filter((window) => window.enabled).reduce((sum, window) => sum + window.minutes, 0)
  const needed = sessions.reduce((sum, session) => sum + session.elapsed, 0)
  const timeShortage = Math.max(0, ...sessions.map((session) => session.elapsed - session.available))
  const storageShortage = peakStorage.overflowServings
  return [
    {
      id: 'demand',
      label: 'Meals',
      status: totalServings ? 'pass' : 'fail',
      summary: totalServings ? `${totalServings} servings planned` : 'No meals selected',
      detail: totalServings ? 'Every selected meal has a serving target.' : 'Select at least one lunch or dinner.',
    },
    {
      id: 'catalog',
      label: 'Recipe match',
      status: candidates.length ? 'pass' : 'fail',
      summary: candidates.length ? `${candidates.length} compatible dishes` : 'No compatible dishes',
      detail: candidates.length ? 'Diet and ingredient exclusions leave enough options to build the menu.' : 'Remove an exclusion or change the dietary restriction.',
    },
    {
      id: 'equipment',
      label: 'Kitchen capacity',
      status: missingEquipment.length ? 'fail' : 'pass',
      summary: missingEquipment.length ? `${missingEquipment.length} preparation${missingEquipment.length === 1 ? '' : 's'} cannot run` : 'Every batch has suitable equipment',
      detail: missingEquipment.length ? `Missing capacity for: ${missingEquipment.map((item) => item.name).join(', ')}.` : 'Vessels, burners, oven trays and appliances have been reconciled.',
    },
    {
      id: 'time',
      label: 'Cooking time',
      status: unscheduledLots.length || timeShortage ? 'fail' : 'pass',
      summary: unscheduledLots.length || timeShortage ? `${formatMinutes(timeShortage || Math.max(15, needed - available))} more needed in one session` : `${formatMinutes(needed)} scheduled`,
      detail: unscheduledLots.length || timeShortage ? 'Add time to the highlighted cooking session, reduce meals or choose a more efficient menu.' : `${formatMinutes(available)} is available and active work is separated from passive cooking.`,
      shortage: timeShortage,
    },
    {
      id: 'freshness',
      label: 'Freshness',
      status: freshnessFailures ? 'fail' : 'pass',
      summary: freshnessFailures ? `${freshnessFailures} preparation${freshnessFailures === 1 ? '' : 's'} has no safe cooking window` : 'Every meal has a safe storage path',
      detail: freshnessFailures ? 'Add a later cooking session or use freezer-safe alternatives.' : 'Refrigeration limits and freezer suitability have been checked.',
    },
    {
      id: 'storage',
      label: 'Storage',
      status: storageShortage ? 'fail' : 'pass',
      summary: storageShortage ? `${storageShortage} serving${storageShortage === 1 ? '' : 's'} exceed capacity` : `${peakStorage.containerCount} containers at the peak`,
      detail: storageShortage ? `The peak occurs ${peakStorage.label}. Add containers or cold-storage space, or add a later cooking window.` : `Peak: ${peakStorage.fridgeServings} fridge and ${peakStorage.freezerServings} freezer servings on ${peakStorage.label}.`,
      shortage: storageShortage,
    },
    {
      id: 'budget',
      label: 'Budget',
      status: totalCost > settings.budget ? settings.strictBudget ? 'fail' : 'warning' : 'pass',
      summary: `$${Math.round(totalCost)} estimated`,
      detail: totalCost > settings.budget ? `$${Math.ceil(totalCost - settings.budget)} above the ${settings.strictBudget ? 'strict limit' : 'target'}.` : `$${Math.floor(settings.budget - totalCost)} remains within the target.`,
      shortage: Math.max(0, totalCost - settings.budget),
    },
  ]
}

export function generatePlan(settings: Settings, catalog = BUILT_IN_CATALOG): Plan {
  const mealSlots = settings.meals.filter((slot) => slot.planned).sort((a, b) => mealIndex(a.day, a.meal) - mealIndex(b.day, b.meal))
  const totalServings = mealSlots.reduce((sum, slot) => sum + slot.servings, 0)
  const candidates = eligibleDishes(settings, catalog).sort((a, b) => dishScore(b, settings, catalog) - dishScore(a, settings, catalog))
  const selected = candidates.slice(0, Math.min(settings.variety, candidates.length, mealSlots.length))
  const assignments: Assignment[] = mealSlots.map((slot, index) => {
    const override = settings.dishOverrides[slot.id]
    const dish = candidates.find((item) => item.id === override) ?? selected[index % Math.max(1, selected.length)]
    return {
      slotId: slot.id,
      day: slot.day,
      meal: slot.meal,
      servings: slot.servings,
      dishId: dish?.id ?? '',
      componentIds: dish?.componentIds ?? [],
      storage: 'fresh',
      sessionIds: [],
    }
  })

  const windows = settings.cookWindows.filter((window) => window.enabled && window.minutes > 0).sort((a, b) => a.day - b.day)
  const demands = new Map<string, ComponentDemand>()
  let freshnessFailures = 0
  assignments.forEach((assignment) => {
    const useIndex = mealIndex(assignment.day, assignment.meal)
    assignment.componentIds.forEach((componentId) => {
      const component = catalog.components.find((item) => item.id === componentId)
      if (!component) return
      const placement = latestSessionFor(component, assignment.day, assignment.meal, windows)
      if (!placement) {
        freshnessFailures += 1
        return
      }
      const key = `${componentId}:${placement.session.id}`
      const demand = demands.get(key) ?? { componentId, sessionId: placement.session.id, allocations: [] }
      demand.allocations.push({ slotId: assignment.slotId, servings: assignment.servings, useIndex, storage: placement.storage })
      demands.set(key, demand)
      assignment.sessionIds.push(placement.session.id)
      if (placement.storage === 'freezer') assignment.storage = 'freezer'
      else if (placement.storage === 'fridge' && assignment.storage === 'fresh') assignment.storage = 'fridge'
    })
  })

  const lots: ProductionLot[] = []
  const missingEquipment: Component[] = []
  demands.forEach((demand) => {
    const component = catalog.components.find((item) => item.id === demand.componentId)
    if (!component) return
    const capacity = componentBatchCapacity(component, settings.equipment)
    if (!componentHasEquipment(component, catalog, settings.equipment)) {
      missingEquipment.push(component)
      return
    }
    splitAllocations(demand.allocations, capacity).forEach((allocations, batch) => {
      lots.push({
        id: `${demand.componentId}-${demand.sessionId}-${batch + 1}`,
        componentId: demand.componentId,
        sessionId: demand.sessionId,
        servings: allocations.reduce((sum, allocation) => sum + allocation.servings, 0),
        batch: batch + 1,
        allocations,
      })
    })
  })

  const sessions = windows.map((window) => scheduleSession(window, lots.filter((lot) => lot.sessionId === window.id), catalog, settings.equipment))
  const unscheduledLotIds = [...new Set(sessions.flatMap((session) => session.tasks.filter((task) => task.end > session.available).map((task) => task.lotId)))]
  const storage = storageSnapshots(lots, sessions, settings)
  const peakStorage = storage.reduce((peak, snapshot) => {
    const score = snapshot.overflowServings * 1000 + snapshot.containerCount + snapshot.fridgeServings + snapshot.freezerServings
    const peakScore = peak.overflowServings * 1000 + peak.containerCount + peak.fridgeServings + peak.freezerServings
    return score > peakScore ? snapshot : peak
  }, storage[0] ?? { index: 0, label: '—', containers: { 1: 0, 2: 0, 3: 0, 4: 0 }, containerCount: 0, fridgeServings: 0, freezerServings: 0, overflowServings: 0 })

  let totalCost = 0
  let macros: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0 }
  assignments.forEach((assignment) => {
    assignment.componentIds.forEach((componentId) => {
      const component = catalog.components.find((item) => item.id === componentId)
      if (!component) return
      totalCost += component.cost * assignment.servings
      macros = sumMacros(macros, component.macros, assignment.servings)
    })
  })
  const assemblyMinutes = assignments.reduce((sum, assignment) => sum + (catalog.dishes.find((dish) => dish.id === assignment.dishId)?.assemblyMinutes ?? 0), 0)
  const activeMinutes = sessions.reduce((sum, session) => sum + session.activeMinutes, 0) + assemblyMinutes
  const elapsedMinutes = sessions.reduce((sum, session) => sum + session.elapsed, 0)

  const shoppingMap = new Map<string, ShoppingItem>()
  assignments.forEach((assignment) => {
    assignment.componentIds.forEach((componentId) => {
      catalog.componentIngredients.filter((link) => link.componentId === componentId).forEach((link) => {
        const ingredient = catalog.ingredients.find((item) => item.id === link.ingredientId)
        if (!ingredient) return
        const current = shoppingMap.get(ingredient.id) ?? {
          ingredientId: ingredient.id,
          name: ingredient.name,
          aisle: ingredient.aisle,
          unit: ingredient.unit,
          quantity: 0,
        }
        current.quantity += link.perServing * assignment.servings
        shoppingMap.set(ingredient.id, current)
      })
    })
  })
  const shopping = [...shoppingMap.values()].sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name))
  const naiveActive = assignments.reduce((sum, assignment) => sum + assignment.componentIds.reduce((componentSum, componentId) => {
    return componentSum + catalog.tasks.filter((task) => task.componentId === componentId && task.active).reduce((taskSum, task) => taskSum + task.duration, 0)
  }, 0), 0)
  const sharedPrepSavings = Math.max(0, naiveActive - activeMinutes)
  const plannedDays = Math.max(1, new Set(assignments.map((assignment) => assignment.day)).size)
  const divisor = Math.max(1, settings.household * plannedDays)
  const macrosPerPersonDay: Macros = {
    calories: macros.calories / divisor,
    protein: macros.protein / divisor,
    carbs: macros.carbs / divisor,
    fat: macros.fat / divisor,
  }

  const checks = createChecks({
    totalServings,
    candidates,
    missingEquipment,
    unscheduledLots: unscheduledLotIds,
    freshnessFailures,
    peakStorage,
    totalCost,
    settings,
    sessions,
  })
  const hasFail = checks.some((check) => check.status === 'fail')
  const hasWarning = checks.some((check) => check.status === 'warning')
  return {
    status: hasFail ? 'infeasible' : hasWarning ? 'adjusted' : 'feasible',
    checks,
    assignments,
    lots,
    sessions,
    shopping,
    storage,
    dishes: [...new Set(assignments.map((assignment) => assignment.dishId))]
      .map((id) => catalog.dishes.find((dish) => dish.id === id))
      .filter((dish): dish is Dish => Boolean(dish)),
    components: [...new Set(lots.map((lot) => lot.componentId))]
      .map((id) => catalog.components.find((component) => component.id === id))
      .filter((component): component is Component => Boolean(component)),
    totalServings,
    totalCost,
    activeMinutes,
    elapsedMinutes,
    macros,
    macrosPerPersonDay,
    sharedPrepSavings,
    peakStorage,
    unscheduledLotIds,
  }
}

export interface SubstitutionImpact {
  dish: Dish
  plan: Plan
  costDelta: number
  activeDelta: number
  calorieDelta: number
  status: Plan['status']
  reason: string
}

export function substitutionImpacts(settings: Settings, slotId: string, current: Plan, catalog = BUILT_IN_CATALOG): SubstitutionImpact[] {
  const currentAssignment = current.assignments.find((assignment) => assignment.slotId === slotId)
  return eligibleDishes(settings, catalog).filter((dish) => dish.id !== currentAssignment?.dishId).map((dish) => {
    const plan = generatePlan({ ...settings, dishOverrides: { ...settings.dishOverrides, [slotId]: dish.id } }, catalog)
    const failed = plan.checks.filter((check) => check.status === 'fail')
    return {
      dish,
      plan,
      costDelta: plan.totalCost - current.totalCost,
      activeDelta: plan.activeMinutes - current.activeMinutes,
      calorieDelta: plan.macros.calories - current.macros.calories,
      status: plan.status,
      reason: failed.length ? failed.map((check) => check.label).join(', ') : plan.status === 'adjusted' ? 'Fits with a budget warning' : 'Fits without changing your setup',
    }
  }).sort((a, b) => {
    const rank = { feasible: 0, adjusted: 1, infeasible: 2 }
    return rank[a.status] - rank[b.status] || a.activeDelta - b.activeDelta
  })
}
