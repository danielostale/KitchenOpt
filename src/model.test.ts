import { describe, expect, it } from 'vitest'
import { BUILT_IN_CATALOG } from './data/catalog'
import { DEFAULT_SETTINGS, eligibleDishes, generatePlan } from './model'
import type { Settings } from './domain/types'

const copySettings = (): Settings => JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings

function onlyMeals(settings: Settings, ids: string[]) {
  settings.meals = settings.meals.map((meal) => ({ ...meal, planned: ids.includes(meal.id) }))
  settings.cookWindows = settings.cookWindows.map((window) => ({ ...window, enabled: window.day === 0, minutes: 240 }))
  return settings
}

describe('KitchenOpt planning engine', () => {
  it('starts from a usable default week', () => {
    const plan = generatePlan(copySettings())
    expect(plan.assignments).toHaveLength(10)
    expect(plan.checks.filter((check) => check.status === 'fail').map((check) => `${check.id}: ${check.summary}`)).toEqual([])
  })

  it('cooks a shared ratatouille base once for two different finished dishes', () => {
    const settings = onlyMeals(copySettings(), ['0-0', '0-1'])
    settings.dishOverrides = { '0-0': 'ratatouille_pasta', '0-1': 'ratatouille_eggs' }
    const plan = generatePlan(settings)

    const ratatouilleLots = plan.lots.filter((lot) => lot.componentId === 'ratatouille')
    expect(plan.assignments.map((assignment) => assignment.dishId)).toEqual(['ratatouille_pasta', 'ratatouille_eggs'])
    expect(ratatouilleLots).toHaveLength(1)
    expect(ratatouilleLots[0].servings).toBe(4)
  })

  it('adds marginal scaling time instead of multiplying time by servings', () => {
    const small = onlyMeals(copySettings(), ['0-0'])
    small.household = 4
    small.meals = small.meals.map((meal) => ({ ...meal, servings: 4 }))
    small.dishOverrides = { '0-0': 'ratatouille_pasta' }

    const large = onlyMeals(copySettings(), ['0-0'])
    large.household = 8
    large.meals = large.meals.map((meal) => ({ ...meal, servings: 8 }))
    large.dishOverrides = { '0-0': 'ratatouille_pasta' }

    const smallPlan = generatePlan(small)
    const largePlan = generatePlan(large)
    expect(largePlan.activeMinutes).toBeGreaterThan(smallPlan.activeMinutes)
    expect(largePlan.activeMinutes).toBeLessThan(smallPlan.activeMinutes * 2)
  })

  it('removes dishes containing an excluded ingredient', () => {
    const settings = copySettings()
    settings.excludedIngredientIds = ['eggs']
    const dishes = eligibleDishes(settings, BUILT_IN_CATALOG)
    expect(dishes.some((dish) => dish.id === 'ratatouille_eggs')).toBe(false)
    expect(dishes.some((dish) => dish.id === 'ratatouille_pasta')).toBe(true)
  })

  it('reports storage overflow when there are no containers or cold space', () => {
    const settings = onlyMeals(copySettings(), ['0-0', '1-0'])
    settings.dishOverrides = { '0-0': 'curry_rice', '1-0': 'curry_rice' }
    settings.containers = { 1: 0, 2: 0, 3: 0, 4: 0 }
    settings.fridgeCapacity = 0
    settings.freezerCapacity = 0
    const plan = generatePlan(settings)
    const storage = plan.checks.find((check) => check.id === 'storage')
    expect(storage?.status).toBe('fail')
    expect(plan.peakStorage.overflowServings).toBeGreaterThan(0)
  })

  it('treats a missing blender as a real equipment incompatibility', () => {
    const settings = onlyMeals(copySettings(), ['0-0'])
    settings.dishOverrides = { '0-0': 'butternut_soup' }
    settings.equipment.blender = false
    settings.equipment.thermomix = false
    const plan = generatePlan(settings)
    expect(plan.checks.find((check) => check.id === 'equipment')?.status).toBe('fail')
  })

  it('does not use an evening cooking window for lunch that already happened', () => {
    const settings = onlyMeals(copySettings(), ['0-0'])
    settings.cookWindows = settings.cookWindows.map((window) => ({
      ...window,
      enabled: window.day === 0,
      startLabel: '6:00 PM',
    }))
    const plan = generatePlan(settings)
    expect(plan.checks.find((check) => check.id === 'freshness')?.status).toBe('fail')
  })

  it('does not overlap oven tasks whose temperatures are incompatible', () => {
    const settings = onlyMeals(copySettings(), ['0-0', '0-1'])
    settings.dishOverrides = { '0-0': 'cannelloni', '0-1': 'salmon_tray' }
    const plan = generatePlan(settings)
    const ovenTasks = plan.sessions[0].tasks.filter((task) => task.resource === 'oven' && task.ovenTemp)
    for (const task of ovenTasks) {
      for (const other of ovenTasks) {
        if (task.id === other.id || Math.abs(task.ovenTemp! - other.ovenTemp!) <= 15) continue
        expect(task.end <= other.start || other.end <= task.start).toBe(true)
      }
    }
  })
})
