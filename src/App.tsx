import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  DAY_NAMES,
  DEFAULT_SETTINGS,
  eligibleRecipes,
  LIFESTYLE_GOALS,
  MEALS,
  MINIMUM_BUDGET_PER_SERVING,
  MINUTES_PER_SERVING,
  NUTRITION_GOALS,
  formatMinutes,
  generatePlan,
  stovetopCapacity,
  type Containers,
  type Diet,
  type Goal,
  type Settings,
  type Slot,
} from './model'
import './App.css'

const STEPS = [
  ['Your goals', 'People, priorities & budget'],
  ['Meal calendar', 'Plan meals & cooking time'],
  ['Your kitchen', 'Equipment & containers'],
  ['Feasibility', 'Check the week can work'],
  ['Your plan', 'Menu, prep & shopping'],
] as const

const DIETS: Array<[Diet, string]> = [
  ['Vegetarian', 'Plant-based, eggs and dairy'],
  ['Vegan', 'Fully plant-based'],
  ['Pescatarian', 'Vegetarian plus seafood'],
  ['No restrictions', 'All recipe types'],
]

function Toggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (value: boolean) => void }) {
  return <button type="button" className={`toggle ${checked ? 'on' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}><span /></button>
}

function Counter({ label, note, value, min, max, onChange }: { label: string; note?: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="counter-control">
      <div><strong>{label}</strong>{note && <small>{note}</small>}</div>
      <div className="counter-buttons">
        <button type="button" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <b>{value}</b>
        <button type="button" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
    </div>
  )
}

function Choice({ selected, label, note, priority, onClick }: { selected: boolean; label: string; note?: string; priority?: number; onClick: () => void }) {
  return (
    <button type="button" className={`choice ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      <span>{priority ?? (selected ? '✓' : '')}</span>
      <div><strong>{label}</strong>{note && <small>{note}</small>}</div>
    </button>
  )
}

