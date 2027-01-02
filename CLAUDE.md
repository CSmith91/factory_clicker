# Factory Clicker: instructions for Claude

## The heart of the project
Factory Clicker is an incremental (clicker) game that pays tribute to **Factorio** (pre-Space Age).
- Recipes, machine stats and progression follow Factorio.
- Before science packs, it adds a more detailed **early stage** with extra unlocks. That early stage is where the game currently is.
- It was built by hand over many months.
- It is now being moved onto **Redux Toolkit** and a **tick-based simulation** so it can grow: Sites, then power, labs and science, then assemblers (D20).

## Before you do ANYTHING (plan, edit, tweak, or answer a question about the code)
1. **Read [docs/CLAUDE_JOURNAL.md](docs/CLAUDE_JOURNAL.md)** and follow its Operating Protocol, every time, however small the task.
2. Check the task against [docs/ROADMAP.md](docs/ROADMAP.md).
3. Use [docs/LEGACY_CODE.md](docs/LEGACY_CODE.md) for what the old code does, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for where the new code is heading.
4. When you finish, **append an entry to the journal** and update its Status Snapshot.

## Hard rules
- **Always explain why it's good practice (decision D11).**
  - Every plan, change, tweak and question carries a short **"Why this is good practice"** note: 2–5 plain sentences.
  - This matters most when adding something new.
  - The notes teach how **video games work** (loops, ticks, simulation and display kept apart, balancing, saves) as well as **how to code**.
- **Never add or change an item, recipe, ingredient cost or game value (D9).** Stop and tell the user:
  > This will require a new ingredient/recipe: **X**. Add it at `<file>` → `<object>` in the format `<example entry copied from an existing item>`.

  Report data errors to the user. Do not fix them.
- **Data changes by proposal only (D25, amends D9).** Claude may change `src/data/*.js`, and the matching slice `initialState` entries, **only** like this:
  - **one change per pop-up** (AskUserQuestion), with a before/after preview;
  - options: **Accept** / **Reject** / **Change it** (the user types the correction);
  - only accepted changes are applied, one at a time, and each is logged in the journal;
  - never batched, never silent, and never relying on the editor's own accept prompt (auto mode can skip it).

  Data errors found outside a proposal are still reported, not fixed.
- **UK spelling everywhere (D54).** Docs, UI text, comments, variable and constant names, and item and research names use UK spelling (armour, colour, defence, behaviour, centre, grey). **Convert all new input** to UK spelling before it goes in, including names copied from the Factorio wiki. Only names fixed by the language or a library (CSS `color`, `center`) stay US. Renaming an existing item is still a D25 proposal, with a save migration.
- **No emojis without review (D27).** Claude never adds an emoji (or emoji-style pictograph) to the game, its UI text, or its tests on its own.
  - Before adding one, Claude **halts coding** and asks the user in a pop-up, offering a **written alternative** (e.g. "Power" instead of ⚡). The user reviews it and decides.
  - Emojis Claude finds already in the UI are reported with a written alternative, not silently kept or changed.
- **Sprites (D10).** Missing sprites get the default placeholder icon. Never source, extract or add sprite files. The user wires real sprites in by hand and is responsible for them.
- **Sprite mapping report (D29).** When something has no image (or a mapping isn't confirmed working), tell the user: **what** key needs mapping (the exact item name), **where** (`src/Components/Images/images.js`: the `import` and the `images` entry), the **convention** in use (snake_case PNG in `src/Components/Images/`, camelCase import, key = item name in `src/data/items.js`), and **how to rename** (key must match `items.js`; file name and import change together). Details: journal protocol step 4.
- **Never invent a gameplay mechanic or number.** Ask the user.
- **Branches (D1).** Never touch `main` or deploy (`npm run build` goes to the live site) unless the user asks. Work happens on feature branches. `power` is the current Redux branch.
- **Claude NEVER commits or pushes (D12), even if asked to in passing.** At each milestone, Claude *prompts* the user to commit: it says what changed and suggests a commit message, and the user reviews the diff and commits it themselves.
- **Work in small steps,** one feature at a time. Leave the game compiling and playable after each step.

## Project facts
- The git root is this folder (`my-app/`). It is a Create React App project: `npm start` runs it and `npm test` runs Jest.
- The legacy single-file app is kept for reference at `pre-redux/OldApp.js`. Legacy components are in `pre-redux/Components/`.
