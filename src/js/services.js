import { PRIORITIES, createTodo, normalizeDate, validateTodo } from "./models.js";

const PRIORITY_WEIGHT = {
  high: 0,
  medium: 1,
  low: 2,
};

export function buildTodoFromForm(formData, order) {
  return createTodo(
    {
      title: formData.get("title"),
      description: formData.get("description"),
      priority: formData.get("priority"),
      dueDate: formData.get("dueDate"),
      recurrence: formData.get("recurrence"),
      reminderMinutes: formData.get("reminderMinutes"),
    },
    order,
  );
}

export function updateTodo(existing, patch) {
  return validateTodo({
    ...existing,
    ...patch,
    recurrence: patch.recurrence ?? existing.recurrence,
    reminderMinutes: patch.reminderMinutes ?? existing.reminderMinutes,
    order: Number.isFinite(patch.order) ? patch.order : existing.order,
    updatedAt: patch.updatedAt || new Date().toISOString(),
  });
}

export function computeVisibleTodos(todos, settings) {
  const search = settings.searchText.trim().toLowerCase();

  const filtered = todos.filter((todo) => {
    if (settings.statusFilter === "active" && todo.completed) return false;
    if (settings.statusFilter === "completed" && !todo.completed) return false;
    if (settings.priorityFilter !== "all" && todo.priority !== settings.priorityFilter) return false;

    if (search) {
      const haystack = `${todo.title} ${todo.description}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  return sortTodos(filtered, settings.sortBy);
}

export function sortTodos(todos, sortBy) {
  const items = [...todos];

  if (sortBy === "dueDate") {
    items.sort((a, b) => compareDueDate(a.dueDate, b.dueDate) || a.order - b.order);
    return items;
  }

  if (sortBy === "priority") {
    items.sort((a, b) => {
      const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      return diff || compareDueDate(a.dueDate, b.dueDate) || a.order - b.order;
    });
    return items;
  }

  if (sortBy === "createdAt") {
    items.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return items;
  }

  items.sort((a, b) => a.order - b.order);
  return items;
}

export function computeStats(todos) {
  const total = todos.length;
  const completed = todos.filter((todo) => todo.completed).length;
  const overdue = todos.filter((todo) => isOverdue(todo)).length;
  return {
    total,
    completed,
    active: total - completed,
    overdue,
  };
}

export function isOverdue(todo) {
  if (!todo.dueDate || todo.completed) return false;
  const due = new Date(`${todo.dueDate}T23:59:59`);
  return due.getTime() < Date.now();
}

export function formatDueLabel(todo) {
  if (!todo.dueDate) return "No due date";
  const dueDate = new Date(`${todo.dueDate}T00:00:00`);
  if (Number.isNaN(dueDate.getTime())) return "No due date";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  if (dueDate.getTime() === today.getTime()) return "Due today";
  if (dueDate.getTime() === tomorrow.getTime()) return "Due tomorrow";

  return `Due ${dueDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

export function reorderTodos(todos, draggedId, targetId) {
  if (!draggedId || !targetId || draggedId === targetId) return todos;

  const items = [...todos].sort((a, b) => a.order - b.order);
  const fromIndex = items.findIndex((todo) => todo.id === draggedId);
  const toIndex = items.findIndex((todo) => todo.id === targetId);

  if (fromIndex === -1 || toIndex === -1) return todos;

  const [moved] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, moved);

  return items.map((todo, index) => ({ ...todo, order: index }));
}

export function moveTodoByOffset(todos, todoId, offset) {
  const items = [...todos].sort((a, b) => a.order - b.order);
  const index = items.findIndex((todo) => todo.id === todoId);
  if (index === -1) return todos;

  const newIndex = index + offset;
  if (newIndex < 0 || newIndex >= items.length) return todos;

  const [moved] = items.splice(index, 1);
  items.splice(newIndex, 0, moved);
  return items.map((todo, idx) => ({ ...todo, order: idx }));
}

export function createRecurringTodo(original, nextOrder) {
  if (original.recurrence === "none") return null;

  const seedDate = original.dueDate ? new Date(`${original.dueDate}T00:00:00`) : new Date();
  if (Number.isNaN(seedDate.getTime())) return null;

  if (original.recurrence === "daily") {
    seedDate.setDate(seedDate.getDate() + 1);
  } else if (original.recurrence === "weekly") {
    seedDate.setDate(seedDate.getDate() + 7);
  } else if (original.recurrence === "monthly") {
    seedDate.setMonth(seedDate.getMonth() + 1);
  }

  return createTodo(
    {
      title: original.title,
      description: original.description,
      priority: original.priority,
      dueDate: normalizeDate(seedDate),
      recurrence: original.recurrence,
      reminderMinutes: original.reminderMinutes,
    },
    nextOrder,
  );
}

export function shouldTriggerReminder(todo, nowTimestamp) {
  if (todo.completed || !todo.dueDate || !todo.reminderMinutes) return false;

  const dueTs = new Date(`${todo.dueDate}T23:59:59`).getTime();
  if (Number.isNaN(dueTs)) return false;

  const triggerAt = dueTs - todo.reminderMinutes * 60 * 1000;
  const alreadyReminded = todo.reminderSentAt && Number(new Date(todo.reminderSentAt).getTime()) >= triggerAt;

  return !alreadyReminded && nowTimestamp >= triggerAt;
}

export function toExportPayload(state) {
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    todos: state.todos,
    settings: state.settings,
  };
}

export function mergeImportedTodos(existingTodos, importedTodos) {
  const byId = new Map(existingTodos.map((todo) => [todo.id, todo]));

  importedTodos.forEach((todo) => {
    let candidate = todo;
    if (byId.has(candidate.id)) {
      candidate = { ...candidate, id: `${candidate.id}-import-${Math.floor(Math.random() * 10000)}` };
    }
    byId.set(candidate.id, candidate);
  });

  return [...byId.values()]
    .sort((a, b) => a.order - b.order)
    .map((todo, index) => ({ ...todo, order: index }));
}

export function sanitizeForText(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function compareDueDate(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return new Date(`${a}T00:00:00`).getTime() - new Date(`${b}T00:00:00`).getTime();
}

export function isPriority(value) {
  return PRIORITIES.includes(value);
}