function SectionTitle({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return <div className="section-title"><div><span>{kicker}</span><h2>{title}</h2></div>{children}</div>
}

type FixAction = { label: string; step: number; target: string }

function App() {
  const [step, setStep] = useState(0)
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('kitchenopt-settings')
      if (!saved) return DEFAULT_SETTINGS
      const parsed = JSON.parse(saved) as Partial<Settings>
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        equipment: { ...DEFAULT_SETTINGS.equipment, ...parsed.equipment },
        containers: { ...DEFAULT_SETTINGS.containers, ...parsed.containers },
        recipeOverrides: { ...DEFAULT_SETTINGS.recipeOverrides, ...parsed.recipeOverrides },
      }
    } catch {
      return DEFAULT_SETTINGS
    }
  })
  const [generated, setGenerated] = useState(false)
  const [goalLimit, setGoalLimit] = useState<'nutritionGoals' | 'lifestyleGoals' | null>(null)
  const [focusTarget, setFocusTarget] = useState<string | null>(null)
  const [lastChangedSlot, setLastChangedSlot] = useState<string | null>(null)
  const plan = useMemo(() => generatePlan(settings), [settings])
  const plannedMeals = settings.calendar.filter((slot) => slot.planned).length
  const cookWindows = settings.calendar.filter((slot) => slot.canCook && slot.minutes).length
  const availableMinutes = settings.calendar.reduce((sum, slot) => sum + (slot.canCook ? slot.minutes : 0), 0)
  const minimumMinutes = plan.totalServings * MINUTES_PER_SERVING
  const minimumBudget = plan.totalServings * MINIMUM_BUDGET_PER_SERVING
  const timeCheck = plan.checks.find((check) => check.id === 'time')
  const budgetCheck = plan.checks.find((check) => check.id === 'budget')
  const stove = stovetopCapacity(settings.equipment)
  const storageCapacity = Object.entries(settings.containers).reduce((sum, [size, count]) => sum + Number(size) * count, 0)
  const alternatives = useMemo(() => eligibleRecipes(settings), [settings.diet, settings.equipment])

  useEffect(() => {
    localStorage.setItem('kitchenopt-settings', JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    if (!focusTarget) return
    const target = document.querySelector<HTMLElement>(`[data-focus-target="${focusTarget}"]`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    target?.focus({ preventScroll: true })
    setFocusTarget(null)
  }, [focusTarget, step])

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
    setGenerated(false)
  }

  const updateSlot = (id: string, patch: Partial<Slot>) => {
    update('calendar', settings.calendar.map((slot) => slot.id === id ? { ...slot, ...patch } : slot))
  }

  const changeRecipe = (slotId: string, recipeId: string) => {
    setSettings((current) => ({ ...current, recipeOverrides: { ...current.recipeOverrides, [slotId]: recipeId } }))
    setLastChangedSlot(slotId)
    setGenerated(true)
  }

  const setHousehold = (household: number) => {
    setSettings((current) => ({
      ...current,
      household,
      calendar: current.calendar.map((slot) => ({ ...slot, servings: slot.planned ? household : slot.servings })),
    }))
  }

  const toggleGoal = (key: 'nutritionGoals' | 'lifestyleGoals', goal: Goal) => {
    const values = settings[key]
    if (values.includes(goal)) {
      setGoalLimit(null)
      update(key, values.filter((item) => item !== goal))
    } else if (values.length < 3) {
      setGoalLimit(null)
      update(key, [...values, goal])
    } else {
      setGoalLimit(key)
    }
  }

  const reset = () => {
    setSettings(DEFAULT_SETTINGS)
    setGenerated(false)
    setStep(0)
    localStorage.removeItem('kitchenopt-settings')
  }

  const go = (next: number) => {
    setStep(Math.min(4, Math.max(0, next)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const generate = () => {
    setGenerated(true)
    go(4)
  }

  const fixCheck = (action: FixAction) => {
    setFocusTarget(action.target)
    go(action.step)
  }

  const checkActions = (id: string): FixAction[] => {
    const servingReduction = Math.ceil(Math.max(0, minimumMinutes - availableMinutes) / MINUTES_PER_SERVING)
    switch (id) {
      case 'demand': return [{ label: 'Plan meals', step: 1, target: 'meal-plan' }]
      case 'time': return [
        { label: `Add ${formatMinutes(Math.max(15, minimumMinutes - availableMinutes))}`, step: 1, target: 'cooking-time' },
        { label: `Remove ${Math.max(1, servingReduction)} serving${servingReduction === 1 ? '' : 's'}`, step: 1, target: 'meal-servings' },
      ]
      case 'equipment': return [{ label: 'Update equipment', step: 2, target: 'equipment' }]
      case 'containers': return [{ label: 'Add containers', step: 2, target: 'containers' }]
      case 'freshness': return [{ label: 'Add a cooking window', step: 1, target: 'cooking-time' }]
      case 'budget': return [
        { label: `Set budget to $${minimumBudget}`, step: 0, target: 'budget' },
        { label: 'Reduce servings', step: 1, target: 'meal-servings' },
      ]
      default: return []
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => go(0)}>
          <span className="brand-mark">K</span>
          <span><strong>KitchenOpt</strong><small>Cook once. Eat brilliantly.</small></span>
        </button>
        <div className="top-actions">
          <span className="saved"><i /> Saved</span>
          <button type="button" className="link-button" onClick={reset}>Start over</button>
          <span className="avatar">DO</span>
        </div>
      </header>

      <div className="mobile-progress">
        <span>Step {step + 1} of 5</span><strong>{STEPS[step][0]}</strong>
        <div><i style={{ width: `${(step + 1) * 20}%` }} /></div>
      </div>

      <div className="layout">
        <aside className="sidebar">
          <span className="nav-kicker">Plan setup</span>
          <nav>
            {STEPS.map(([label, note], index) => (
              <button key={label} type="button" className={`${step === index ? 'active' : ''} ${step > index ? 'complete' : ''}`} onClick={() => go(index)}>
                <span>{step > index ? '✓' : index + 1}</span>
                <div><strong>{label}</strong><small>{note}</small></div>
              </button>
            ))}
          </nav>
          <div className="side-note"><i>i</i><div><strong>Plans stay on this device</strong><small>Your setup saves automatically.</small></div></div>
        </aside>

        <main>
          {step === 0 && (
            <section className="screen">
              <div className="hero-copy">
                <span>Your cooking profile</span>
                <h1>Let&apos;s build a week that fits your life.</h1>
                <p>Tell KitchenOpt what matters. We&apos;ll balance variety, time, capacity and cost.</p>
              </div>

              <div className="stack">
                <article className="card">
                  <SectionTitle kicker="Household" title="How much food do you need?" />
                  <div className="two-controls">
                    <Counter label="People" note="servings per meal" value={settings.household} min={1} max={8} onChange={setHousehold} />
                    <Counter label="Target variety" note="distinct recipes" value={settings.variety} min={1} max={7} onChange={(value) => update('variety', value)} />
                  </div>
                  <label className="budget" data-focus-target="budget" tabIndex={-1}>
                    <span>Weekly ingredient budget</span>
                    <div><b>$</b><input type="number" min={minimumBudget} max="500" value={settings.budget} onChange={(event) => update('budget', Math.max(0, Number(event.target.value)))} /></div>
                  </label>
                  <p className={`budget-guardrail ${settings.budget < minimumBudget ? 'error' : ''}`}>Minimum order: ${MINIMUM_BUDGET_PER_SERVING} per serving · ${minimumBudget} for this plan.</p>
                  <div className="inline-setting">
                    <div><strong>Make this a strict limit</strong><small>Otherwise it remains a planning target.</small></div>
                    <Toggle label="Strict weekly budget" checked={settings.strictBudget} onChange={(value) => update('strictBudget', value)} />
                  </div>
                </article>

                <article className="card">
                  <SectionTitle kicker="Food style" title="Choose your recipe pool" />
                  <div className="choice-grid">
                    {DIETS.map(([diet, note]) => <Choice key={diet} selected={settings.diet === diet} label={diet} note={note} onClick={() => update('diet', diet)} />)}
                  </div>
                </article>
              </div>

              <div className="goals-grid">
                <article className="card">
                  <SectionTitle kicker="Nutrition goals" title="Pick 1–3 priorities"><span className="count-pill">{settings.nutritionGoals.length}/3</span></SectionTitle>
                  <div className="choice-grid">{NUTRITION_GOALS.map((goal) => <Choice key={goal} selected={settings.nutritionGoals.includes(goal)} priority={settings.nutritionGoals.indexOf(goal) + 1 || undefined} label={goal} onClick={() => toggleGoal('nutritionGoals', goal)} />)}</div>
                  {goalLimit === 'nutritionGoals' && <p className="limit-message" role="status">Has llegado al límite</p>}
                </article>
                <article className="card">
                  <SectionTitle kicker="Lifestyle goals" title="Pick 1–3 priorities"><span className="count-pill">{settings.lifestyleGoals.length}/3</span></SectionTitle>
                  <div className="choice-grid">{LIFESTYLE_GOALS.map((goal) => <Choice key={goal} selected={settings.lifestyleGoals.includes(goal)} priority={settings.lifestyleGoals.indexOf(goal) + 1 || undefined} label={goal} onClick={() => toggleGoal('lifestyleGoals', goal)} />)}</div>
                  {goalLimit === 'lifestyleGoals' && <p className="limit-message" role="status">Has llegado al límite</p>}
                </article>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="screen">
              <div className="hero-copy wide">
                <div><span>Meal calendar</span><h1>When do you need food—and when can you cook?</h1><p>Every choice is visible below. Planning a meal and having time to cook are separate, and each serving needs at least {MINUTES_PER_SERVING} minutes.</p></div>
                <div className="legend"><span><i className="meal-dot" /> Meal planned</span><span><i className="cook-dot" /> Can cook</span></div>
              </div>

              <div className="calendar">
                {DAY_NAMES.map((day, dayIndex) => (
                  <article className="day-card" key={day}>
                    <header><strong>{day}</strong><small>{settings.calendar.filter((slot) => slot.day === dayIndex && slot.planned).length} meals</small></header>
                    {settings.calendar.filter((slot) => slot.day === dayIndex).map((slot) => (
                        <div className={`meal-slot ${slot.planned ? 'planned' : ''}`} key={slot.id} data-focus-target={slot.planned ? 'meal-servings' : 'meal-plan'} tabIndex={-1}>
                        <div className="meal-name"><span>{MEALS[slot.meal][0]}</span><strong>{MEALS[slot.meal]}</strong></div>
                        <div className="slot-toggle"><span>Planned</span><Toggle label={`${day} ${MEALS[slot.meal]} planned`} checked={slot.planned} onChange={(planned) => updateSlot(slot.id, { planned, servings: planned ? settings.household : slot.servings })} /></div>
                        <div className="slot-toggle" data-focus-target="cooking-time" tabIndex={-1}><span>Can cook</span><Toggle label={`Can cook ${day} ${MEALS[slot.meal]}`} checked={slot.canCook} onChange={(canCook) => updateSlot(slot.id, { canCook, minutes: canCook ? Math.max(15, slot.minutes) : 0 })} /></div>
                        <div className="slot-details">
                          <label><span>Servings</span><select disabled={!slot.planned} value={slot.servings} onChange={(event) => updateSlot(slot.id, { servings: Number(event.target.value) })}>{[1,2,3,4,5,6,7,8].map((n) => <option key={n}>{n}</option>)}</select></label>
                          <label><span>Cooking time</span><select disabled={!slot.canCook} value={slot.minutes || 15} onChange={(event) => updateSlot(slot.id, { minutes: Number(event.target.value) })}>{[15,30,45,60,75,90,120,150,180,240].map((n) => <option value={n} key={n}>{formatMinutes(n)}</option>)}</select></label>
                        </div>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
              <div className="calendar-summary">
                <div><strong>{plannedMeals}</strong><span>meals planned</span></div>
                <div><strong>{plan.totalServings}</strong><span>servings required</span></div>
                <div><strong>{cookWindows}</strong><span>cooking windows</span></div>
                <div><strong>{formatMinutes(availableMinutes)}</strong><span>time available</span></div>
              </div>
              <div className="calendar-guardrails" aria-live="polite">
                <div className={timeCheck?.status === 'fail' ? 'error' : 'success'}><strong>{timeCheck?.status === 'fail' ? 'Time incompatibility' : 'Time works'}</strong><span>{formatMinutes(availableMinutes)} available · {formatMinutes(minimumMinutes)} minimum for {plan.totalServings} servings.</span>{timeCheck?.status === 'fail' && <small>Add {formatMinutes(minimumMinutes - availableMinutes)} or reduce the number of servings.</small>}</div>
                <div className={budgetCheck?.status === 'fail' ? 'error' : 'success'}><strong>{budgetCheck?.status === 'fail' ? 'Minimum order not met' : 'Minimum order works'}</strong><span>${settings.budget} set · ${minimumBudget} minimum for {plan.totalServings} servings.</span>{budgetCheck?.status === 'fail' && <small>Increase the budget or reduce planned servings.</small>}</div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="screen">
              <div className="hero-copy"><span>Kitchen capacity</span><h1>Tell us exactly what you can cook with.</h1><p>Tell us the burners and utensils you actually have. KitchenOpt then works out what can cook at the same time and what needs another run.</p></div>
              <div className="kitchen-layout">
                <div className="stack">
                  <article className="card" data-focus-target="equipment" tabIndex={-1}>
                    <SectionTitle kicker="Cooking equipment" title="Your kitchen setup" />
                    <div className="equipment-list">
                      <div className="equipment-row"><i>♨</i><div><strong>Stovetop</strong><small>How many burners can you use at once?</small></div><Counter label="Burners" value={settings.equipment.burners} min={0} max={8} onChange={(burners) => update('equipment', { ...settings.equipment, burners })} /></div>
                      <div className="cookware-inventory">
                        <div className="cookware-heading"><strong>Pots and pans</strong><small>Set the actual utensils you can put on the stove.</small></div>
                        <div className="cookware-grid">
                          <Counter label="Small pots" note="up to 4 servings each" value={settings.equipment.smallPots} min={0} max={6} onChange={(smallPots) => update('equipment', { ...settings.equipment, smallPots })} />
                          <Counter label="Large pots" note="up to 8 servings each" value={settings.equipment.largePots} min={0} max={6} onChange={(largePots) => update('equipment', { ...settings.equipment, largePots })} />
                          <Counter label="Small pans" note="up to 2 servings each" value={settings.equipment.smallPans} min={0} max={6} onChange={(smallPans) => update('equipment', { ...settings.equipment, smallPans })} />
                          <Counter label="Large pans" note="up to 4 servings each" value={settings.equipment.largePans} min={0} max={6} onChange={(largePans) => update('equipment', { ...settings.equipment, largePans })} />
                        </div>
                      </div>
                      <div className="equipment-row"><i>▣</i><div><strong>Oven</strong><small>Roasting and tray-bake capacity</small></div><Toggle label="Oven available" checked={settings.equipment.oven} onChange={(oven) => update('equipment', { ...settings.equipment, oven })} /></div>
                      {settings.equipment.oven && <div className="capacity-row"><span>Oven capacity</span><input type="range" min="2" max="16" step="2" value={settings.equipment.ovenCapacity} onChange={(event) => update('equipment', { ...settings.equipment, ovenCapacity: Number(event.target.value) })} /><strong>{settings.equipment.ovenCapacity} servings</strong></div>}
                      <div className="equipment-row"><i>▤</i><div><strong>Microwave</strong><small>Reheating and defrosting</small></div><Toggle label="Microwave available" checked={settings.equipment.microwave} onChange={(microwave) => update('equipment', { ...settings.equipment, microwave })} /></div>
                      <div className="equipment-row"><i>◉</i><div><strong>Blender</strong><small>Soups, sauces and dressings</small></div><Toggle label="Blender available" checked={settings.equipment.blender} onChange={(blender) => update('equipment', { ...settings.equipment, blender })} /></div>
                      <div className="equipment-row"><i>T</i><div><strong>Thermomix</strong><small>Blending and active cooking</small></div><Toggle label="Thermomix available" checked={settings.equipment.thermomix} onChange={(thermomix) => update('equipment', { ...settings.equipment, thermomix })} /></div>
                    </div>
                  </article>

                  <article className="card" data-focus-target="containers" tabIndex={-1}>
                    <SectionTitle kicker="Storage" title="Food containers"><span className="count-pill">{storageCapacity} portions</span></SectionTitle>
                    <p className="card-note">Enter how many containers you own. A container becomes available again after its meal.</p>
                    <div className="container-grid">
                      {([1,2,3,4] as const).map((size) => (
                        <div className="container-card" key={size}>
                          <div className={`container-shape s${size}`}>{size}</div><strong>{size} person{size > 1 ? 's' : ''}</strong>
                          <div className="mini-counter"><button type="button" disabled={!settings.containers[size]} onClick={() => update('containers', { ...settings.containers, [size]: Math.max(0, settings.containers[size] - 1) } as Containers)}>−</button><span>{settings.containers[size]}</span><button type="button" onClick={() => update('containers', { ...settings.containers, [size]: settings.containers[size] + 1 } as Containers)}>+</button></div>
                        </div>
                      ))}
                    </div>
                  </article>
                </div>

                <aside className="snapshot capacity-preview">
                  <span>Capacity preview</span><h2>What your kitchen can handle</h2>
                  <div className="snapshot-ring"><div><strong>{stove.parallelServings}</strong><small>servings at once</small></div></div>
                  <ul>
                    <li><span>Stovetop at once</span><strong>{stove.parallelTasks} task{stove.parallelTasks === 1 ? '' : 's'} · {stove.parallelServings} servings</strong></li>
                    <li><span>Largest one-pot run</span><strong>{stove.largestRun || 0} servings</strong></li>
                    <li><span>Largest oven run</span><strong>{settings.equipment.oven ? settings.equipment.ovenCapacity : 0} servings</strong></li>
                    <li><span>Storage available</span><strong>{storageCapacity} portions</strong></li>
                    <li><span>Microwave</span><strong>{settings.equipment.microwave ? 'Available' : 'Not available'}</strong></li>
                  </ul>
                  <p>You can cook up to {stove.parallelServings} servings at once on the stovetop and store up to {storageCapacity} portions. Larger batches are split into additional runs automatically.</p>
                </aside>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="screen">
              <div className={`feasibility-hero ${plan.status}`}>
                <div><span>{plan.status === 'feasible' ? 'Ready to cook' : plan.status === 'adjusted' ? 'Ready with adjustments' : 'Needs one more pass'}</span><h1>{plan.status === 'infeasible' ? 'This week does not fit yet.' : 'This week can work.'}</h1><p>{plan.status === 'infeasible' ? 'A hard constraint is blocking generation. The checks below show exactly what to change.' : 'Your meals, time, kitchen and storage have been reconciled.'}</p></div>
                <div className="gauge"><strong>{plan.checks.filter((check) => check.status !== 'fail').length}/7</strong><small>checks passed</small></div>
              </div>
              {plan.adjustments.length > 0 && <div className="adjustments"><i>↗</i><div><strong>{plan.adjustments.length} suggested adjustment{plan.adjustments.length > 1 ? 's' : ''}</strong>{plan.adjustments.map((item) => <p key={item}>{item}</p>)}</div></div>}
              <div className="checks-grid">
                {plan.checks.map((check) => <article key={check.id} className={`check-card ${check.status}`}><header><i>{check.status === 'pass' ? '✓' : check.status === 'adjusted' ? '↗' : '!'}</i><span>{check.status}</span></header><h2>{check.label}</h2><strong>{check.summary}</strong><p>{check.detail}</p>{check.status === 'fail' && <div className="check-actions"><small>Fix it:</small><div>{checkActions(check.id).map((action) => <button type="button" key={action.label} onClick={() => fixCheck(action)}>{action.label} →</button>)}</div></div>}</article>)}
              </div>
              <article className="logic-card">
                <div><span>How KitchenOpt calculated this</span><h2>One recipe can cover several meals.</h2><p>Recipes count variety. Cooking runs count capacity. Active and passive time are scheduled separately, so the oven can work while you prepare something else.</p></div>
                <div className="logic-flow"><span><b>{plannedMeals}</b> meals</span><i>→</i><span><b>{plan.recipes.length}</b> recipes</span><i>→</i><span><b>{plan.sessions.reduce((sum, session) => sum + session.runs.length, 0)}</b> runs</span><i>→</i><span><b>{plan.sessions.length}</b> sessions</span></div>
              </article>
            </section>
          )}

          {step === 4 && (
            <section className="screen">
              {!generated ? (
                <div className="empty-plan"><i>K</i><span>Your plan</span><h1>Everything is ready to generate.</h1><p>Review feasibility first, then KitchenOpt builds the menu, sequence and shopping list.</p><button type="button" className="primary" onClick={() => go(3)}>Review feasibility</button></div>
              ) : (
                <>
                  <div className="plan-heading">
                    <div><span>Optimized week</span><h1>Your KitchenOpt plan</h1><p>{plan.totalServings} servings across {plannedMeals} meals, organized into {plan.sessions.length} focused cooking sessions.</p></div>
                    <div className="plan-stats"><div><strong>${Math.round(plan.totalCost)}</strong><small>estimated</small></div><div><strong>{formatMinutes(plan.activeMinutes)}</strong><small>active time</small></div><div><strong>{plan.recipes.length}</strong><small>recipes</small></div></div>
                  </div>

                  <article className="macro-summary" aria-label="Estimated nutrition for the full plan">
                    <div><span>Estimated nutrition</span><h2>Macros for the whole plan</h2><small>Calculated from the servings in your menu. Values are estimates from your recipe CSV.</small></div>
                    <div className="macro-values"><div><strong>{Math.round(plan.macros.calories)}</strong><span>kcal</span></div><div><strong>{Math.round(plan.macros.protein)}g</strong><span>protein</span></div><div><strong>{Math.round(plan.macros.carbs)}g</strong><span>carbs</span></div><div><strong>{Math.round(plan.macros.fat)}g</strong><span>fat</span></div></div>
                  </article>
                  {lastChangedSlot && <div className={`swap-feedback ${plan.status === 'infeasible' ? 'error' : ''}`} role="status"><strong>{plan.status === 'infeasible' ? 'This replacement does not fit the current plan.' : 'Recipe replaced and the plan recalculated.'}</strong><span>{plan.status === 'infeasible' ? `Keep the previous recipe or correct: ${plan.checks.filter((check) => check.status === 'fail').map((check) => check.label.toLowerCase()).join(', ')}.` : 'Time, kitchen capacity, storage and budget have been checked again.'}</span>{plan.status === 'infeasible' && <button type="button" onClick={() => go(3)}>See what to fix →</button>}</div>}

                  <article className="plan-card">
                    <SectionTitle kicker="Weekly menu" title="What you'll eat"><span className="count-pill">Repeats share the same cooking run</span></SectionTitle>
                    <div className="menu-grid">
                      {DAY_NAMES.map((day, dayIndex) => <div className="menu-day" key={day}><header>{day}</header>{plan.assignments.filter((a) => a.day === dayIndex).map((assignment) => {
                        const recipe = plan.recipes.find((r) => r.id === assignment.recipeId)
                        const macros = recipe?.macros
                        return <div className="menu-meal" key={assignment.slotId}><i style={{ background: `${recipe?.color}22` }}>{recipe?.emoji}</i><div><small>{MEALS[assignment.meal]} · {assignment.storage}</small><strong>{recipe?.name}</strong><small className="meal-macros">{macros ? `${Math.round(macros.calories * assignment.servings)} kcal · ${Math.round(macros.protein * assignment.servings)}g P` : 'Macros unavailable'}</small><select className="recipe-swap" aria-label={`Change ${day} ${MEALS[assignment.meal]} recipe`} value={assignment.recipeId} onChange={(event) => changeRecipe(assignment.slotId, event.target.value)}>{alternatives.map((option) => <option key={option.id} value={option.id}>{option.emoji} {option.name}</option>)}</select></div></div>
                      })}</div>)}
                    </div>
                  </article>

                  <div className="plan-columns">
                    <article className="plan-card">
                      <SectionTitle kicker="Cooking sequence" title="Your prep timeline" />
                      <div className="timeline">
                        {plan.sessions.map((session, index) => <div className="timeline-item" key={session.slotId}><div className="timeline-mark"><span>{index + 1}</span><i /></div><div><header><div><small>{DAY_NAMES[session.day]} · {MEALS[session.meal]}</small><strong>{formatMinutes(session.elapsed)} elapsed</strong></div><span>{formatMinutes(session.active)} active</span></header>{session.runs.map((run) => { const recipe = plan.recipes.find((r) => r.id === run.recipeId); return <div className="run" key={run.id}><i>{recipe?.emoji}</i><div><strong>{recipe?.name}</strong><small>{run.servings} servings · {formatMinutes(run.active)} active + {formatMinutes(run.passive)} passive</small></div></div> })}</div></div>)}
                      </div>
                    </article>
                    <article className="plan-card shopping">
                      <SectionTitle kicker="Shopping list" title="What to buy"><span className="count-pill">{plan.shopping.length} items</span></SectionTitle>
                      {(['Produce','Pantry','Dairy'] as const).map((aisle) => <div className="shopping-group" key={aisle}><h3>{aisle}</h3>{plan.shopping.filter((item) => item.aisle === aisle).map((item) => <label key={item.name}><input type="checkbox" /><span>{item.name}</span><strong>{item.quantity >= 1000 ? `${(item.quantity/1000).toFixed(1)} ${item.unit === 'g' ? 'kg' : 'L'}` : `${Math.ceil(item.quantity/5)*5} ${item.unit}`}</strong></label>)}</div>)}
                    </article>
                  </div>

                  <article className="recipe-strip">
                    <div><span>Selected recipes</span><h2>Built for your goals</h2></div>
                    <div>{plan.recipes.map((recipe) => <div className="recipe-mini" key={recipe.id}><i style={{ background: `${recipe.color}22` }}>{recipe.emoji}</i><div><strong>{recipe.name}</strong><small>${recipe.cost.toFixed(2)} / serving · keeps {recipe.fridgeDays} days · {recipe.macros?.calories ?? '—'} kcal · {recipe.macros?.protein ?? '—'}g protein / serving</small></div></div>)}</div>
                  </article>
                </>
              )}
            </section>
          )}

          <footer>
            <button type="button" className="secondary" disabled={step === 0} onClick={() => go(step - 1)}>← Back</button>
            <span>{STEPS[step][1]}</span>
            {step < 3 && <button type="button" className="primary" onClick={() => go(step + 1)}>Continue →</button>}
            {step === 3 && <button type="button" className="primary" disabled={plan.status === 'infeasible'} onClick={generate}>Generate my plan →</button>}
            {step === 4 && generated && <button type="button" className="primary" onClick={() => window.print()}>Print plan</button>}
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App
