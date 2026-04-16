import { DEFAULT_SETTINGS, mergeSettings, validateTodo } from "./models.js";
import {
  buildTodoFromForm,
  computeStats,
  computeVisibleTodos,
  createRecurringTodo,
  mergeImportedTodos,
  moveTodoByOffset,
  reorderTodos,
  shouldTriggerReminder,
  toExportPayload,
  updateTodo,
} from "./services.js";
import { createStorageService } from "./storage.js";
import { announce, closeEditDialog, openEditDialog, renderStats, renderTodoList, setEmptyState } from "./ui.js";

const storage = createStorageService();
const loaded = storage.loadState();

const state = {
  todos: loaded.todos,
  settings: mergeSettings(loaded.settings || DEFAULT_SETTINGS),
  usingFallbackStorage: loaded.isFallback,
  editingTodoId: null,
  draggedTodoId: null,
};

const elements = {
  todoForm: mustFind("todoForm"),
  todoList: mustFind("todoList"),
  statsRegion: mustFind("statsRegion"),
  liveRegion: mustFind("liveRegion"),
  emptyState: mustFind("emptyState"),
  formError: mustFind("formError"),
  themeToggleBtn: mustFind("themeToggleBtn"),
  notifyPermissionBtn: mustFind("notifyPermissionBtn"),
  searchInput: mustFind("searchInput"),
  statusFilter: mustFind("statusFilter"),
  priorityFilter: mustFind("priorityFilter"),
  sortBy: mustFind("sortBy"),
  clearCompletedBtn: mustFind("clearCompletedBtn"),
  exportBtn: mustFind("exportBtn"),
  importBtn: mustFind("importBtn"),
  importInput: mustFind("importInput"),
  editDialog: mustFind("editDialog"),
  editForm: mustFind("editForm"),
  cancelEditBtn: mustFind("cancelEditBtn"),
};

initialize();

function initialize() {
  syncSettingsToControls();
  applyTheme();
  bindEvents();
  render();
  startReminderLoop();

  announce(elements.liveRegion, "Todo app loaded.");
}

function bindEvents() {
  elements.todoForm.addEventListener("submit", onCreateTodo);

  elements.todoList.addEventListener("click", onTodoListClick);
  elements.todoList.addEventListener("change", onTodoListChange);
  elements.todoList.addEventListener("dragstart", onDragStart);
  elements.todoList.addEventListener("dragover", onDragOver);
  elements.todoList.addEventListener("dragleave", onDragLeave);
  elements.todoList.addEventListener("drop", onDrop);
  elements.todoList.addEventListener("dragend", onDragEnd);

  elements.themeToggleBtn.addEventListener("click", () => {
    state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
    applyTheme();
    persist();
    announce(elements.liveRegion, `Theme switched to ${state.settings.theme} mode.`);
  });

  elements.notifyPermissionBtn.addEventListener("click", requestNotificationPermission);

  elements.searchInput.addEventListener("input", debounce((event) => {
    state.settings.searchText = event.target.value;
    render();
    persist();
  }, 150));

  elements.statusFilter.addEventListener("change", (event) => {
    state.settings.statusFilter = event.target.value;
    render();
    persist();
  });

  elements.priorityFilter.addEventListener("change", (event) => {
    state.settings.priorityFilter = event.target.value;
    render();
    persist();
  });

  elements.sortBy.addEventListener("change", (event) => {
    state.settings.sortBy = event.target.value;
    render();
    persist();
  });

  elements.clearCompletedBtn.addEventListener("click", () => {
    const completedCount = state.todos.filter((todo) => todo.completed).length;
    if (!completedCount) {
      announce(elements.liveRegion, "No completed tasks to clear.");
      return;
    }

    const confirmed = window.confirm(`Delete ${completedCount} completed task(s)?`);
    if (!confirmed) return;

    state.todos = state.todos.filter((todo) => !todo.completed).map((todo, index) => ({ ...todo, order: index }));
    persist();
    render();
    announce(elements.liveRegion, `${completedCount} completed task(s) removed.`);
  });

  elements.exportBtn.addEventListener("click", onExport);
  elements.importBtn.addEventListener("click", () => elements.importInput.click());
  elements.importInput.addEventListener("change", onImport);

  elements.editForm.addEventListener("submit", onEditSubmit);
  elements.cancelEditBtn.addEventListener("click", () => {
    state.editingTodoId = null;
    closeEditDialog(elements.editDialog);
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.key.toLowerCase() === "n") {
      event.preventDefault();
      elements.todoForm.elements.title.focus();
      announce(elements.liveRegion, "Focus moved to new task title.");
    }
  });
}

