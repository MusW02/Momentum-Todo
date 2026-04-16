# Momentum Todo

A production-ready Todo web application built with modern Vanilla JavaScript (ES modules), semantic HTML5, and responsive CSS.

Momentum Todo is designed to feel fast, clean, and reliable while still being fully accessible and easy to maintain.

---

## Highlights

- Full CRUD task management
- Priority levels: high, medium, low
- Due dates with native calendar input
- Search, filter, and sort workflows
- Drag-and-drop reordering with keyboard alternatives
- Dark/light mode with saved preference
- Local persistence with schema-aware migration strategy
- Accessibility-first interactions (ARIA + keyboard support)
- Advanced extras: recurrence, reminders, JSON import/export

---

## Tech Stack

- Vanilla JavaScript (ES6+ modules)
- Semantic HTML5
- Responsive CSS (Flexbox + Grid)
- Node.js only for local static dev server
- No runtime UI framework dependencies

---

## Core Features

### Task Management
- Create, edit, complete, and delete tasks
- Inline metadata support: description, priority, due date
- Completed-task cleanup action

### Planning and Prioritization
- Priority badges for quick visual triage
- Due date status (including overdue awareness)
- Recurrence support (daily/weekly/monthly)

### Productivity Utilities
- Real-time search by title/details
- Status and priority filters
- Sorting by custom order, due date, priority, or creation time
- JSON export and import for backup/migration

### UX and Accessibility
- Dark mode by default (toggle to light mode)
- Keyboard shortcut: Alt+N focuses new task input
- ARIA live announcements for dynamic updates
- Focus-visible styling and semantic landmarks
- Drag-and-drop plus move up/down keyboard-friendly controls

---

## Project Structure

```text
todo/
	scripts/
		dev-server.js
	src/
		index.html
		styles.css
		js/
			app.js
			models.js
			services.js
			storage.js
			ui.js
	.gitignore
	package.json
	README.md
```

---

## Architecture Overview

- `src/js/models.js`
	Handles schemas, normalization, and validation rules.

- `src/js/storage.js`
	Encapsulates persistence, schema versioning, safe parsing, fallback mode, and quota recovery.

- `src/js/services.js`
	Contains domain logic for filtering, sorting, recurrence, reminders, and reorder operations.

- `src/js/ui.js`
	Provides rendering helpers and accessibility announcements.

- `src/js/app.js`
	Wires events, state transitions, and module orchestration.

This separation keeps business logic, rendering logic, and storage concerns isolated and maintainable.

---

## Getting Started

### Prerequisites

- Node.js 18+

### Run Locally

```bash
npm install
npm run dev
```

Then open:

```text
http://localhost:5173
```

---

## Keyboard Accessibility

- `Tab` / `Shift+Tab`: navigate interactive controls
- `Space`: toggle task completion checkbox
- `Alt+N`: jump focus to the new task title field
- Move buttons (`Up` / `Down`) provide keyboard alternative to drag-and-drop

---

## Error Handling and Resilience

- Defensive validation for all todo writes
- Corrupted JSON storage recovery with safe defaults
- Storage quota handling with graceful recovery strategy
- Automatic fallback when localStorage is unavailable

---

## Roadmap Ideas

- Automated tests (unit + integration)
- Progressive Web App offline enhancements
- Multi-list workspaces and tag grouping
- Optional cloud sync connector

---

## License

MIT
