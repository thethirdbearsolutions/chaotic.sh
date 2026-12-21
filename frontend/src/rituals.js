/**
 * Rituals module - condition builder UI components
 */

import { escapeAttr, escapeHtml, formatStatus, formatPriority, formatIssueType } from './utils.js';
import { registerActions } from './event-delegation.js';
import { STATUS_ORDER, PRIORITY_OPTIONS, ISSUE_TYPE_OPTIONS } from './constants.js';

// Supported fields and their valid operators
const FIELD_OPERATORS = {
    estimate: ['gte', 'lte', 'eq', 'isnull'],
    priority: ['eq', 'in', 'isnull'],
    issue_type: ['eq', 'in', 'isnull'],
    status: ['eq', 'in', 'isnull'],
    labels: ['contains', 'isnull']
};

const OPERATOR_LABELS = {
    eq: 'equals',
    in: 'is any of',
    gte: '>=',
    lte: '<=',
    contains: 'has all of',
    isnull: 'is empty'
};

// The values a priority, status or issue type can take (CHT-2189): an
// "equals" row picks one from a list, an "is any of" row is checked
// against it before saving, so a typo is caught here, not as a 422.
const ENUM_VALUES = {
    // Looked up when called, not at load: modules whose tests mock
    // utils.js without these import this one too.
    priority: { values: PRIORITY_OPTIONS, label: (v) => formatPriority(v) },
    status: { values: STATUS_ORDER, label: (v) => formatStatus(v) },
    issue_type: { values: ISSUE_TYPE_OPTIONS, label: (v) => formatIssueType(v) },
};

/**
 * The value control of one row: a yes/no choice for "is empty", a list of
 * the real values for an enum "equals", else a text box.
 */
function renderValueControl(rowId, field, operator, value) {
    if (operator === 'isnull') {
        // false is "has a value": kept as stored, not turned into true (CHT-2189).
        const isFalse = value === false;
        return `<select class="condition-bool" id="condition-bool-${rowId}" aria-label="Is empty">
                <option value="true"${isFalse ? '' : ' selected'}>yes</option>
                <option value="false"${isFalse ? ' selected' : ''}>no (has a value)</option>
            </select>`;
    }
    const enumField = ENUM_VALUES[field];
    if (enumField && operator === 'eq') {
        const raw = value == null ? '' : String(value);
        // "High" is high: a stored value that differs only in case selects
        // the real option instead of showing a second "High (unknown)".
        const normalized = normalizeEnum(raw);
        const current = enumField.values.includes(normalized) ? normalized : raw;
        const known = enumField.values.includes(current);
        const options = enumField.values.map(v =>
            `<option value="${escapeAttr(v)}"${v === current ? ' selected' : ''}>${escapeHtml(enumField.label(v))}</option>`
        );
        if (current && !known) {
            // A stored value the app does not know is shown, not silently replaced.
            // Kept as stored if left alone, so it doesn't block saving the
            // ritual's other fields; the server checks it if it is changed.
            options.unshift(`<option value="${escapeAttr(current)}" data-stored-unknown="true" selected>${escapeHtml(current)} (unknown)</option>`);
        }
        // The value as stored: left alone, it is saved back unchanged, so an
        // untouched row never makes the conditions look edited (and sent).
        return `<select class="condition-value" id="condition-value-${rowId}" aria-label="Value" data-stored="${escapeAttr(raw)}">${options.join('')}</select>`;
    }
    const display = value === true || value === false ? '' : (Array.isArray(value) ? value.join(', ') : (value ?? ''));
    let placeholder = 'Value';
    if (enumField && operator === 'in') placeholder = `e.g. ${enumField.values.slice(1, 3).join(', ')}`;
    else if (operator === 'contains') placeholder = 'label names, e.g. backend, security';
    else if (field === 'estimate') placeholder = 'Number';
    return `<input type="text" class="condition-value" id="condition-value-${rowId}" value="${escapeAttr(String(display))}" placeholder="${escapeAttr(placeholder)}" aria-label="Value">`;
}

let conditionRowCounter = 0;

/**
 * Render the condition builder HTML with existing conditions
 */