function onCreateTodo(event) {
  event.preventDefault();
  elements.formError.textContent = "";

  try {
    const formData = new FormData(elements.todoForm);
    const todo = buildTodoFromForm(formData, state.todos.length);

    state.todos = [...state.todos, todo].map((item, index) => ({ ...item, order: index }));
    elements.todoForm.reset();
    elements.todoForm.elements.priority.value = "medium";
    elements.todoForm.elements.recurrence.value = "none";
    elements.todoForm.elements.reminderMinutes.value = "0";

    persist();
    render();
    announce(elements.liveRegion, `Task ${todo.title} added.`);
  } catch (error) {
    elements.formError.textContent = error instanceof Error ? error.message : "Unable to create task.";
  }
}

function onTodoListClick(event) {
  const listItem = event.target.closest(".todo-item");
  if (!listItem) return;

  const todoId = listItem.dataset.todoId;
  const todo = findTodo(todoId);
  if (!todo) return;

  if (event.target.closest(".delete-btn")) {
    const confirmed = window.confirm(`Delete \"${todo.title}\"?`);
    if (!confirmed) return;

    state.todos = state.todos.filter((item) => item.id !== todoId).map((item, index) => ({ ...item, order: index }));
    persist();
    render();
    announce(elements.liveRegion, `Task ${todo.title} deleted.`);
    return;
  }

  if (event.target.closest(".edit-btn")) {
    state.editingTodoId = todoId;
    openEditDialog(elements.editDialog, elements.editForm, todo);
    return;
  }

  if (event.target.closest(".move-up-btn")) {
    state.todos = moveTodoByOffset(state.todos, todoId, -1);
    persist();
    render();
    announce(elements.liveRegion, `${todo.title} moved up.`);
    return;
  }

  if (event.target.closest(".move-down-btn")) {
    state.todos = moveTodoByOffset(state.todos, todoId, 1);
    persist();
    render();
    announce(elements.liveRegion, `${todo.title} moved down.`);
  }
}

function onTodoListChange(event) {
  if (!event.target.classList.contains("todo-check")) return;

  const listItem = event.target.closest(".todo-item");
  if (!listItem) return;

  const todoId = listItem.dataset.todoId;
  const todo = findTodo(todoId);
  if (!todo) return;

  const completed = event.target.checked;

  try {
    const updated = updateTodo(todo, {
      completed,
      updatedAt: new Date().toISOString(),
      reminderSentAt: completed ? null : todo.reminderSentAt,
    });

    state.todos = state.todos.map((item) => (item.id === todoId ? updated : item));

    if (!todo.completed && completed) {
      const recurring = createRecurringTodo(todo, state.todos.length);
      if (recurring) {
        state.todos = [...state.todos, recurring].map((item, index) => ({ ...item, order: index }));
        announce(elements.liveRegion, `${todo.title} completed. Recurring task added.`);
      } else {
        announce(elements.liveRegion, `${todo.title} completed.`);
      }
    } else {
      announce(elements.liveRegion, `${todo.title} reopened.`);
    }

    persist();
    render();
  } catch (error) {
    event.target.checked = todo.completed;
    announce(elements.liveRegion, error instanceof Error ? error.message : "Failed to update task.");
  }
}

function onEditSubmit(event) {
  event.preventDefault();
  if (!state.editingTodoId) return;

  const todo = findTodo(state.editingTodoId);
  if (!todo) {
    closeEditDialog(elements.editDialog);
    return;
  }

  const formData = new FormData(elements.editForm);

  try {
    const updated = updateTodo(todo, {
      title: formData.get("title"),
      description: formData.get("description"),
      priority: formData.get("priority"),
      dueDate: formData.get("dueDate"),
      updatedAt: new Date().toISOString(),
    });

    state.todos = state.todos.map((item) => (item.id === todo.id ? updated : item));
    state.editingTodoId = null;
    closeEditDialog(elements.editDialog);
    persist();
    render();
    announce(elements.liveRegion, `${updated.title} updated.`);
  } catch (error) {
    announce(elements.liveRegion, error instanceof Error ? error.message : "Unable to save changes.");
  }
}

function onDragStart(event) {
  const item = event.target.closest(".todo-item");
  if (!item) return;

  state.draggedTodoId = item.dataset.todoId;
  item.classList.add("dragging");
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.draggedTodoId);
  }
}

function onDragOver(event) {
  event.preventDefault();
  const item = event.target.closest(".todo-item");
  if (!item) return;

  item.classList.add("drag-over");
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
}

