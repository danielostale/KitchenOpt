# KitchenOpt

KitchenOpt builds a feasible batch-cooking week from meals, preferences, available cooking windows, kitchen equipment, storage and budget.

The calendar shows finished dishes, but the planner works with smaller production units:

- **Preparations** are reusable bases, complements or standalone recipes.
- **Finished dishes** combine one or more preparations.
- **Lots** split the required servings by equipment capacity and freshness.
- **Tasks** describe the hands-on and passive work required for each lot.

This means `Ratatouille with pasta` and `Ratatouille with eggs` remain distinct meals while sharing one batch of ratatouille.

## Local development

```bash
npm ci
npm run dev
```

Quality checks:

```bash
npm run lint
npm test
npm run build
```

GitHub Actions runs the same checks on pushes and pull requests.

## Recipe catalogue

The built-in catalogue lives in `src/data`:

- `ingredients.csv`: canonical ingredients, units, aisles and allergens.
- `components.csv`: reusable preparations with yield, scale, cost, storage and macros.
- `component_ingredients.csv`: ingredient quantities per serving.
- `tasks.csv`: ordered cooking instructions, duration and occupied resources.
- `dishes.csv`: finished meals made from one or more components.

The app reads these files with a standards-compliant CSV parser, including quoted fields containing commas.

The **Recipe studio** provides a back office for editing preparations, tasks, ingredients, macros and finished dishes. Its changes are saved on the current device. Export all five CSV files to make those edits portable or commit them as the next built-in catalogue version.

## Planner rules

- Prep time is fixed for the base yield, with a small marginal increase when a batch is scaled.
- A batch above the kitchen or recipe capacity becomes multiple runs.
- Hands-on tasks cannot overlap.
- Burners, vessels, blender capacity, oven trays and oven levels are reserved while tasks use them.
- Oven tasks may share the oven only when tray capacity remains and temperatures differ by no more than 15°F.
- A preparation is assigned to the latest safe cooking window before it is eaten.
- Fridge life and freezer suitability determine storage.
- Containers are occupied from production until consumption and released during the week.
- Storage checks use the simultaneous peak, not the weekly total.
- Substitutions rerun the full planner before they can be confirmed.

All nutrition and ingredient costs are estimates supplied by the catalogue.
