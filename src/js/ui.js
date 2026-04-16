import { formatDueLabel, isOverdue, sanitizeForText } from "./services.js";

export function renderStats(container, stats, usingFallbackStorage) {
  const storageLabel = usingFallbackStorage ? "Session storage fallback" : "Saved locally";
  container.innerHTML = [
    `<span>Total: <strong>${stats.total}</strong></span>`,
    `<span>Active: <strong>${stats.active}</strong></span>`,
    `<span>Completed: <strong>${stats.completed}</strong></span>`,
    `<span>Overdue: <strong>${stats.overdue}</strong></span>`,
    `<span>${storageLabel}</span>`,
  ].join("");
}

export function renderTodoList(container, todos) {
  container.innerHTML = todos
    .map((todo) => {
      const dueLabel = formatDueLabel(todo);
      const overdueClass = isOverdue(todo) ? "due-overdue" : "";
      const completedClass = todo.completed ? "completed" : "";
      const checked = todo.completed ? "checked" : "";

      return `
        <li class="todo-item ${completedClass}" data-todo-id="${todo.id}" draggable="true" aria-label="Task ${sanitizeForText(todo.title)}">
          <div>
            <button class="icon-btn drag-handle" type="button" aria-label="Drag task ${sanitizeForText(todo.title)}" title="Drag to reorder">::</button>
            <input class="todo-check" type="checkbox" ${checked} aria-label="Mark ${sanitizeForText(todo.title)} complete" />
          </div>
          <div class="todo-main">
            <div class="todo-title-row">
              <h3 class="todo-title">${sanitizeForText(todo.title)}</h3>
              <span class="badge priority-${todo.priority}">${capitalize(todo.priority)}</span>
              ${todo.recurrence !== "none" ? `<span class="badge">Repeats ${sanitizeForText(todo.recurrence)}</span>` : ""}
            </div>
            ${todo.description ? `<p class="todo-description">${sanitizeForText(todo.description)}</p>` : ""}
            <div class="todo-meta">
              <span class="badge ${overdueClass}">${sanitizeForText(dueLabel)}</span>
              ${todo.reminderMinutes ? `<span class="badge">Reminder ${todo.reminderMinutes}m</span>` : ""}
            </div>
          </div>
          <div class="todo-actions">
            <button class="icon-btn move-up-btn" type="button" aria-label="Move ${sanitizeForText(todo.title)} up" title="Move up">Up</button>
            <button class="icon-btn move-down-btn" type="button" aria-label="Move ${sanitizeForText(todo.title)} down" title="Move down">Down</button>
            <button class="icon-btn edit-btn" type="button" aria-label="Edit ${sanitizeForText(todo.title)}" title="Edit">Edit</button>
            <button class="icon-btn delete-btn" type="button" aria-label="Delete ${sanitizeForText(todo.title)}" title="Delete">Del</button>
          </div>
        </li>
      `;
    })
    .join("");
}

export function setEmptyState(element, visible) {
  element.hidden = !visible;
}

export function announce(liveRegion, message) {
  liveRegion.textContent = "";
  window.setTimeout(() => {
    liveRegion.textContent = message;
  }, 20);
}

export function openEditDialog(dialog, form, todo) {
  form.elements.title.value = todo.title;
  form.elements.description.value = todo.description;
  form.elements.priority.value = todo.priority;
  form.elements.dueDate.value = todo.dueDate || "";
  dialog.showModal();
}

export function closeEditDialog(dialog) {
  dialog.close();
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
