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
    labels: ['contains', 'isnull'],
    // By id from the CLI or MCP (CHT-486); here only "is empty", which
    // needs no id. A stored id row is shown and saved back as it is.
    assignee: ['isnull'],
    sprint: ['isnull']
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
        // The server compares with ==, so a stored 0 or 1 means false or true;
        // any other stored value is shown as it is, not read as yes.
        const isFalse = value === false || value === 0;
        const isTrue = value === true || value === 1 || value === '' || value == null;
        const odd = !isFalse && !isTrue;
        const oddOption = odd
            ? `<option value="" data-stored-unknown="true" selected>${escapeHtml(JSON.stringify(value))} (as stored)</option>`
            : '';
        return `<select class="condition-bool" id="condition-bool-${rowId}" aria-label="Is empty" data-action="condition-value-changed" data-row-id="${rowId}">
                ${oddOption}<option value="true"${isTrue ? ' selected' : ''}>yes</option>
                <option value="false"${isFalse ? ' selected' : ''}>no (has a value)</option>
            </select>`;
    }
    const enumField = ENUM_VALUES[field];
    if (enumField && operator === 'eq') {
        const raw = value == null ? '' : String(value);
        const known = enumField.values.includes(raw);
        const options = enumField.values.map(v =>
            `<option value="${escapeAttr(v)}"${v === raw ? ' selected' : ''}>${escapeHtml(enumField.label(v))}</option>`
        );
        if (!raw) {
            // Nothing chosen yet (a new row, or the field just changed): ask,
            // rather than quietly saving the list's first value.
            options.unshift('<option value="" selected disabled>Choose…</option>');
        } else if (!known) {
            // A stored value that is not one of the real ones ("High", or one
            // the app does not know) is shown as it is, not silently replaced,
            // and picking a real value replaces it. Left alone, the row is
            // saved back as stored (collectConditions), so it never blocks
            // saving the ritual's other fields.
            const note = enumField.values.includes(normalizeEnum(raw)) ? 'as stored' : 'unknown';
            options.unshift(`<option value="${escapeAttr(raw)}" data-stored-unknown="true" selected>${escapeHtml(raw)} (${note})</option>`);
        }
        return `<select class="condition-value" id="condition-value-${rowId}" aria-label="Value" data-action="condition-value-changed" data-row-id="${rowId}">${options.join('')}</select>`;
    }
    const display = value === true || value === false ? '' : (Array.isArray(value) ? value.join(', ') : (value ?? ''));
    let placeholder = 'Value';
    if (enumField && operator === 'in') placeholder = `e.g. ${enumField.values.slice(1, 3).join(', ')}`;
    else if (operator === 'contains') placeholder = 'label names, e.g. backend, security';
    else if (field === 'estimate') placeholder = 'Number';
    return `<input type="text" class="condition-value" id="condition-value-${rowId}" value="${escapeAttr(String(display))}" placeholder="${escapeAttr(placeholder)}" aria-label="Value" data-action="condition-value-changed" data-row-id="${rowId}">`;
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
            rowsHtml += renderConditionRow(field, operator, value, { key, value });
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
            <p id="condition-error" class="form-error" role="alert" aria-live="polite" style="display: none; color: #e53e3e;"></p>
        </div>
    `;
}

/**
 * Render a single condition row
 */
function renderConditionRow(field = '', operator = '', value = '', stored = null) {
    const rowId = conditionRowCounter++;
    const fieldOptions = Object.keys(FIELD_OPERATORS).map(f =>
        `<option value="${f}" ${f === field ? 'selected' : ''}>${f}</option>`
    ).join('');

    const operators = [...(FIELD_OPERATORS[field] || FIELD_OPERATORS.estimate)];
    // A stored operator the field does not offer is shown as it is, so the
    // row says what is saved rather than the list's first operator.
    if (operator && !operators.includes(operator)) operators.unshift(operator);
    const shownOperator = operators.includes(operator) ? operator : operators[0];
    const operatorOptions = operators.map(op =>
        `<option value="${escapeAttr(op)}" ${op === shownOperator ? 'selected' : ''}>${escapeHtml(OPERATOR_LABELS[op] || op)}</option>`
    ).join('');

    // A row from the stored conditions remembers its key and value: until
    // it is edited it is saved back exactly as stored (CHT-2189).
    const storedAttrs = stored
        ? ` data-orig-key="${escapeAttr(stored.key)}" data-orig-value="${escapeAttr(JSON.stringify(stored.value))}"`
        : '';

    return `
        <div class="condition-row" id="condition-row-${rowId}"${storedAttrs}>
            <select class="condition-field" data-action="update-operator-options" data-row-id="${rowId}" aria-label="Field">
                <option value="">Select field...</option>
                ${fieldOptions}
            </select>
            <select class="condition-operator" id="condition-operator-${rowId}" data-action="toggle-value-input" data-row-id="${rowId}" aria-label="Operator">
                ${operatorOptions}
            </select>
            <span class="condition-value-slot" id="condition-value-slot-${rowId}">${renderValueControl(rowId, field, shownOperator, value)}</span>
            <button type="button" class="btn btn-secondary btn-small" data-action="remove-condition-row" data-row-id="${rowId}" aria-label="Remove condition">&times;</button>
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
 * Mark a row as edited: from now on it is read from its controls and
 * checked, instead of saved back as stored.
 */
