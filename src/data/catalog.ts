import Papa from 'papaparse'
import ingredientsCsv from './ingredients.csv?raw'
import componentsCsv from './components.csv?raw'
import componentIngredientsCsv from './component_ingredients.csv?raw'
import tasksCsv from './tasks.csv?raw'
import dishesCsv from './dishes.csv?raw'
import type {
  Aisle,
  Catalog,
  Component,
  ComponentIngredient,
  ComponentKind,
  Diet,
  Dish,
  Goal,
  Ingredient,
  Resource,
  TaskTemplate,
  Unit,
  Vessel,
} from '../domain/types'

export interface CatalogSources {
  ingredients: string
  components: string
  componentIngredients: string
  tasks: string
  dishes: string
}

const builtInSources: CatalogSources = {
  ingredients: ingredientsCsv,
  components: componentsCsv,
  componentIngredients: componentIngredientsCsv,
  tasks: tasksCsv,
  dishes: dishesCsv,
}

function rows(csv: string) {
  const result = Papa.parse<Record<string, string>>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
    transform: (value) => value.trim(),
  })
  if (result.errors.length) {
    throw new Error(result.errors.map((error) => `Row ${error.row ?? '?'}: ${error.message}`).join('\n'))
  }
  return result.data
}

const list = <T extends string>(value = '') => value ? value.split('|').filter(Boolean) as T[] : []
const number = (value = '') => Number(value || 0)
const nullableNumber = (value = '') => value ? Number(value) : null

export function parseCatalog(sources: CatalogSources): Catalog {
  const ingredients: Ingredient[] = rows(sources.ingredients).map((item) => ({
    id: item.id,
    name: item.name,
    aisle: item.aisle as Aisle,
    unit: item.unit as Unit,
    allergens: list(item.allergens),
  }))
  const components: Component[] = rows(sources.components).map((item) => ({
    id: item.id,
    name: item.name,
    kind: item.kind as ComponentKind,
    emoji: item.emoji,
    color: item.color,
    baseYield: number(item.baseYield),
    maxScale: number(item.maxScale),
    cost: number(item.cost),
    fridgeDays: number(item.fridgeDays),
    freezerSafe: item.freezerSafe === 'true',
    diets: list<Diet>(item.diets),
    goals: list<Goal>(item.goals),
    macros: {
      calories: number(item.calories),
      protein: number(item.protein),
      carbs: number(item.carbs),
      fat: number(item.fat),
    },
    preferredVessel: item.preferredVessel as Vessel,
    ovenTemp: nullableNumber(item.ovenTemp),
  }))
  const componentIngredients: ComponentIngredient[] = rows(sources.componentIngredients).map((item) => ({
    componentId: item.componentId,
    ingredientId: item.ingredientId,
    perServing: number(item.perServing),
  }))
  const tasks: TaskTemplate[] = rows(sources.tasks).map((item, index) => ({
    id: `${item.componentId}-${item.order || index + 1}`,
    componentId: item.componentId,
    order: number(item.order),
    title: item.title,
    instruction: item.instruction,
    duration: number(item.duration),
    active: item.active === 'true',
    resource: item.resource as Resource,
    vessel: item.vessel as Vessel,
    ovenTemp: nullableNumber(item.ovenTemp),
  }))
  const dishes: Dish[] = rows(sources.dishes).map((item) => ({
    id: item.id,
    name: item.name,
    emoji: item.emoji,
    color: item.color,
    componentIds: list(item.componentIds),
    diets: list<Diet>(item.diets),
    goals: list<Goal>(item.goals),
    assemblyMinutes: number(item.assemblyMinutes),
  }))
  return { ingredients, components, componentIngredients, tasks, dishes }
}

export const BUILT_IN_CATALOG = parseCatalog(builtInSources)

export function validateCatalog(catalog: Catalog) {
  const issues: string[] = []
  const duplicateIds = (values: { id: string }[], label: string) => {
    const seen = new Set<string>()
    values.forEach((value) => {
      if (!value.id) issues.push(`${label} has a blank ID.`)
      else if (seen.has(value.id)) issues.push(`Duplicate ${label.toLowerCase()} ID: ${value.id}.`)
      seen.add(value.id)
    })
  }
  duplicateIds(catalog.ingredients, 'Ingredient')
  duplicateIds(catalog.components, 'Component')
  duplicateIds(catalog.dishes, 'Dish')
  const ingredients = new Set(catalog.ingredients.map((item) => item.id))
  const components = new Set(catalog.components.map((item) => item.id))
  catalog.componentIngredients.forEach((link) => {
    if (!components.has(link.componentId)) issues.push(`Ingredient link references missing component: ${link.componentId}.`)
    if (!ingredients.has(link.ingredientId)) issues.push(`Ingredient link references missing ingredient: ${link.ingredientId}.`)
  })
  catalog.tasks.forEach((task) => {
    if (!components.has(task.componentId)) issues.push(`Task references missing component: ${task.componentId}.`)
    if (!task.instruction || task.duration <= 0) issues.push(`Task ${task.id} needs an instruction and positive duration.`)
  })
  catalog.components.forEach((component) => {
    if (!catalog.tasks.some((task) => task.componentId === component.id)) issues.push(`${component.name} has no cooking tasks.`)
    if (!catalog.componentIngredients.some((link) => link.componentId === component.id)) issues.push(`${component.name} has no ingredients.`)
  })
  catalog.dishes.forEach((dish) => {
    if (!dish.componentIds.length) issues.push(`${dish.name} has no components.`)
    dish.componentIds.forEach((id) => {
      if (!components.has(id)) issues.push(`${dish.name} references missing component: ${id}.`)
    })
  })
  return issues
}

function unparse(data: object[]) {
  return Papa.unparse(data, { quotes: true })
}

export function catalogToCsv(catalog: Catalog): Record<keyof CatalogSources, string> {
  return {
    ingredients: unparse(catalog.ingredients.map((item) => ({ ...item, allergens: item.allergens.join('|') }))),
    components: unparse(catalog.components.map((item) => ({
      ...item,
      diets: item.diets.join('|'),
      goals: item.goals.join('|'),
      calories: item.macros.calories,
      protein: item.macros.protein,
      carbs: item.macros.carbs,
      fat: item.macros.fat,
      macros: undefined,
      ovenTemp: item.ovenTemp ?? '',
    }))),
    componentIngredients: unparse(catalog.componentIngredients),
    tasks: unparse(catalog.tasks.map((item) => ({ ...item, ovenTemp: item.ovenTemp ?? '' }))),
    dishes: unparse(catalog.dishes.map((item) => ({
      ...item,
      componentIds: item.componentIds.join('|'),
      diets: item.diets.join('|'),
      goals: item.goals.join('|'),
    }))),
  }
}

