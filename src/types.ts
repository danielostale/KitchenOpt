import { useMemo, useRef, useState } from 'react'
import { BUILT_IN_CATALOG, catalogToCsv, parseCatalog, validateCatalog, type CatalogSources } from '../data/catalog'
import type { Catalog, Component, Dish, Ingredient, TaskTemplate } from '../domain/types'
import { DIETS, GOALS } from '../model'

interface Props {
  catalog: Catalog
  onChange: (catalog: Catalog) => void
  onClose: () => void
}

type Tab = 'components' | 'dishes' | 'ingredients'

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const slug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

function download(name: string, content: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

function CatalogAdmin({ catalog, onChange, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('components')
  const [selectedId, setSelectedId] = useState(catalog.components[0]?.id ?? '')
  const [notice, setNotice] = useState('')
  const [ingredientToAdd, setIngredientToAdd] = useState(catalog.ingredients[0]?.id ?? '')
  const importRef = useRef<HTMLInputElement>(null)
  const issues = useMemo(() => validateCatalog(catalog), [catalog])
  const selected = catalog.components.find((item) => item.id === selectedId)

  const updateComponent = (patch: Partial<Component>) => {
    onChange({ ...catalog, components: catalog.components.map((item) => item.id === selectedId ? { ...item, ...patch } : item) })
  }

  const updateTask = (taskId: string, patch: Partial<TaskTemplate>) => {
    onChange({ ...catalog, tasks: catalog.tasks.map((task) => task.id === taskId ? { ...task, ...patch } : task) })
  }

  const addComponent = () => {
    const id = `new_component_${catalog.components.length + 1}`
    const component: Component = {
      id,
      name: 'New preparation',
      kind: 'base',
      emoji: '🥘',
      color: '#d97745',
      baseYield: 4,
      maxScale: 2,
      cost: 2,
      fridgeDays: 3,
      freezerSafe: true,
      diets: [...DIETS],
      goals: [],
      macros: { calories: 0, protein: 0, carbs: 0, fat: 0 },
      preferredVessel: 'largePot',
      ovenTemp: null,
    }
    const task: TaskTemplate = {
      id: `${id}-1`,
      componentId: id,
      order: 1,
      title: 'Prepare',
      instruction: 'Describe exactly what the cook should do.',
      duration: 10,
      active: true,
      resource: 'none',
      vessel: 'none',
      ovenTemp: null,
    }
    onChange({ ...catalog, components: [...catalog.components, component], tasks: [...catalog.tasks, task] })
    setSelectedId(id)
  }

  const addTask = () => {
    if (!selected) return
    const componentTasks = catalog.tasks.filter((task) => task.componentId === selected.id)
    const order = componentTasks.length + 1
    const task: TaskTemplate = {
      id: `${selected.id}-${Date.now()}`,
      componentId: selected.id,
      order,
      title: 'New task',
      instruction: 'Describe the action.',
      duration: 5,
      active: true,
      resource: 'none',
      vessel: 'none',
      ovenTemp: null,
    }
    onChange({ ...catalog, tasks: [...catalog.tasks, task] })
  }

  const setComponentIngredient = (ingredientId: string, perServing: number) => {
    const exists = catalog.componentIngredients.some((link) => link.componentId === selectedId && link.ingredientId === ingredientId)
    const links = perServing <= 0
      ? catalog.componentIngredients.filter((link) => !(link.componentId === selectedId && link.ingredientId === ingredientId))
      : exists
        ? catalog.componentIngredients.map((link) => link.componentId === selectedId && link.ingredientId === ingredientId ? { ...link, perServing } : link)
        : [...catalog.componentIngredients, { componentId: selectedId, ingredientId, perServing }]
    onChange({ ...catalog, componentIngredients: links })
  }

  const updateDish = (dishId: string, patch: Partial<Dish>) => {
    onChange({ ...catalog, dishes: catalog.dishes.map((dish) => dish.id === dishId ? { ...dish, ...patch } : dish) })
  }

  const addDish = () => {
    const id = `new_dish_${catalog.dishes.length + 1}`
    const dish: Dish = {
      id,
      name: 'New finished dish',
      emoji: '🍽️',
      color: '#78955b',
      componentIds: catalog.components[0] ? [catalog.components[0].id] : [],
      diets: [...DIETS],
      goals: [],
      assemblyMinutes: 2,
    }
    onChange({ ...catalog, dishes: [...catalog.dishes, dish] })
  }

  const updateIngredient = (ingredientId: string, patch: Partial<Ingredient>) => {
    onChange({ ...catalog, ingredients: catalog.ingredients.map((item) => item.id === ingredientId ? { ...item, ...patch } : item) })
  }

  const addIngredient = () => {
    const name = 'New ingredient'
    const id = `${slug(name)}_${catalog.ingredients.length + 1}`
    onChange({
      ...catalog,
      ingredients: [...catalog.ingredients, { id, name, aisle: 'Other', unit: 'g', allergens: [] }],
    })
  }

  const exportCsv = () => {
    const files = catalogToCsv(catalog)
    Object.entries(files).forEach(([key, value]) => download(`${key}.csv`, value))
    setNotice('Five catalogue CSV files downloaded.')
  }

  const importCsv = async (files: FileList | null) => {
    if (!files) return
    const mapping: Record<string, keyof CatalogSources> = {
      'ingredients.csv': 'ingredients',
      'components.csv': 'components',
      'component_ingredients.csv': 'componentIngredients',
      'componentIngredients.csv': 'componentIngredients',
      'tasks.csv': 'tasks',
      'dishes.csv': 'dishes',
    }
    const sources: Partial<CatalogSources> = {}
    await Promise.all([...files].map(async (file) => {
      const key = mapping[file.name]
      if (key) sources[key] = await file.text()
    }))
    if (Object.keys(sources).length !== 5) {
      setNotice('Select all five catalogue CSV files together.')
      return
    }
    try {
      onChange(parseCatalog(sources as CatalogSources))
      setNotice('Catalogue imported and validated.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The CSV files could not be imported.')
    }
  }

  return (
    <div className="studio">
      <header className="studio-header">
        <div>
          <span>KitchenOpt back office</span>
          <h1>Recipe studio</h1>
          <p>Manage the catalogue without editing application code. Changes stay on this device until you export them.</p>
        </div>
        <div className="studio-actions">
          <input ref={importRef} hidden type="file" multiple accept=".csv" onChange={(event) => importCsv(event.target.files)} />
          <button type="button" className="secondary" onClick={() => importRef.current?.click()}>Import CSV</button>
          <button type="button" className="secondary" onClick={exportCsv}>Export CSV</button>
          <button type="button" className="primary" onClick={onClose}>Back to planner</button>
        </div>
      </header>

      <div className={`validation-banner ${issues.length ? 'warning' : 'success'}`}>
        <strong>{issues.length ? `${issues.length} catalogue issue${issues.length === 1 ? '' : 's'}` : 'Catalogue valid'}</strong>
        <span>{issues[0] ?? `${catalog.dishes.length} dishes, ${catalog.components.length} preparations and ${catalog.ingredients.length} normalized ingredients.`}</span>
        {issues.length > 1 && <details><summary>See all issues</summary>{issues.map((issue) => <p key={issue}>{issue}</p>)}</details>}
      </div>
      {notice && <div className="studio-notice" role="status">{notice}</div>}

      <nav className="studio-tabs" aria-label="Recipe studio sections">
        <button type="button" className={tab === 'components' ? 'active' : ''} onClick={() => setTab('components')}>Preparations <b>{catalog.components.length}</b></button>
        <button type="button" className={tab === 'dishes' ? 'active' : ''} onClick={() => setTab('dishes')}>Finished dishes <b>{catalog.dishes.length}</b></button>
        <button type="button" className={tab === 'ingredients' ? 'active' : ''} onClick={() => setTab('ingredients')}>Ingredients <b>{catalog.ingredients.length}</b></button>
      </nav>

      {tab === 'components' && (
        <div className="studio-layout">
          <aside className="studio-list">
            <button type="button" className="add-row" onClick={addComponent}>＋ New preparation</button>
            {catalog.components.map((component) => (
              <button type="button" key={component.id} className={selectedId === component.id ? 'active' : ''} onClick={() => setSelectedId(component.id)}>
                <i>{component.emoji}</i><span><strong>{component.name}</strong><small>{component.kind} · {component.baseYield} servings</small></span>
              </button>
            ))}
          </aside>
          {selected && (
            <section className="studio-editor">
              <div className="editor-heading"><div><span>Preparation record</span><h2>{selected.emoji} {selected.name}</h2></div><code>{selected.id}</code></div>
              <div className="form-grid">
                <label><span>Name</span><input value={selected.name} onChange={(event) => updateComponent({ name: event.target.value })} /></label>
                <label><span>Type</span><select value={selected.kind} onChange={(event) => updateComponent({ kind: event.target.value as Component['kind'] })}><option value="base">Reusable base</option><option value="complement">Complement</option><option value="standalone">Standalone</option></select></label>
                <label><span>Base yield</span><input type="number" min="1" value={selected.baseYield} onChange={(event) => updateComponent({ baseYield: Number(event.target.value) })} /></label>
                <label><span>Maximum scale</span><input type="number" min="1" value={selected.maxScale} onChange={(event) => updateComponent({ maxScale: Number(event.target.value) })} /></label>
                <label><span>Cost / serving</span><input type="number" min="0" step=".05" value={selected.cost} onChange={(event) => updateComponent({ cost: Number(event.target.value) })} /></label>
                <label><span>Fridge days</span><input type="number" min="0" value={selected.fridgeDays} onChange={(event) => updateComponent({ fridgeDays: Number(event.target.value) })} /></label>
                <label><span>Preferred vessel</span><select value={selected.preferredVessel} onChange={(event) => updateComponent({ preferredVessel: event.target.value as Component['preferredVessel'] })}><option value="none">None</option><option value="smallPot">Small pot</option><option value="largePot">Large pot</option><option value="smallPan">Small pan</option><option value="largePan">Large pan</option><option value="tray">Oven tray</option></select></label>
                <label><span>Oven °F</span><input type="number" value={selected.ovenTemp ?? ''} onChange={(event) => updateComponent({ ovenTemp: event.target.value ? Number(event.target.value) : null })} /></label>
                <label><span>Calories / serving</span><input type="number" min="0" value={selected.macros.calories} onChange={(event) => updateComponent({ macros: { ...selected.macros, calories: Number(event.target.value) } })} /></label>
                <label><span>Protein g</span><input type="number" min="0" value={selected.macros.protein} onChange={(event) => updateComponent({ macros: { ...selected.macros, protein: Number(event.target.value) } })} /></label>
                <label><span>Carbs g</span><input type="number" min="0" value={selected.macros.carbs} onChange={(event) => updateComponent({ macros: { ...selected.macros, carbs: Number(event.target.value) } })} /></label>
                <label><span>Fat g</span><input type="number" min="0" value={selected.macros.fat} onChange={(event) => updateComponent({ macros: { ...selected.macros, fat: Number(event.target.value) } })} /></label>
              </div>
              <div className="editor-flags">
                <label><input type="checkbox" checked={selected.freezerSafe} onChange={(event) => updateComponent({ freezerSafe: event.target.checked })} /><span>Freezer safe</span></label>
                <div><strong>Diets</strong><span>{DIETS.map((diet) => <button type="button" key={diet} className={selected.diets.includes(diet) ? 'selected' : ''} onClick={() => updateComponent({ diets: selected.diets.includes(diet) ? selected.diets.filter((item) => item !== diet) : [...selected.diets, diet] })}>{diet}</button>)}</span></div>
                <div><strong>Planning goals</strong><span>{GOALS.map((goal) => <button type="button" key={goal} className={selected.goals.includes(goal) ? 'selected' : ''} onClick={() => updateComponent({ goals: selected.goals.includes(goal) ? selected.goals.filter((item) => item !== goal) : [...selected.goals, goal] })}>{goal}</button>)}</span></div>
              </div>
              <div className="editor-section">
                <header><div><span>Normalized ingredients</span><h3>What goes into one serving</h3></div><div className="add-ingredient"><select value={ingredientToAdd} onChange={(event) => setIngredientToAdd(event.target.value)}>{catalog.ingredients.filter((ingredient) => !catalog.componentIngredients.some((link) => link.componentId === selected.id && link.ingredientId === ingredient.id)).map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>)}</select><button type="button" className="text-button" onClick={() => ingredientToAdd && setComponentIngredient(ingredientToAdd, 100)}>＋ Add</button></div></header>
                <div className="component-ingredient-list">
                  {catalog.componentIngredients.filter((link) => link.componentId === selected.id).map((link) => {
                    const ingredient = catalog.ingredients.find((item) => item.id === link.ingredientId)
                    return <div key={link.ingredientId}><strong>{ingredient?.name ?? link.ingredientId}</strong><label><input type="number" min="0" step={ingredient?.unit === 'unit' ? .1 : 5} value={link.perServing} onChange={(event) => setComponentIngredient(link.ingredientId, Number(event.target.value))} /><span>{ingredient?.unit} / serving</span></label><button type="button" aria-label={`Remove ${ingredient?.name}`} onClick={() => setComponentIngredient(link.ingredientId, 0)}>×</button></div>
                  })}
                </div>
              </div>
              <div className="editor-section">
                <header><div><span>Task model</span><h3>How this preparation is cooked</h3></div><button type="button" className="text-button" onClick={addTask}>＋ Add task</button></header>
                <div className="task-editor-list">
                  {catalog.tasks.filter((task) => task.componentId === selected.id).sort((a, b) => a.order - b.order).map((task) => (
                    <article key={task.id}>
                      <b>{task.order}</b>
                      <div>
                        <input aria-label="Task title" value={task.title} onChange={(event) => updateTask(task.id, { title: event.target.value })} />
                        <textarea aria-label="Task instruction" value={task.instruction} onChange={(event) => updateTask(task.id, { instruction: event.target.value })} />
                      </div>
                      <label><span>Minutes</span><input type="number" min="1" value={task.duration} onChange={(event) => updateTask(task.id, { duration: Number(event.target.value) })} /></label>
                      <label><span>Work</span><select value={task.active ? 'active' : 'passive'} onChange={(event) => updateTask(task.id, { active: event.target.value === 'active' })}><option value="active">Hands-on</option><option value="passive">Passive</option></select></label>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'dishes' && (
        <section className="dish-admin">
          <header><div><span>What users see</span><h2>Finished dishes</h2><p>Different dishes may share the same base. That creates variety without repeating all the work.</p></div><button type="button" className="primary" onClick={addDish}>＋ New dish</button></header>
          <div className="dish-admin-grid">
            {catalog.dishes.map((dish) => (
              <article key={dish.id}>
                <div className="dish-admin-title"><i style={{ background: `${dish.color}22` }}>{dish.emoji}</i><input value={dish.name} onChange={(event) => updateDish(dish.id, { name: event.target.value })} /></div>
                <small>Uses these preparations</small>
                <div className="component-checks">
                  {catalog.components.map((component) => <label key={component.id}><input type="checkbox" checked={dish.componentIds.includes(component.id)} onChange={(event) => updateDish(dish.id, { componentIds: event.target.checked ? [...dish.componentIds, component.id] : dish.componentIds.filter((id) => id !== component.id) })} /><span>{component.emoji} {component.name}</span></label>)}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'ingredients' && (
        <section className="ingredient-admin">
          <header><div><span>Normalized catalogue</span><h2>Ingredients</h2><p>One canonical ingredient powers exclusions, allergens and a consolidated shopping list.</p></div><button type="button" className="primary" onClick={addIngredient}>＋ New ingredient</button></header>
          <div className="ingredient-table">
            <div className="table-row heading"><span>Name</span><span>Aisle</span><span>Unit</span><span>Allergens</span></div>
            {catalog.ingredients.map((ingredient) => (
              <div className="table-row" key={ingredient.id}>
                <input value={ingredient.name} onChange={(event) => updateIngredient(ingredient.id, { name: event.target.value })} />
                <select value={ingredient.aisle} onChange={(event) => updateIngredient(ingredient.id, { aisle: event.target.value as Ingredient['aisle'] })}>{['Produce','Pantry','Dairy & eggs','Seafood & meat','Frozen','Other'].map((aisle) => <option key={aisle}>{aisle}</option>)}</select>
                <select value={ingredient.unit} onChange={(event) => updateIngredient(ingredient.id, { unit: event.target.value as Ingredient['unit'] })}><option value="g">g</option><option value="ml">ml</option><option value="unit">unit</option></select>
                <input value={ingredient.allergens.join(', ')} onChange={(event) => updateIngredient(ingredient.id, { allergens: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) })} placeholder="milk, nuts…" />
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="studio-footer">
        <button type="button" className="text-button danger" onClick={() => { if (window.confirm('Restore the built-in catalogue? Your local edits will be replaced.')) onChange(clone(BUILT_IN_CATALOG)) }}>Restore built-in catalogue</button>
        <span>Saved on this device · export CSV to keep or share your catalogue.</span>
      </footer>
    </div>
  )
}

export default CatalogAdmin