function renderConditionBuilder(conditions) {
    conditionRowCounter = 0;
    let rowsHtml = '';

    if (conditions && typeof conditions === 'object') {
        for (const [key, value] of Object.entries(conditions)) {
            const [field, operator] = key.split('__');
            rowsHtml += renderConditionRow(field, operator, value);
        }
    }

    return `
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${rowsHtml}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to. For "is any of" and "has all of", separate values with commas: "is any of" matches a ticket with one of them; "has all of" needs every listed label.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `;
}

/**
 * Render a single condition row
 */
function renderConditionRow(field = '', operator = '', value = '') {
    const rowId = conditionRowCounter++;
    const fieldOptions = Object.keys(FIELD_OPERATORS).map(f =>
        `<option value="${f}" ${f === field ? 'selected' : ''}>${f}</option>`
    ).join('');

    const operators = field ? FIELD_OPERATORS[field] : FIELD_OPERATORS.estimate;
    const operatorOptions = operators.map(op =>
        `<option value="${op}" ${op === operator ? 'selected' : ''}>${OPERATOR_LABELS[op]}</option>`
    ).join('');

    const shownOperator = operator || operators[0];

    return `
        <div class="condition-row" id="condition-row-${rowId}">
            <select class="condition-field" data-action="update-operator-options" data-row-id="${rowId}">
                <option value="">Select field...</option>
                ${fieldOptions}
            </select>
            <select class="condition-operator" id="condition-operator-${rowId}" data-action="toggle-value-input" data-row-id="${rowId}">
                ${operatorOptions}
            </select>
            <span class="condition-value-slot" id="condition-value-slot-${rowId}">${renderValueControl(rowId, field, shownOperator, value)}</span>
            <button type="button" class="btn btn-secondary btn-small" data-action="remove-condition-row" data-row-id="${rowId}">&times;</button>
        </div>
    `;
}

/**
 * Add a new empty condition row
 */
function addConditionRow() {
    const container = document.getElementById('condition-rows');
    if (container) {
        container.insertAdjacentHTML('beforeend', renderConditionRow());
    }
    clearConditionError();
}

/**
 * Remove a condition row by ID
 */
function removeConditionRow(rowId) {
    const row = document.getElementById(`condition-row-${rowId}`);
    if (row) {
        row.remove();
    }
    clearConditionError();
}

/**
 * Update operator dropdown when field changes
 */
function updateOperatorOptions(rowId) {
    const row = document.getElementById(`condition-row-${rowId}`);
    if (!row) return;

    const fieldSelect = row.querySelector('.condition-field');
    const operatorSelect = row.querySelector('.condition-operator');
    const field = fieldSelect.value;

    if (!field) return;

    const operators = FIELD_OPERATORS[field] || [];
    operatorSelect.innerHTML = operators.map(op =>
        `<option value="${op}">${OPERATOR_LABELS[op]}</option>`
    ).join('');

    toggleValueInput(rowId);
    clearConditionError();
}

/**
 * Swap the row's value control for the one its field and operator need,
 * keeping a typed value when the new control can show it.
 */
function toggleValueInput(rowId) {
    const row = document.getElementById(`condition-row-${rowId}`);
    const slot = document.getElementById(`condition-value-slot-${rowId}`);
    if (!row || !slot) return;
    const field = row.querySelector('.condition-field')?.value || '';
    const operator = row.querySelector('.condition-operator')?.value || '';
    // Only typed text carries over: a value picked from a list or a
    // yes/no was never typed, and would land in a text box unasked.
    const typed = slot.querySelector('input.condition-value')?.value || '';
    slot.innerHTML = renderValueControl(rowId, field, operator, typed);
}

/**
 * Show error message in the condition builder
 */
function showConditionError(message) {
    const errorEl = document.getElementById('condition-error');
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }
}

/**
 * Clear error message
 */
function clearConditionError() {
    const errorEl = document.getElementById('condition-error');
    if (errorEl) {
        errorEl.style.display = 'none';
    }
}

/**
 * Collect all condition rows into a conditions object for API.
 * Returns null if no conditions, or throws an error if validation fails.
 */
