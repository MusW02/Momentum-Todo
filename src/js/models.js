const PRIORITIES = ["high", "medium", "low"];
const RECURRENCE = ["none", "daily", "weekly", "monthly"];

export const DEFAULT_SETTINGS = {
  theme: "dark",
  searchText: "",
  statusFilter: "active",
  priorityFilter: "all",
  sortBy: "order",
};

export function createTodo(input, order) {
  const now = new Date().toISOString();
  const todo = {
    id: createId(),
    title: String(input.title || "").trim(),
    description: String(input.description || "").trim(),
    completed: false,
    priority: PRIORITIES.includes(input.priority) ? input.priority : "medium",
    dueDate: normalizeDate(input.dueDate),
    recurrence: RECURRENCE.includes(input.recurrence) ? input.recurrence : "none",
    reminderMinutes: normalizeReminderMinutes(input.reminderMinutes),
    reminderSentAt: null,
    order,
    createdAt: now,
    updatedAt: now,
  };

  return validateTodo(todo);
}

export function validateTodo(candidate) {
  const todo = { ...candidate };

  if (!todo.id || typeof todo.id !== "string") {
    throw new Error("Todo id is missing.");
  }

  todo.title = String(todo.title || "").trim();
  if (!todo.title) {
    throw new Error("Task title is required.");
  }

  if (todo.title.length > 120) {
    throw new Error("Task title is too long.");
  }

  todo.description = String(todo.description || "").trim();
  if (todo.description.length > 600) {
    throw new Error("Task description is too long.");
  }

  if (!PRIORITIES.includes(todo.priority)) {
    throw new Error("Invalid priority value.");
  }

  todo.completed = Boolean(todo.completed);
  todo.dueDate = normalizeDate(todo.dueDate);

  if (!RECURRENCE.includes(todo.recurrence)) {
    todo.recurrence = "none";
  }

  todo.reminderMinutes = normalizeReminderMinutes(todo.reminderMinutes);
  todo.reminderSentAt = todo.reminderSentAt || null;

  todo.order = Number.isFinite(todo.order) ? todo.order : 0;
  todo.createdAt = isValidISO(todo.createdAt) ? todo.createdAt : new Date().toISOString();
  todo.updatedAt = isValidISO(todo.updatedAt) ? todo.updatedAt : todo.createdAt;

  return todo;
}

export function mergeSettings(nextSettings) {
  const merged = { ...DEFAULT_SETTINGS, ...nextSettings };
  if (merged.theme !== "light" && merged.theme !== "dark") merged.theme = "dark";
  if (!["all", "active", "completed"].includes(merged.statusFilter)) merged.statusFilter = "active";
  if (!["all", ...PRIORITIES].includes(merged.priorityFilter)) merged.priorityFilter = "all";
  if (!["order", "dueDate", "priority", "createdAt"].includes(merged.sortBy)) merged.sortBy = "order";
  merged.searchText = String(merged.searchText || "");
  return merged;
}

export function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  // Keep only date component to avoid timezone drift for due dates.
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizeReminderMinutes(value) {
  const allowed = new Set([0, 15, 30, 60, 1440]);
  const numeric = Number.parseInt(String(value ?? 0), 10);
  return allowed.has(numeric) ? numeric : 0;
}

export function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `todo-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
}

function isValidISO(value) {
  if (!value || typeof value !== "string") return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

export { PRIORITIES, RECURRENCE };
