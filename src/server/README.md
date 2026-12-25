Server-only code: database access, authentication and business rules.
Start each module with `import "server-only";` so it cannot reach the browser.

- `database.ts` opens the shared connection. Call `connectDatabase()` before each operation.
- `gems.ts` holds the inventory rules. Change gems through it, not through the model.
- `public-gem.ts` is the only way gem data may reach a visitor. Never pass a model record to a component.
- `models/` stores null for an unknown value, prices in minor units, and carats and millimetres in thousandths.