function collectConditions() {
    const rows = document.querySelectorAll('.condition-row');
    const conditions = {};
    const seenKeys = new Set();

    for (const row of rows) {
        const field = row.querySelector('.condition-field')?.value;
        const operator = row.querySelector('.condition-operator')?.value;
        const valueInput = row.querySelector('.condition-value');
        let value = valueInput?.value?.trim();

        // Skip completely empty rows (user added but didn't fill in)
        if (!field && !operator) continue;

        // Validate incomplete rows
        if (!field) {
            showConditionError('Please select a field for all condition rows, or remove empty rows.');
            throw new Error('Incomplete condition row: missing field');
        }
        if (!operator) {
            showConditionError('Please select an operator for all condition rows.');
            throw new Error('Incomplete condition row: missing operator');
        }

        const key = `${field}__${operator}`;

        // Check for duplicate keys
        if (seenKeys.has(key)) {
            showConditionError(`Duplicate condition: ${field} ${OPERATOR_LABELS[operator]}. Each field+operator combination can only be used once.`);
            throw new Error(`Duplicate condition key: ${key}`);
        }
        seenKeys.add(key);

        if (operator === 'isnull') {
            // "no (has a value)" saves false (CHT-2189).
            conditions[key] = row.querySelector('.condition-bool')?.value !== 'false';
        } else if (operator === 'in' || operator === 'contains') {
            // Parse comma-separated values into array
            conditions[key] = value ? value.split(',').map(v => v.trim()).filter(v => v) : [];
            const enumField = ENUM_VALUES[field];
            if (enumField) conditions[key] = conditions[key].map(v => enumValue(field, v, key));
        } else if (operator === 'gte' || operator === 'lte' || field === 'estimate') {
            // Validate and parse numeric values
            if (!value) {
                showConditionError(`Please enter a numeric value for ${field} ${OPERATOR_LABELS[operator]}.`);
                throw new Error(`Missing numeric value for ${key}`);
            }
            const parsed = parseInt(value, 10);
            if (isNaN(parsed)) {
                showConditionError(`Invalid number "${value}" for ${field}. Please enter a valid integer.`);
                throw new Error(`Invalid numeric value for ${key}: ${value}`);
            }
            conditions[key] = parsed;
        } else if (ENUM_VALUES[field] && (valueInput?.selectedOptions?.[0]?.dataset.storedUnknown
            || (valueInput?.dataset.stored && normalizeEnum(valueInput.dataset.stored) === value))) {
            conditions[key] = valueInput.dataset.stored || value;
        } else {
            conditions[key] = ENUM_VALUES[field] ? enumValue(field, value, key) : value;
        }
    }

    clearConditionError();
    return Object.keys(conditions).length > 0 ? conditions : null;
}

/**
 * One priority, status or type value as the server stores it. Read
 * case-insensitively and with spaces for underscores, so "In Progress",
 * as the "equals" list shows it, is in_progress. Anything else is refused
 * here, naming the row, rather than by the server (CHT-2189).
 */
function normalizeEnum(raw) {
    return String(raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function enumValue(field, raw, key) {
    const { values } = ENUM_VALUES[field];
    const normalized = normalizeEnum(raw);
    if (values.includes(normalized)) return normalized;
    const name = field.replace('_', ' ');
    showConditionError(`Unknown ${name} "${raw}" in the ${name} ${OPERATOR_LABELS[key.split('__')[1]]} row. Use: ${values.join(', ')}.`);
    throw new Error(`Unknown ${field} value for ${key}: ${raw}`);
}

// Register delegated event handlers
registerActions({
    'add-condition-row': () => {
        addConditionRow();
    },
    'remove-condition-row': (_event, data) => {
        removeConditionRow(Number(data.rowId));
    },
    'update-operator-options': (_event, data) => {
        updateOperatorOptions(Number(data.rowId));
    },
    'toggle-value-input': (_event, data) => {
        toggleValueInput(Number(data.rowId));
    },
});


export {
    renderConditionBuilder,
    addConditionRow,
    removeConditionRow,
    updateOperatorOptions,
    toggleValueInput,
    collectConditions,
    FIELD_OPERATORS,
    OPERATOR_LABELS,
    ENUM_VALUES
};
