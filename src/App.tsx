import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  DAY_NAMES,
  DEFAULT_SETTINGS,
  LIFESTYLE_GOALS,
  MEALS,
  NUTRITION_GOALS,
  RECIPES,
  formatMinutes,
  generatePlan,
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

function Choice({ selected, label, note, onClick }: { selected: boolean; label: string; note?: string; onClick: () => void }) {
  return (
    <button type="button" className={`choice ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      <span>{selected ? '✓' : ''}</span>
      <div><strong>{label}</strong>{note && <small>{note}</small>}</div>
    </button>
  )
}

function SectionTitle({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return <div className="section-title"><div><span>{kicker}</span><h2>{title}</h2></div>{children}</div>
}

function App() {
  const [step, setStep] = useState(0)
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('kitchenopt-settings')
      return saved ? JSON.parse(saved) as Settings : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })
  const [generated, setGenerated] = useState(false)
  const plan = useMemo(() => generatePlan(settings), [settings])
  const plannedMeals = settings.calendar.filter((slot) => slot.planned).length
  const cookWindows = settings.calendar.filter((slot) => slot.canCook && slot.minutes).length

  useEffect(() => {
    localStorage.setItem('kitchenopt-settings', JSON.stringify(settings))
  }, [settings])

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
    setGenerated(false)
  }

  const updateSlot = (id: string, patch: Partial<Slot>) => {
    update('calendar', settings.calendar.map((slot) => slot.id === id ? { ...slot, ...patch } : slot))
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
    if (values.includes(goal)) update(key, values.filter((item) => item !== goal))
    else if (values.length < 3) update(key, [...values, goal])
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

              <div className="intro-layout">
                <div className="stack">
                  <article className="card">
                    <SectionTitle kicker="Household" title="How much food do you need?" />
                    <div className="two-controls">
                      <Counter label="People" note="servings per meal" value={settings.household} min={1} max={8} onChange={setHousehold} />
                      <Counter label="Target variety" note="distinct recipes" value={settings.variety} min={1} max={7} onChange={(value) => update('variety', value)} />
                    </div>
                    <label className="budget">
                      <span>Weekly ingredient budget</span>
                      <div><b>$</b><input type="number" min="20" max="500" value={settings.budget} onChange={(event) => update('budget', Math.max(20, Number(event.target.value)))} /></div>
                    </label>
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

                <aside className="snapshot">
                  <span>Live snapshot</span><h2>Your week so far</h2>
                  <div className="snapshot-ring"><div><strong>{plannedMeals}</strong><small>planned meals</small></div></div>
                  <dl>
                    <div><dt>Servings</dt><dd>{plan.totalServings}</dd></div>
                    <div><dt>Recipe target</dt><dd>{settings.variety}</dd></div>
                    <div><dt>Cooking windows</dt><dd>{cookWindows}</dd></div>
                    <div><dt>Budget</dt><dd>${settings.budget}</dd></div>
                  </dl>
                  <p>This updates as you shape the calendar.</p>
                </aside>
              </div>

              <div className="goals-grid">
                <article className="card">
                  <SectionTitle kicker="Nutrition goals" title="Pick 1–3 priorities"><span className="count-pill">{settings.nutritionGoals.length}/3</span></SectionTitle>
                  <div className="choice-grid">{NUTRITION_GOALS.map((goal) => <Choice key={goal} selected={settings.nutritionGoals.includes(goal)} label={goal} onClick={() => toggleGoal('nutritionGoals', goal)} />)}</div>
                </article>
                <article className="card">
                  <SectionTitle kicker="Lifestyle goals" title="Pick 1–3 priorities"><span className="count-pill">{settings.lifestyleGoals.length}/3</span></SectionTitle>
                  <div className="choice-grid">{LIFESTYLE_GOALS.map((goal) => <Choice key={goal} selected={settings.lifestyleGoals.includes(goal)} label={goal} onClick={() => toggleGoal('lifestyleGoals', goal)} />)}</div>
                </article>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="screen">
              <div className="hero-copy wide">
                <div><span>Meal calendar</span><h1>When do you need food—and when can you cook?</h1><p>Planning a meal and having time to cook are separate. A free slot can become a batch session.</p></div>
                <div className="legend"><span><i className="meal-dot" /> Meal planned</span><span><i className="cook-dot" /> Can cook</span></div>
              </div>

              <div className="calendar">
                {DAY_NAMES.map((day, dayIndex) => (
                  <article className="day-card" key={day}>
                    <header><strong>{day}</strong><small>{settings.calendar.filter((slot) => slot.day === dayIndex && slot.planned).length} meals</small></header>
                    {settings.calendar.filter((slot) => slot.day === dayIndex).map((slot) => (
                      <div className={`meal-slot ${slot.planned ? 'planned' : ''}`} key={slot.id}>
                        <div className="meal-name"><span>{MEALS[slot.meal][0]}</span><strong>{MEALS[slot.meal]}</strong></div>
                        <div className="slot-toggle"><span>Planned</span><Toggle label={`${day} ${MEALS[slot.meal]} planned`} checked={slot.planned} onChange={(planned) => updateSlot(slot.id, { planned, servings: planned ? settings.household : slot.servings })} /></div>
                        <div className="slot-toggle"><span>Can cook</span><Toggle label={`Can cook ${day} ${MEALS[slot.meal]}`} checked={slot.canCook} onChange={(canCook) => updateSlot(slot.id, { canCook, minutes: canCook ? Math.max(30, slot.minutes) : 0 })} /></div>
                        {(slot.planned || slot.canCook) && <div className="slot-details">
                          {slot.planned && <label><span>Servings</span><select value={slot.servings} onChange={(event) => updateSlot(slot.id, { servings: Number(event.target.value) })}>{[1,2,3,4,5,6,7,8].map((n) => <option key={n}>{n}</option>)}</select></label>}
                          {slot.canCook && <label><span>Cooking time</span><select value={slot.minutes} onChange={(event) => updateSlot(slot.id, { minutes: Number(event.target.value) })}>{[30,45,60,75,90,120,150,180,240].map((n) => <option value={n} key={n}>{formatMinutes(n)}</option>)}</select></label>}
                        </div>}
                      </div>
                    ))}
                  </article>
                ))}
              </div>
              <div className="calendar-summary">
                <div><strong>{plannedMeals}</strong><span>meals planned</span></div>
                <div><strong>{plan.totalServings}</strong><span>servings required</span></div>
                <div><strong>{cookWindows}</strong><span>cooking windows</span></div>
                <div><strong>{formatMinutes(settings.calendar.reduce((sum, slot) => sum + slot.minutes, 0))}</strong><span>time available</span></div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="screen">
              <div className="hero-copy"><span>Kitchen capacity</span><h1>Tell us what your kitchen can handle.</h1><p>Capacity determines cooking runs. A smaller pot creates more runs, not more recipes.</p></div>
              <div className="kitchen-layout">
                <div className="stack">
                  <article className="card">
                    <SectionTitle kicker="Cooking equipment" title="Available appliances" />
                    <div className="equipment-list">
                      <div className="equipment-row"><i>♨</i><div><strong>Stovetop</strong><small>Pots, pans and simmering recipes</small></div><Counter label="Burners" value={settings.equipment.burners} min={0} max={8} onChange={(burners) => update('equipment', { ...settings.equipment, burners })} /></div>
                      <div className="capacity-row"><span>Largest pot capacity</span><input type="range" min="2" max="16" step="2" value={settings.equipment.potCapacity} onChange={(event) => update('equipment', { ...settings.equipment, potCapacity: Number(event.target.value) })} /><strong>{settings.equipment.potCapacity} servings</strong></div>
                      <div className="equipment-row"><i>▣</i><div><strong>Oven</strong><small>Roasting and tray-bake capacity</small></div><Toggle label="Oven available" checked={settings.equipment.oven} onChange={(oven) => update('equipment', { ...settings.equipment, oven })} /></div>
                      {settings.equipment.oven && <div className="capacity-row"><span>Oven capacity</span><input type="range" min="2" max="16" step="2" value={settings.equipment.ovenCapacity} onChange={(event) => update('equipment', { ...settings.equipment, ovenCapacity: Number(event.target.value) })} /><strong>{settings.equipment.ovenCapacity} servings</strong></div>}
                      <div className="equipment-row"><i>◉</i><div><strong>Blender</strong><small>Soups, sauces and dressings</small></div><Toggle label="Blender available" checked={settings.equipment.blender} onChange={(blender) => update('equipment', { ...settings.equipment, blender })} /></div>
                      <div className="equipment-row"><i>T</i><div><strong>Thermomix</strong><small>Blending and active cooking</small></div><Toggle label="Thermomix available" checked={settings.equipment.thermomix} onChange={(thermomix) => update('equipment', { ...settings.equipment, thermomix })} /></div>
                    </div>
                  </article>

                  <article className="card">
                    <SectionTitle kicker="Storage" title="Food containers"><span className="count-pill">{Object.entries(settings.containers).reduce((sum, [size, count]) => sum + Number(size) * count, 0)} portions</span></SectionTitle>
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
                  <span>Capacity preview</span><h2>What your kitchen unlocks</h2>
                  <div className="snapshot-ring"><div><strong>{plan.recipes.length}</strong><small>recipes fit</small></div></div>
                  <ul>
                    <li><span>Largest stovetop run</span><strong>{settings.equipment.potCapacity} servings</strong></li>
                    <li><span>Largest oven run</span><strong>{settings.equipment.oven ? settings.equipment.ovenCapacity : 0} servings</strong></li>
                    <li><span>Parallel burner tasks</span><strong>{settings.equipment.burners}</strong></li>
                    <li><span>Storage at peak</span><strong>{Object.values(plan.peakContainers).reduce((a,b) => a+b, 0)} containers</strong></li>
                  </ul>
                  <p>KitchenOpt splits larger quantities into multiple cooking runs automatically.</p>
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
                {plan.checks.map((check) => <article key={check.id} className={`check-card ${check.status}`}><header><i>{check.status === 'pass' ? '✓' : check.status === 'adjusted' ? '↗' : '!'}</i><span>{check.status}</span></header><h2>{check.label}</h2><strong>{check.summary}</strong><p>{check.detail}</p></article>)}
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

                  <article className="plan-card">
                    <SectionTitle kicker="Weekly menu" title="What you'll eat"><span className="count-pill">Repeats share the same cooking run</span></SectionTitle>
                    <div className="menu-grid">
                      {DAY_NAMES.map((day, dayIndex) => <div className="menu-day" key={day}><header>{day}</header>{plan.assignments.filter((a) => a.day === dayIndex).map((assignment) => { const recipe = RECIPES.find((r) => r.id === assignment.recipeId); return <div className="menu-meal" key={assignment.slotId}><i style={{ background: `${recipe?.color}22` }}>{recipe?.emoji}</i><div><small>{MEALS[assignment.meal]} · {assignment.storage}</small><strong>{recipe?.name}</strong></div></div> })}</div>)}
                    </div>
                  </article>

                  <div className="plan-columns">
                    <article className="plan-card">
                      <SectionTitle kicker="Cooking sequence" title="Your prep timeline" />
                      <div className="timeline">
                        {plan.sessions.map((session, index) => <div className="timeline-item" key={session.slotId}><div className="timeline-mark"><span>{index + 1}</span><i /></div><div><header><div><small>{DAY_NAMES[session.day]} · {MEALS[session.meal]}</small><strong>{formatMinutes(session.elapsed)} elapsed</strong></div><span>{formatMinutes(session.active)} active</span></header>{session.runs.map((run) => { const recipe = RECIPES.find((r) => r.id === run.recipeId); return <div className="run" key={run.id}><i>{recipe?.emoji}</i><div><strong>{recipe?.name}</strong><small>{run.servings} servings · {formatMinutes(run.active)} active + {formatMinutes(run.passive)} passive</small></div></div> })}</div></div>)}
                      </div>
                    </article>
                    <article className="plan-card shopping">
                      <SectionTitle kicker="Shopping list" title="What to buy"><span className="count-pill">{plan.shopping.length} items</span></SectionTitle>
                      {(['Produce','Pantry','Dairy'] as const).map((aisle) => <div className="shopping-group" key={aisle}><h3>{aisle}</h3>{plan.shopping.filter((item) => item.aisle === aisle).map((item) => <label key={item.name}><input type="checkbox" /><span>{item.name}</span><strong>{item.quantity >= 1000 ? `${(item.quantity/1000).toFixed(1)} ${item.unit === 'g' ? 'kg' : 'L'}` : `${Math.ceil(item.quantity/5)*5} ${item.unit}`}</strong></label>)}</div>)}
                    </article>
                  </div>

                  <article className="recipe-strip">
                    <div><span>Selected recipes</span><h2>Built for your goals</h2></div>
                    <div>{plan.recipes.map((recipe) => <div className="recipe-mini" key={recipe.id}><i style={{ background: `${recipe.color}22` }}>{recipe.emoji}</i><div><strong>{recipe.name}</strong><small>${recipe.cost.toFixed(2)} / serving · keeps {recipe.fridgeDays} days</small></div></div>)}</div>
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
