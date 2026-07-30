import { useEffect, useMemo, useState, type ReactNode } from 'react'
import CatalogAdmin from './components/CatalogAdmin'
import { BUILT_IN_CATALOG } from './data/catalog'
import type { Catalog, Check, Containers, Goal, Settings } from './domain/types'
import {
  DAYS,
  DEFAULT_SETTINGS,
  DIETS,
  formatMinutes,
  formatQuantity,
  generatePlan,
  GOALS,
  kitchenSummary,
  MEALS,
  substitutionImpacts,
} from './model'
import './App.css'

const STAGES = [
  ['Your week', 'Meals, preferences and priorities'],
  ['Your availability', 'Cooking windows, kitchen and storage'],
  ['Your plan', 'Calendar, prep, shopping and nutrition'],
] as const

type ResultTab = 'calendar' | 'prep' | 'shopping' | 'nutrition'
type PantryState = Record<string, number>

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function Toggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (checked: boolean) => void }) {
  return <button type="button" className={`toggle ${checked ? 'on' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}><span /></button>
}

function Counter({ label, note, value, min, max, onChange }: { label: string; note?: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="counter">
      <div><strong>{label}</strong>{note && <small>{note}</small>}</div>
      <div><button type="button" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button><b>{value}</b><button type="button" disabled={value >= max} onClick={() => onChange(value + 1)}>＋</button></div>
    </div>
  )
}

function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <header className="section-heading"><div><span>{eyebrow}</span><h2>{title}</h2></div>{children}</header>
}

function PrintButton({ section }: { section: ResultTab }) {
  const print = () => {
    document.body.dataset.printSection = section
    const clean = () => {
      delete document.body.dataset.printSection
      window.removeEventListener('afterprint', clean)
    }
    window.addEventListener('afterprint', clean)
    window.print()
    window.setTimeout(clean, 1000)
  }
  return <button type="button" className="print-button" onClick={print}>↗ Print this section</button>
}

function CheckPanel({ checks, onFix }: { checks: Check[]; onFix: (check: Check) => void }) {
  return (
    <div className="live-checks" aria-live="polite">
      {checks.map((check) => (
        <article key={check.id} className={check.status}>
          <i>{check.status === 'pass' ? '✓' : check.status === 'warning' ? '↗' : '!'}</i>
          <div><strong>{check.label}</strong><span>{check.summary}</span></div>
          {check.status !== 'pass' && <button type="button" onClick={() => onFix(check)}>Fix →</button>}
        </article>
      ))}
    </div>
  )
}

function App() {
  const [mode, setMode] = useState<'planner' | 'studio'>('planner')
  const [stage, setStage] = useState(0)
  const [resultTab, setResultTab] = useState<ResultTab>('calendar')
  const [ingredientSearch, setIngredientSearch] = useState('')
  const [swapSlot, setSwapSlot] = useState<string | null>(null)
  const [catalog, setCatalog] = useState<Catalog>(() => {
    try {
      const saved = localStorage.getItem('kitchenopt-catalog-v2')
      return saved ? JSON.parse(saved) as Catalog : clone(BUILT_IN_CATALOG)
    } catch {
      return clone(BUILT_IN_CATALOG)
    }
  })
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('kitchenopt-settings-v2')
      if (!saved) return clone(DEFAULT_SETTINGS)
      const parsed = JSON.parse(saved) as Partial<Settings>
      return {
        ...clone(DEFAULT_SETTINGS),
        ...parsed,
        equipment: { ...DEFAULT_SETTINGS.equipment, ...parsed.equipment },
        containers: { ...DEFAULT_SETTINGS.containers, ...parsed.containers },
        dishOverrides: { ...DEFAULT_SETTINGS.dishOverrides, ...parsed.dishOverrides },
      }
    } catch {
      return clone(DEFAULT_SETTINGS)
    }
  })
  const [pantry, setPantry] = useState<PantryState>(() => {
    try {
      return JSON.parse(localStorage.getItem('kitchenopt-pantry-v2') ?? '{}') as PantryState
    } catch {
      return {}
    }
  })

  const plan = useMemo(() => generatePlan(settings, catalog), [settings, catalog])
  const kitchen = kitchenSummary(settings.equipment)
  const plannedMeals = settings.meals.filter((meal) => meal.planned).length
  const enabledWindows = settings.cookWindows.filter((window) => window.enabled)
  const ingredients = useMemo(() => catalog.ingredients.filter((ingredient) =>
    !ingredientSearch || ingredient.name.toLowerCase().includes(ingredientSearch.toLowerCase()) || ingredient.allergens.some((allergen) => allergen.includes(ingredientSearch.toLowerCase())),
  ), [catalog.ingredients, ingredientSearch])
  const impacts = useMemo(() => swapSlot ? substitutionImpacts(settings, swapSlot, plan, catalog) : [], [swapSlot, settings, plan, catalog])

  useEffect(() => localStorage.setItem('kitchenopt-settings-v2', JSON.stringify(settings)), [settings])
  useEffect(() => localStorage.setItem('kitchenopt-catalog-v2', JSON.stringify(catalog)), [catalog])
  useEffect(() => localStorage.setItem('kitchenopt-pantry-v2', JSON.stringify(pantry)), [pantry])

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((current) => ({ ...current, [key]: value }))

  const setHousehold = (household: number) => {
    setSettings((current) => ({
      ...current,
      household,
      meals: current.meals.map((meal) => ({ ...meal, servings: meal.planned ? household : meal.servings })),
    }))
  }

  const toggleGoal = (goal: Goal) => update('goals', settings.goals.includes(goal) ? settings.goals.filter((item) => item !== goal) : [...settings.goals, goal])
  const toggleIngredient = (id: string) => update('excludedIngredientIds', settings.excludedIngredientIds.includes(id) ? settings.excludedIngredientIds.filter((item) => item !== id) : [...settings.excludedIngredientIds, id])

  const go = (next: number) => {
    setStage(Math.max(0, Math.min(2, next)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const focus = (id: string) => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)

  const fix = (check: Check) => {
    if (check.id === 'demand' || check.id === 'catalog') {
      go(0)
      focus(check.id === 'demand' ? 'meal-selection' : 'preferences')
    } else if (check.id === 'budget') {
      go(0)
      focus('budget')
    } else {
      go(1)
      focus(check.id === 'storage' ? 'storage' : check.id === 'equipment' ? 'equipment' : 'cook-windows')
    }
  }

  const reset = () => {
    if (!window.confirm('Start a new plan? Your recipe catalogue will stay unchanged.')) return
    setSettings(clone(DEFAULT_SETTINGS))
    setPantry({})
    setStage(0)
  }

  if (mode === 'studio') {
    return <CatalogAdmin catalog={catalog} onChange={setCatalog} onClose={() => setMode('planner')} />
  }

  const currentSwap = swapSlot ? plan.assignments.find((assignment) => assignment.slotId === swapSlot) : null
  const currentSwapDish = catalog.dishes.find((dish) => dish.id === currentSwap?.dishId)

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => go(0)}><i>K</i><span><strong>KitchenOpt</strong><small>Cook once. Eat brilliantly.</small></span></button>
        <div className="top-actions"><span className="device-save"><i /> Saved on this device</span><button type="button" onClick={() => setMode('studio')}>Recipe studio</button><button type="button" onClick={reset}>Start over</button></div>
      </header>

      <nav className="stage-nav" aria-label="Plan progress">
        {STAGES.map(([label, note], index) => (
          <button type="button" key={label} className={`${stage === index ? 'active' : ''} ${stage > index ? 'complete' : ''}`} onClick={() => go(index)}>
            <i>{stage > index ? '✓' : index + 1}</i><span><strong>{label}</strong><small>{note}</small></span>
          </button>
        ))}
      </nav>

      <main>
        {stage === 0 && (
          <section className="screen">
            <div className="hero">
              <span>Build the week first</span>
              <h1>Tell us what you need. We’ll handle the complexity.</h1>
              <p>Choose meals and preferences. Nothing dietary is assumed until you select it.</p>
            </div>

            <div className="two-column">
              <div className="stack">
                <article className="panel">
                  <SectionHeading eyebrow="Household" title="The shape of your week" />
                  <div className="counter-grid">
                    <Counter label="People" note="default servings per meal" value={settings.household} min={1} max={8} onChange={setHousehold} />
                    <Counter label="Finished dishes" note="more variety adds only the extra prep it requires" value={settings.variety} min={1} max={7} onChange={(value) => update('variety', value)} />
                  </div>
                  <label className="budget-field" id="budget"><span>Weekly ingredient budget</span><div><b>$</b><input type="number" min="0" value={settings.budget} onChange={(event) => update('budget', Number(event.target.value))} /></div></label>
                  <label className="inline-toggle"><span><strong>Strict budget</strong><small>Block plans that exceed this amount.</small></span><Toggle label="Strict budget" checked={settings.strictBudget} onChange={(value) => update('strictBudget', value)} /></label>
                </article>

                <article className="panel" id="preferences">
                  <SectionHeading eyebrow="Preferences" title="Diet and ingredients" />
                  <div className="choice-label"><strong>Diet</strong><small>Optional · leave blank to see every suitable dish.</small></div>
                  <div className="chip-row">
                    {DIETS.map((diet) => <button type="button" key={diet} className={settings.diet === diet ? 'selected' : ''} aria-pressed={settings.diet === diet} onClick={() => update('diet', settings.diet === diet ? null : diet)}>{settings.diet === diet ? '✓ ' : ''}{diet}</button>)}
                  </div>
                  <div className="choice-label"><strong>Priorities</strong><small>Optional · these rank dishes but never hide them.</small></div>
                  <div className="chip-row">
                    {GOALS.map((goal) => <button type="button" key={goal} className={settings.goals.includes(goal) ? 'selected' : ''} onClick={() => toggleGoal(goal)}>{settings.goals.includes(goal) ? '✓ ' : ''}{goal}</button>)}
                  </div>
                  <div className="ingredient-picker">
                    <div className="choice-label"><strong>Ingredients to avoid</strong><small>{settings.excludedIngredientIds.length ? `${settings.excludedIngredientIds.length} selected` : 'Nothing selected'}</small></div>
                    <input type="search" value={ingredientSearch} onChange={(event) => setIngredientSearch(event.target.value)} placeholder="Search ingredients or allergens…" />
                    <div className="ingredient-options">
                      {ingredients.map((ingredient) => <label key={ingredient.id}><input type="checkbox" checked={settings.excludedIngredientIds.includes(ingredient.id)} onChange={() => toggleIngredient(ingredient.id)} /><span>{ingredient.name}{ingredient.allergens.length ? <small>{ingredient.allergens.join(', ')}</small> : null}</span></label>)}
                    </div>
                  </div>
                </article>
              </div>

              <aside className="week-summary">
                <span>Your week at a glance</span><h2>{plan.totalServings} servings</h2>
                <div className="summary-ring"><strong>{plannedMeals}</strong><small>meals</small></div>
                <ul><li><span>People</span><strong>{settings.household}</strong></li><li><span>Target variety</span><strong>{settings.variety} dishes</strong></li><li><span>Compatible catalogue</span><strong>{plan.checks.find((check) => check.id === 'catalog')?.summary}</strong></li><li><span>Estimated food cost</span><strong>${Math.round(plan.totalCost)}</strong></li></ul>
                <p>Shared bases count once in prep time, even when they create several different finished dishes.</p>
              </aside>
            </div>

            <article className="panel meal-selection" id="meal-selection">
              <SectionHeading eyebrow="Meal calendar" title="Which meals should KitchenOpt cover?"><span className="pill">{plannedMeals} selected</span></SectionHeading>
              <div className="meal-week">
                {DAYS.map((day, dayIndex) => (
                  <div className="meal-day" key={day}>
                    <strong>{day.slice(0, 3)}</strong>
                    {MEALS.map((meal, mealIndex) => {
                      const slot = settings.meals.find((item) => item.day === dayIndex && item.meal === mealIndex)!
                      return <button type="button" key={meal} className={slot.planned ? 'selected' : ''} onClick={() => update('meals', settings.meals.map((item) => item.id === slot.id ? { ...item, planned: !item.planned, servings: settings.household } : item))}><span>{meal}</span><small>{slot.planned ? `${slot.servings} servings` : 'Not planned'}</small></button>
                    })}
                  </div>
                ))}
              </div>
            </article>

            <CheckPanel checks={plan.checks.slice(0, 2).concat(plan.checks.find((check) => check.id === 'budget')!)} onFix={fix} />
          </section>
        )}

        {stage === 1 && (
          <section className="screen">
            <div className="hero">
              <span>Availability and capacity</span>
              <h1>When can you cook, and what can your kitchen handle?</h1>
              <p>Your kitchen profile stays saved. Most weeks you only need to change the cooking windows.</p>
            </div>

            <article className="panel" id="cook-windows">
              <SectionHeading eyebrow="Cooking windows" title="When can prep happen?"><span className="pill">{enabledWindows.length} sessions · {formatMinutes(enabledWindows.reduce((sum, window) => sum + window.minutes, 0))}</span></SectionHeading>
              <div className="window-grid">
                {settings.cookWindows.map((window) => (
                  <article key={window.id} className={window.enabled ? 'enabled' : ''}>
                    <header><strong>{DAYS[window.day]}</strong><Toggle label={`Cook ${DAYS[window.day]}`} checked={window.enabled} onChange={(enabled) => update('cookWindows', settings.cookWindows.map((item) => item.id === window.id ? { ...item, enabled } : item))} /></header>
                    <label><span>Start</span><input disabled={!window.enabled} value={window.startLabel} onChange={(event) => update('cookWindows', settings.cookWindows.map((item) => item.id === window.id ? { ...item, startLabel: event.target.value } : item))} /></label>
                    <label><span>Time</span><select disabled={!window.enabled} value={window.minutes} onChange={(event) => update('cookWindows', settings.cookWindows.map((item) => item.id === window.id ? { ...item, minutes: Number(event.target.value) } : item))}>{[30,45,60,75,90,120,150,180,240].map((minutes) => <option key={minutes} value={minutes}>{formatMinutes(minutes)}</option>)}</select></label>
                  </article>
                ))}
              </div>
            </article>

            <div className="two-column capacity-columns">
              <article className="panel" id="equipment">
                <SectionHeading eyebrow="Saved kitchen profile" title="Equipment and utensils"><span className="pill">{kitchen.stoveTasks} stovetop tasks at once</span></SectionHeading>
                <div className="counter-grid">
                  <Counter label="Burners" value={settings.equipment.burners} min={0} max={8} onChange={(burners) => update('equipment', { ...settings.equipment, burners })} />
                  <Counter label="Large pots" note="up to 8 servings" value={settings.equipment.largePots} min={0} max={5} onChange={(largePots) => update('equipment', { ...settings.equipment, largePots })} />
                  <Counter label="Small pots" note="up to 4 servings" value={settings.equipment.smallPots} min={0} max={5} onChange={(smallPots) => update('equipment', { ...settings.equipment, smallPots })} />
                  <Counter label="Large pans" note="up to 4 servings" value={settings.equipment.largePans} min={0} max={5} onChange={(largePans) => update('equipment', { ...settings.equipment, largePans })} />
                  <Counter label="Small pans" note="up to 2 servings" value={settings.equipment.smallPans} min={0} max={5} onChange={(smallPans) => update('equipment', { ...settings.equipment, smallPans })} />
                </div>
                <div className="equipment-toggles">
                  <label><span><strong>Oven</strong><small>Compatible temperatures can share it.</small></span><Toggle label="Oven" checked={settings.equipment.oven} onChange={(oven) => update('equipment', { ...settings.equipment, oven })} /></label>
                  {settings.equipment.oven && <div className="counter-grid compact"><Counter label="Usable levels" value={settings.equipment.ovenLevels} min={0} max={5} onChange={(ovenLevels) => update('equipment', { ...settings.equipment, ovenLevels })} /><Counter label="Trays" value={settings.equipment.ovenTrays} min={0} max={6} onChange={(ovenTrays) => update('equipment', { ...settings.equipment, ovenTrays })} /></div>}
                  <label><span><strong>Microwave</strong><small>Reheating and defrosting.</small></span><Toggle label="Microwave" checked={settings.equipment.microwave} onChange={(microwave) => update('equipment', { ...settings.equipment, microwave })} /></label>
                  <label><span><strong>Blender</strong><small>Soups and sauces.</small></span><Toggle label="Blender" checked={settings.equipment.blender} onChange={(blender) => update('equipment', { ...settings.equipment, blender })} /></label>
                  <label><span><strong>Thermomix</strong><small>Counts as a blender and cooking appliance.</small></span><Toggle label="Thermomix" checked={settings.equipment.thermomix} onChange={(thermomix) => update('equipment', { ...settings.equipment, thermomix })} /></label>
                </div>
              </article>

              <article className="panel" id="storage">
                <SectionHeading eyebrow="Storage" title="Containers and cold space"><span className={`pill ${plan.peakStorage.overflowServings ? 'error' : ''}`}>{plan.peakStorage.overflowServings ? `${plan.peakStorage.overflowServings} servings over` : 'Fits'}</span></SectionHeading>
                <p className="panel-note">KitchenOpt tracks when each preparation is cooked and consumed, so containers are released during the week.</p>
                <div className="container-grid">
                  {([1, 2, 3, 4] as const).map((size) => <Counter key={size} label={`${size}-serving boxes`} value={settings.containers[size]} min={0} max={20} onChange={(value) => update('containers', { ...settings.containers, [size]: value } as Containers)} />)}
                </div>
                <div className="counter-grid cold-space">
                  <Counter label="Fridge space" note="servings at the same time" value={settings.fridgeCapacity} min={0} max={60} onChange={(value) => update('fridgeCapacity', value)} />
                  <Counter label="Freezer space" note="servings at the same time" value={settings.freezerCapacity} min={0} max={60} onChange={(value) => update('freezerCapacity', value)} />
                </div>
                <div className="storage-peak">
                  <div><span>Peak moment</span><strong>{plan.peakStorage.label}</strong></div>
                  <div><span>Containers</span><strong>{plan.peakStorage.containerCount}</strong></div>
                  <div><span>Fridge</span><strong>{plan.peakStorage.fridgeServings}</strong></div>
                  <div><span>Freezer</span><strong>{plan.peakStorage.freezerServings}</strong></div>
                </div>
              </article>
            </div>

            <CheckPanel checks={plan.checks.filter((check) => !['demand','catalog'].includes(check.id))} onFix={fix} />
          </section>
        )}

        {stage === 2 && (
          <section className="screen results-screen">
            <div className={`plan-hero ${plan.status}`}>
              <div><span>{plan.status === 'feasible' ? 'Plan ready' : plan.status === 'adjusted' ? 'Plan ready with one warning' : 'Plan needs an adjustment'}</span><h1>{plan.status === 'infeasible' ? 'Here is exactly what is blocking the week.' : 'Your optimized week is ready.'}</h1><p>{plan.dishes.length} finished dishes built from {plan.components.length} preparations. Shared bases save about {formatMinutes(plan.sharedPrepSavings)} of hands-on work.</p></div>
              <div className="plan-metrics"><div><strong>{formatMinutes(plan.activeMinutes)}</strong><small>hands-on</small></div><div><strong>{formatMinutes(plan.elapsedMinutes)}</strong><small>elapsed</small></div><div><strong>${Math.round(plan.totalCost)}</strong><small>estimated</small></div></div>
            </div>

            {plan.status === 'infeasible' && <CheckPanel checks={plan.checks.filter((check) => check.status === 'fail')} onFix={fix} />}

            <nav className="result-tabs" aria-label="Plan sections">
              {([['calendar','Calendar'],['prep','How to cook'],['shopping','Shopping list'],['nutrition','Nutrition']] as const).map(([id, label]) => <button type="button" key={id} className={resultTab === id ? 'active' : ''} onClick={() => setResultTab(id)}>{label}</button>)}
            </nav>

            {resultTab === 'calendar' && (
              <section className="print-section" data-section="calendar">
                <SectionHeading eyebrow="Weekly calendar" title="What you’ll eat"><PrintButton section="calendar" /></SectionHeading>
                <div className="menu-calendar">
                  {DAYS.map((day, dayIndex) => (
                    <article key={day}>
                      <header><strong>{day}</strong><span>{plan.assignments.filter((assignment) => assignment.day === dayIndex).length} meals</span></header>
                      {plan.assignments.filter((assignment) => assignment.day === dayIndex).map((assignment) => {
                        const dish = catalog.dishes.find((item) => item.id === assignment.dishId)
                        const shared = dish?.componentIds.some((componentId) => plan.dishes.filter((item) => item.id !== dish.id).some((item) => item.componentIds.includes(componentId)))
                        return <div className="menu-item" key={assignment.slotId}><i style={{ background: `${dish?.color}22` }}>{dish?.emoji}</i><div><small>{MEALS[assignment.meal]} · {assignment.servings} servings</small><strong>{dish?.name || 'No compatible dish'}</strong><span>{assignment.storage === 'fresh' ? 'Cooked for this day' : assignment.storage === 'fridge' ? 'Refrigerated · reheat or assemble' : 'Defrost overnight · reheat'}</span>{shared && <em>Shares a batch-cooked base</em>}</div>{dish && <button type="button" onClick={() => setSwapSlot(assignment.slotId)}>Change</button>}</div>
                      })}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {resultTab === 'prep' && (
              <section className="print-section" data-section="prep">
                <SectionHeading eyebrow="Executable cooking plan" title="Your prep timeline"><PrintButton section="prep" /></SectionHeading>
                <div className="prep-intro"><strong>Tasks that overlap are shown at the same time.</strong><span>The scheduler checks hands-on work, burners, vessels, oven trays and oven-temperature compatibility.</span></div>
                <div className="session-list">
                  {plan.sessions.map((session, sessionIndex) => (
                    <article className={`session-card ${session.elapsed > session.available ? 'over' : ''}`} key={session.id}>
                      <header><div><i>{sessionIndex + 1}</i><span><small>{DAYS[session.day]} · {session.startLabel}</small><strong>{formatMinutes(session.elapsed)} elapsed · {formatMinutes(session.activeMinutes)} hands-on</strong></span></div><b>{session.available >= session.elapsed ? `${formatMinutes(session.available - session.elapsed)} spare` : `${formatMinutes(session.elapsed - session.available)} over`}</b></header>
                      <div className="task-timeline">
                        {session.tasks.map((task) => {
                          const component = catalog.components.find((item) => item.id === task.componentId)
                          const simultaneous = session.tasks.some((other) => other.id !== task.id && other.start < task.end && other.end > task.start)
                          return <div className={`timeline-task ${task.active ? 'active-task' : 'passive-task'}`} key={task.id}><time>{formatMinutes(task.start)}–{formatMinutes(task.end)}</time><i>{component?.emoji}</i><div><small>{component?.name} · {task.servings} servings</small><strong>{task.title}</strong><p>{task.instruction}</p><span>{task.active ? 'Hands-on' : 'Runs by itself'}{task.resource !== 'none' ? ` · ${task.resource}` : ''}{task.vessel !== 'none' ? ` · ${task.vessel.replace(/([A-Z])/g, ' $1').toLowerCase()}` : ''}{task.ovenTemp ? ` · ${task.ovenTemp}°F` : ''}{simultaneous ? ' · parallel task' : ''}</span></div></div>
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {resultTab === 'shopping' && (
              <section className="print-section" data-section="shopping">
                <SectionHeading eyebrow="Editable shopping list" title="Buy only what you need"><PrintButton section="shopping" /></SectionHeading>
                <div className="shopping-intro"><span>Enter what is already at home. The amount to buy updates automatically, and completed items are excluded from print.</span><button type="button" onClick={() => setPantry(Object.fromEntries(plan.shopping.map((item) => [item.ingredientId, item.quantity])))}>Mark everything as stocked</button></div>
                <div className="shopping-layout">
                  {[...new Set(plan.shopping.map((item) => item.aisle))].map((aisle) => (
                    <article className="shopping-group" key={aisle}>
                      <header><strong>{aisle}</strong><span>{plan.shopping.filter((item) => item.aisle === aisle && (pantry[item.ingredientId] ?? 0) < item.quantity).length} to buy</span></header>
                      {plan.shopping.filter((item) => item.aisle === aisle).map((item) => {
                        const onHand = pantry[item.ingredientId] ?? 0
                        const buy = Math.max(0, item.quantity - onHand)
                        return <div className={`shopping-item ${!buy ? 'stocked' : ''}`} key={item.ingredientId}><label className="have-check"><input type="checkbox" checked={!buy} onChange={(event) => setPantry({ ...pantry, [item.ingredientId]: event.target.checked ? item.quantity : 0 })} /><span>{item.name}</span></label><label className="on-hand"><span>Have</span><input type="number" min="0" step={item.unit === 'unit' ? 1 : 50} value={onHand || ''} placeholder="0" onChange={(event) => setPantry({ ...pantry, [item.ingredientId]: Math.max(0, Number(event.target.value)) })} /><small>{item.unit}</small></label><strong>{buy ? formatQuantity(buy, item.unit) : 'Already have'}</strong></div>
                      })}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {resultTab === 'nutrition' && (
              <section className="print-section" data-section="nutrition">
                <SectionHeading eyebrow="Estimated nutrition" title="Macros you can actually interpret"><PrintButton section="nutrition" /></SectionHeading>
                <p className="nutrition-note">Estimates are based on the values in your recipe catalogue, not a clinical nutrition database.</p>
                <div className="macro-hero">
                  <div><span>Average per person, per planned day</span><strong>{Math.round(plan.macrosPerPersonDay.calories)} kcal</strong></div>
                  <div><strong>{Math.round(plan.macrosPerPersonDay.protein)}g</strong><span>protein</span></div><div><strong>{Math.round(plan.macrosPerPersonDay.carbs)}g</strong><span>carbohydrate</span></div><div><strong>{Math.round(plan.macrosPerPersonDay.fat)}g</strong><span>fat</span></div>
                </div>
                <div className="dish-nutrition">
                  {plan.dishes.map((dish) => {
                    const components = dish.componentIds.map((id) => catalog.components.find((item) => item.id === id)).filter(Boolean)
                    const macros = components.reduce((total, component) => ({ calories: total.calories + (component?.macros.calories ?? 0), protein: total.protein + (component?.macros.protein ?? 0), carbs: total.carbs + (component?.macros.carbs ?? 0), fat: total.fat + (component?.macros.fat ?? 0) }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
                    return <article key={dish.id}><i style={{ background: `${dish.color}22` }}>{dish.emoji}</i><div><strong>{dish.name}</strong><span>Per serving</span></div><b>{Math.round(macros.calories)} kcal</b><small>{Math.round(macros.protein)}g P · {Math.round(macros.carbs)}g C · {Math.round(macros.fat)}g F</small></article>
                  })}
                </div>
              </section>
            )}
          </section>
        )}
      </main>

      <footer className="bottom-actions">
        <button type="button" className="secondary" disabled={stage === 0} onClick={() => go(stage - 1)}>← Back</button>
        <span>{STAGES[stage][1]}</span>
        {stage < 2 && <button type="button" className="primary" onClick={() => go(stage + 1)}>{stage === 1 ? 'Build my plan' : 'Continue'} →</button>}
      </footer>

      {swapSlot && currentSwap && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setSwapSlot(null) }}>
          <section className="swap-modal" role="dialog" aria-modal="true" aria-labelledby="swap-title">
            <header><div><span>Recipe replacement</span><h2 id="swap-title">Change {currentSwapDish?.name}</h2><p>KitchenOpt recalculates time, equipment, storage, budget and macros before you confirm.</p></div><button type="button" aria-label="Close" onClick={() => setSwapSlot(null)}>×</button></header>
            {!impacts.some((impact) => impact.status !== 'infeasible') && <div className="no-swaps"><strong>This meal has to stay as it is for now.</strong><span>Every alternative breaks at least one current constraint. Add time, equipment or storage to unlock more options.</span></div>}
            <div className="swap-list">
              {impacts.map((impact) => {
                const sharesBase = currentSwapDish?.componentIds.some((id) => impact.dish.componentIds.includes(id))
                return <article key={impact.dish.id} className={impact.status}><i style={{ background: `${impact.dish.color}22` }}>{impact.dish.emoji}</i><div><strong>{impact.dish.name}</strong><span>{impact.reason}</span><small>{impact.activeDelta >= 0 ? '+' : '−'}{formatMinutes(Math.abs(impact.activeDelta))} hands-on · {impact.costDelta >= 0 ? '+' : '−'}${Math.abs(impact.costDelta).toFixed(0)} · {impact.calorieDelta >= 0 ? '+' : '−'}{Math.abs(Math.round(impact.calorieDelta / Math.max(1, currentSwap.servings)))} kcal/serving</small>{sharesBase && <em>Shares a preparation with the current dish</em>}</div><button type="button" disabled={impact.status === 'infeasible'} onClick={() => { update('dishOverrides', { ...settings.dishOverrides, [swapSlot]: impact.dish.id }); setSwapSlot(null) }}>{impact.status === 'infeasible' ? 'Doesn’t fit' : 'Use this'}</button></article>
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