function onDragLeave(event) {
  const item = event.target.closest(".todo-item");
  if (!item) return;
  item.classList.remove("drag-over");
}

function onDrop(event) {
  event.preventDefault();
  const targetItem = event.target.closest(".todo-item");
  if (!targetItem) return;

  const targetTodoId = targetItem.dataset.todoId;
  state.todos = reorderTodos(state.todos, state.draggedTodoId, targetTodoId);
  state.draggedTodoId = null;

  persist();
  render();
  announce(elements.liveRegion, "Task order updated.");
}

function onDragEnd() {
  state.draggedTodoId = null;
  elements.todoList.querySelectorAll(".todo-item").forEach((item) => {
    item.classList.remove("dragging", "drag-over");
  });
}

function onExport() {
  try {
    const payload = toExportPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `todo-export-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);

    announce(elements.liveRegion, "Tasks exported.");
  } catch (error) {
    announce(elements.liveRegion, error instanceof Error ? error.message : "Export failed.");
  }
}

function onImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const importedTodos = Array.isArray(parsed.todos) ? parsed.todos.map(validateTodo) : [];
      const importedSettings = mergeSettings(parsed.settings || {});

      const replace = window.confirm("Replace existing tasks with imported tasks? Select Cancel to merge.");
      state.todos = replace
        ? importedTodos.map((todo, index) => ({ ...todo, order: index }))
        : mergeImportedTodos(state.todos, importedTodos);
      state.settings = replace ? importedSettings : mergeSettings({ ...state.settings, ...importedSettings });

      syncSettingsToControls();
      applyTheme();
      persist();
      render();
      announce(elements.liveRegion, `Imported ${importedTodos.length} task(s).`);
    } catch (error) {
      announce(elements.liveRegion, error instanceof Error ? `Import failed: ${error.message}` : "Import failed.");
    } finally {
      elements.importInput.value = "";
    }
  };
  reader.readAsText(file);
}

function render() {
  const visibleTodos = computeVisibleTodos(state.todos, state.settings);
  const stats = computeStats(state.todos);

  renderTodoList(elements.todoList, visibleTodos);
  renderStats(elements.statsRegion, stats, state.usingFallbackStorage);
  setEmptyState(elements.emptyState, visibleTodos.length === 0);
}

function persist() {
  const result = storage.saveState({ todos: state.todos, settings: state.settings });
  state.usingFallbackStorage = Boolean(result.fallback);

  if (!result.success) {
    announce(elements.liveRegion, "Unable to persist changes locally.");
    return;
  }

  if (result.quotaRecovered) {
    state.todos = state.todos.filter((todo) => !todo.completed).map((todo, index) => ({ ...todo, order: index }));
    announce(elements.liveRegion, "Storage was full. Completed tasks were removed.");
  }
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.settings.theme);
  elements.themeToggleBtn.textContent = state.settings.theme === "dark" ? "Light Mode" : "Dark Mode";
}

function syncSettingsToControls() {
  elements.searchInput.value = state.settings.searchText;
  elements.statusFilter.value = state.settings.statusFilter;
  elements.priorityFilter.value = state.settings.priorityFilter;
  elements.sortBy.value = state.settings.sortBy;
}

function findTodo(todoId) {
  return state.todos.find((todo) => todo.id === todoId) || null;
}

function startReminderLoop() {
  window.setInterval(() => {
    if (typeof Notification === "undefined") return;

    const now = Date.now();
    let changed = false;

    state.todos = state.todos.map((todo) => {
      if (!shouldTriggerReminder(todo, now)) return todo;

      const message = `${todo.title} is due soon.`;
      announce(elements.liveRegion, message);

      if (Notification.permission === "granted") {
        new Notification("Task Reminder", { body: message });
      }

      changed = true;
      return {
        ...todo,
        reminderSentAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    if (changed) persist();
  }, 30000);
}

async function requestNotificationPermission() {
  try {
    if (typeof Notification === "undefined") {
      announce(elements.liveRegion, "Notifications are not supported in this browser.");
      return;
    }

    const permission = await Notification.requestPermission();
    announce(elements.liveRegion, `Notification permission: ${permission}.`);
  } catch (error) {
    announce(elements.liveRegion, error instanceof Error ? error.message : "Unable to request notifications.");
  }
}

function debounce(callback, delay) {
  let timeoutId;
  return (...args) => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => callback(...args), delay);
  };
}

function mustFind(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing required element: ${id}`);
  }
  return element;
}