function markRowEdited(rowId) {
    const row = document.getElementById(`condition-row-${rowId}`);
    if (row) row.dataset.edited = 'true';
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

    const operators = [...(FIELD_OPERATORS[field] || [])];
    // Back on the stored field: offer and select the stored operator, so
    // the stored condition comes back rather than the list's first choice.
    const [origField, origOperator] = (row.dataset.origKey || '').split('__');
    const restore = origField === field && origOperator;
    if (restore && !operators.includes(origOperator)) operators.unshift(origOperator);
    operatorSelect.innerHTML = operators.map(op =>
        `<option value="${escapeAttr(op)}"${restore && op === origOperator ? ' selected' : ''}>${escapeHtml(OPERATOR_LABELS[op] || op)}</option>`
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
    if (row.dataset.origKey && row.dataset.origKey === `${field}__${operator}`) {
        // Changed back to what is stored: the stored value returns and the
        // row counts as untouched again (text typed under another operator
        // is not carried back; "back" means back to the stored condition).
        slot.innerHTML = renderValueControl(rowId, field, operator, JSON.parse(row.dataset.origValue));
        delete row.dataset.edited;
        return;
    }
    // Only typed text carries over, and only into another text box: a
    // picked value would land in a text box unasked, and typed text in a
    // list would become a bogus "(unknown)" choice.
    const toText = operator !== 'isnull' && !(ENUM_VALUES[field] && operator === 'eq');
    const typed = toText ? (slot.querySelector('input.condition-value')?.value || '') : '';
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

        // An untouched stored row is saved back exactly as stored, whatever
        // its field, operator or value: an old or odd value never blocks
        // saving the rest (CHT-2189).
        if (row.dataset.origKey && row.dataset.edited !== 'true') {
            const storedKey = row.dataset.origKey;
            if (seenKeys.has(storedKey)) {
                showConditionError(`Duplicate condition: ${storedKey}. Each field+operator combination can only be used once.`);
                throw new Error(`Duplicate condition key: ${storedKey}`);
            }
            seenKeys.add(storedKey);
            conditions[storedKey] = JSON.parse(row.dataset.origValue);
            continue;
        }

        // Skip a new row whose field was never chosen (user added but
        // didn't fill in); its operator list always has a default.
        if (!field) {
            if (!row.dataset.origKey) continue;
            // A stored row whose field was blanked still shows its old
            // condition: say so rather than drop it silently.
            showConditionError('Choose a field for every condition row, or remove the row with ×.');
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
            const choice = row.querySelector('.condition-bool')?.value;
            if (choice !== 'true' && choice !== 'false') {
                showConditionError(`Choose yes or no for ${field} ${OPERATOR_LABELS[operator]}.`);
                throw new Error(`Missing yes/no for ${key}`);
            }
            conditions[key] = choice === 'true';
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
    const row = `the "${name} ${OPERATOR_LABELS[key.split('__')[1]]}" row`;
    if (!normalized) {
        showConditionError(`Choose a ${name} in ${row}.`);
        throw new Error(`Missing ${field} value for ${key}`);
    }
    showConditionError(`Unknown ${name} "${raw}" in ${row}. Use: ${values.join(', ')}.`);
    throw new Error(`Unknown ${field} value for ${key}: ${raw}`);
}

/**
 * Whether a delegated event is a real change of a row's control. The
 * delegation also fires on click and on Enter/Space, which only open a
 * select or focus a box: those must not rebuild or mark the row.
 */
function changedByUser(event) {
    return event?.type === 'change' || event?.type === 'input';
}

// Register delegated event handlers
registerActions({
    'add-condition-row': () => {
        addConditionRow();
    },
    'remove-condition-row': (_event, data) => {
        removeConditionRow(Number(data.rowId));
    },
    'update-operator-options': (event, data) => {
        if (!changedByUser(event)) return;
        markRowEdited(Number(data.rowId));
        updateOperatorOptions(Number(data.rowId));
    },
    'toggle-value-input': (event, data) => {
        if (!changedByUser(event)) return;
        markRowEdited(Number(data.rowId));
        toggleValueInput(Number(data.rowId));
    },
    'condition-value-changed': (event, data) => {
        if (!changedByUser(event)) return;
        markRowEdited(Number(data.rowId));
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
