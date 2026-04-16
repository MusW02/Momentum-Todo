import { mergeSettings, validateTodo } from "./models.js";

const KEYS = {
  state: "todo-app:state",
  settings: "todo-app:settings",
  schemaVersion: "todo-app:schema-version",
};

const SCHEMA_VERSION = 2;

export function createStorageService() {
  const localStorageAvailable = canUseLocalStorage();
  const memoryState = { todos: [], settings: null };

  function loadState() {
    try {
      if (!localStorageAvailable) {
        return {
          todos: [...memoryState.todos],
          settings: mergeSettings(memoryState.settings || {}),
          isFallback: true,
        };
      }

      const rawState = localStorage.getItem(KEYS.state);
      const rawSettings = localStorage.getItem(KEYS.settings);
      const rawSchemaVersion = Number(localStorage.getItem(KEYS.schemaVersion) || 1);

      const parsedState = safeJsonParse(rawState, { todos: [] });
      const parsedSettings = safeJsonParse(rawSettings, {});

      const migrated = migrateState(parsedState, parsedSettings, rawSchemaVersion);
      return {
        todos: migrated.todos,
        settings: migrated.settings,
        isFallback: false,
      };
    } catch (error) {
      console.error("Failed to load state from storage.", error);
      return {
        todos: [],
        settings: mergeSettings({}),
        isFallback: !localStorageAvailable,
      };
    }
  }

  function saveState(nextState) {
    const normalizedTodos = normalizeTodos(nextState.todos || []);
    const normalizedSettings = mergeSettings(nextState.settings || {});

    if (!localStorageAvailable) {
      memoryState.todos = [...normalizedTodos];
      memoryState.settings = { ...normalizedSettings };
      return { success: true, fallback: true };
    }

    try {
      localStorage.setItem(KEYS.state, JSON.stringify({ todos: normalizedTodos }));
      localStorage.setItem(KEYS.settings, JSON.stringify(normalizedSettings));
      localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION));
      return { success: true, fallback: false };
    } catch (error) {
      if (isQuotaExceededError(error)) {
        console.warn("Storage quota exceeded. Purging completed tasks.");
        const activeOnly = normalizedTodos.filter((todo) => !todo.completed);
        try {
          localStorage.setItem(KEYS.state, JSON.stringify({ todos: activeOnly }));
          localStorage.setItem(KEYS.settings, JSON.stringify(normalizedSettings));
          localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION));
          return { success: true, quotaRecovered: true, fallback: false };
        } catch (nestedError) {
          console.error("Failed to recover from quota exceeded.", nestedError);
          return { success: false, error: nestedError, fallback: false };
        }
      }

      console.error("Failed to save state.", error);
      return { success: false, error, fallback: false };
    }
  }

  return {
    loadState,
    saveState,
  };
}

function migrateState(parsedState, parsedSettings, schemaVersion) {
  let todos = Array.isArray(parsedState.todos) ? parsedState.todos : [];
  let settings = mergeSettings(parsedSettings || {});

  if (!Number.isFinite(schemaVersion) || schemaVersion < 2) {
    todos = todos.map((todo, index) => ({
      ...todo,
      recurrence: todo.recurrence || "none",
      reminderMinutes: Number.isFinite(todo.reminderMinutes) ? todo.reminderMinutes : 0,
      reminderSentAt: todo.reminderSentAt || null,
      order: Number.isFinite(todo.order) ? todo.order : index,
    }));
  }

  return {
    todos: normalizeTodos(todos),
    settings,
  };
}

function normalizeTodos(todos) {
  return todos
    .map((todo, index) => {
      try {
        return validateTodo({ ...todo, order: Number.isFinite(todo.order) ? todo.order : index });
      } catch (_error) {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order)
    .map((todo, index) => ({ ...todo, order: index }));
}

function safeJsonParse(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch (_error) {
    return fallback;
  }
}

function canUseLocalStorage() {
  try {
    const key = "todo-app:storage-test";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch (_error) {
    return false;
  }
}

function isQuotaExceededError(error) {
  return error instanceof DOMException && (
    error.code === 22 ||
    error.code === 1014 ||
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED"
  );
}
