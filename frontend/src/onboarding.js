/**
 * Onboarding overlay for new users
 * Shows a multi-step wizard when user has no teams after login.
 */

import { api } from './api.js';
import {
    isOnboardingComplete, setOnboardingComplete, clearOnboarding,
    getOnboardingTeam, setOnboardingTeam, clearOnboardingTeam,
} from './storage.js';
import { getCurrentUser } from './state.js';
import { registerActions } from './event-delegation.js';
import { initApp } from './init.js';

let onboardingOverlay = null;
let currentStep = 0;
let createdTeam = null;
let createdProject = null;
let createdIssue = null;
let tourMode = false;

// The id of the "Create Your First Project" step in getSetupSteps(),
// where a reload resumes the wizard (CHT-2170).
const PROJECT_STEP_ID = 'project';

export function hasCompletedOnboarding() {
    return isOnboardingComplete();
}

export function markOnboardingComplete() {
    setOnboardingComplete();
    clearOwnOnboardingTeam();
}

function currentUserId() {
    return getCurrentUser()?.id ?? null;
}

/**
 * Forget the resume marker if it is the current user's. Another user's
 * marker on this browser stays theirs to resume (CHT-2170).
 */
function clearOwnOnboardingTeam() {
    const pending = getOnboardingTeam();
    if (pending && pending.userId === currentUserId()) clearOnboardingTeam();
}

/**
 * The team this user created in the wizard before a reload cut it short
 * at the project step (CHT-2170), or null. A marker left by another
 * user of this browser is not theirs to resume.
 */
function pendingOnboardingTeamId() {
    if (isOnboardingComplete()) return null;
    const pending = getOnboardingTeam();
    if (!pending || pending.userId !== currentUserId()) return null;
    return pending.teamId;
}

/** True while a reload should bring the wizard back (CHT-2170). */
export function hasPendingOnboarding() {
    return pendingOnboardingTeamId() !== null;
}

/**
 * Bring the setup wizard back at its project step when the user created
 * a team in it and reloaded before creating a project (CHT-2170). A user
 * who skipped the wizard has it marked complete and is never shown it
 * again; a marker whose team is gone, or now has a project, is dropped.
 *
 * A team asked for by name (``requestedTeamId``, e.g. the one an
 * invitation just joined) that is in ``teams`` wins: the wizard is not resumed and its
 * marker is dropped, since the user has moved on to another team and a
 * kept marker would bring the wizard back on every later reload.
 * @param {Array<{id: string}>} teams - the user's teams, freshly loaded
 * @param {object} [options]
 * @param {string} [options.requestedTeamId] - the team initApp was asked to open
 * @returns {Promise<boolean>} whether the wizard is now showing
 */
export async function resumeOnboardingIfPending(teams, { requestedTeamId } = {}) {
    const teamId = pendingOnboardingTeamId();
    if (!teamId) return false;
    // Only a requested team the user is actually in: otherwise initApp
    // falls back to the first team, which may be the wizard's own.
    if (requestedTeamId && requestedTeamId !== teamId
        && (teams || []).some((t) => t.id === requestedTeamId)) {
        clearOnboardingTeam();
        return false;
    }
    const team = (teams || []).find((t) => t.id === teamId);
    if (!team) {
        clearOnboardingTeam();
        return false;
    }
    let projects;
    try {
        projects = await api.getProjects(team.id);
    } catch {
        // Unknown: boot the app as usual, and keep the marker for next time.
        return false;
    }
    if (Array.isArray(projects) && projects.length > 0) {
        clearOnboardingTeam();
        return false;
    }
    openWizard({ step: setupStepIndex(PROJECT_STEP_ID), team });
    return true;
}

function suggestKey(name) {
    const words = name.trim().toUpperCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '';
    if (words.length === 1) return words[0].substring(0, 4);
    return words.slice(0, 4).map(w => w[0]).join('');
}

function createOverlay() {
    if (onboardingOverlay) return;

    onboardingOverlay = document.createElement('div');
    onboardingOverlay.id = 'onboarding-overlay';
    onboardingOverlay.className = 'onboarding-overlay';
    document.getElementById('app').appendChild(onboardingOverlay);
}

function renderStep() {
    if (!onboardingOverlay) return;

    const steps = tourMode ? getTourSteps() : getSetupSteps();
    const step = steps[currentStep];

    const progressDots = steps.map((_, i) =>
        `<span class="onboarding-dot${i === currentStep ? ' active' : ''}${i < currentStep ? ' completed' : ''}"></span>`
    ).join('');

    onboardingOverlay.innerHTML = `
        <div class="onboarding-container">
            <div class="onboarding-progress">${progressDots}</div>
            <div class="onboarding-step">
                ${step.html}
            </div>
        </div>
    `;

    if (step.onMount) step.onMount();
}

function getSetupSteps() {
    return [
        // Step 1: Welcome
        {
            id: 'welcome',
            html: `
                <h2>Welcome to Chaotic!</h2>
                <p class="onboarding-subtitle">A lightweight issue tracker built for teams that ship from the command line.</p>
                <p class="onboarding-description">Let's set up your workspace. This takes about 30 seconds.</p>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Get Started</button>
                </div>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `
        },
        // Step 2: Create Team
        {
            id: 'team',
            html: `
                <h2>Create Your Team</h2>
                <p class="onboarding-subtitle">Teams organize your people and projects.</p>
                <form id="onboarding-team-form" data-action="onboarding-create-team">
                    <div class="form-group">
                        <label for="onboarding-team-name">Team Name</label>
                        <input type="text" id="onboarding-team-name" class="form-input" placeholder="e.g. Engineering" required>
                    </div>
                    <div class="form-group">
                        <label for="onboarding-team-key">Team Key <span class="form-hint">(2-10 chars, used in issue IDs)</span></label>
                        <input type="text" id="onboarding-team-key" class="form-input" pattern="[A-Za-z0-9]{2,10}" style="text-transform: uppercase" placeholder="e.g. ENG" required>
                    </div>
                    <div id="onboarding-team-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-team-submit">Create Team</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,
            onMount() {
                const nameInput = document.getElementById('onboarding-team-name');
                const keyInput = document.getElementById('onboarding-team-key');
                nameInput.addEventListener('input', () => {
                    if (!keyInput.dataset.manual) {
                        keyInput.value = suggestKey(nameInput.value);
                    }
                });
                keyInput.addEventListener('input', () => {
                    keyInput.dataset.manual = 'true';
                });
                nameInput.focus();
            }
        },
        // Step 3: Create Project
        {
            id: 'project',
            html: `
                <h2>Create Your First Project</h2>
                <p class="onboarding-subtitle">Projects group related issues. One per repo or component.</p>
                <form id="onboarding-project-form" data-action="onboarding-create-project">
                    <div class="form-group">
                        <label for="onboarding-project-name">Project Name</label>
                        <input type="text" id="onboarding-project-name" class="form-input" placeholder="e.g. Backend API" required>
                    </div>
                    <div class="form-group">
                        <label for="onboarding-project-key">Project Key <span class="form-hint">(2-10 chars)</span></label>
                        <input type="text" id="onboarding-project-key" class="form-input" pattern="[A-Za-z0-9]{2,10}" style="text-transform: uppercase" placeholder="e.g. API" required>
                    </div>
                    <div id="onboarding-project-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-project-submit">Create Project</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,
            onMount() {
                const nameInput = document.getElementById('onboarding-project-name');
                const keyInput = document.getElementById('onboarding-project-key');
                nameInput.addEventListener('input', () => {
                    if (!keyInput.dataset.manual) {
                        keyInput.value = suggestKey(nameInput.value);
                    }
                });
                keyInput.addEventListener('input', () => {
                    keyInput.dataset.manual = 'true';
                });
                nameInput.focus();
            }
        },
        // Step 4: Create First Issue
        {
            id: 'issue',
            html: `
                <h2>Create Your First Issue</h2>
                <p class="onboarding-subtitle">What's the first thing your team needs to work on?</p>
                <form id="onboarding-issue-form" data-action="onboarding-create-issue">
                    <div class="form-group">
                        <label for="onboarding-issue-title">Issue Title</label>
                        <input type="text" id="onboarding-issue-title" class="form-input" placeholder="e.g. Set up CI pipeline" required>
                    </div>
                    <div id="onboarding-issue-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-issue-submit">Create Issue</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,
            onMount() {
                document.getElementById('onboarding-issue-title').focus();
            }
        },
        // Step 5: Done
        {
            id: 'done',
            html: `
                <h2>You're all set!</h2>
                <div class="onboarding-summary">
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Team: <strong id="onboarding-done-team"></strong></span>
                    </div>
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Project: <strong id="onboarding-done-project"></strong></span>
                    </div>
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Issue: <strong id="onboarding-done-issue"></strong></span>
                    </div>
                </div>
                <div class="onboarding-tips">
                    <h3>Quick reference</h3>
                    <div class="onboarding-tip"><kbd>C</kbd> Create a new issue</div>
                    <div class="onboarding-tip"><kbd>/</kbd> Search issues</div>
                    <div class="onboarding-tip"><kbd>Cmd+K</kbd> Command palette</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-finish">Go to Home</button>
                </div>
            `,
            onMount() {
                const teamEl = document.getElementById('onboarding-done-team');
                const projectEl = document.getElementById('onboarding-done-project');
                const issueEl = document.getElementById('onboarding-done-issue');
                if (teamEl && createdTeam) teamEl.textContent = `${createdTeam.name} (${createdTeam.key})`;
                if (projectEl && createdProject) projectEl.textContent = `${createdProject.name} (${createdProject.key})`;
                if (issueEl && createdIssue) issueEl.textContent = `${createdIssue.identifier} - ${createdIssue.title}`;
            }
        }
    ];
}

function setupStepIndex(id) {
    const index = getSetupSteps().findIndex((step) => step.id === id);
    if (index < 0) throw new Error(`No onboarding step "${id}"`);
    return index;
}

function getTourSteps() {
    const closeLink = '<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';
    return [
        {
            html: `
                <h2>Welcome Back!</h2>
                <p class="onboarding-subtitle">Here's a quick tour of Chaotic.</p>
                <div class="onboarding-tips">
                    <h3>Your Home</h3>
                    <p class="onboarding-description">Home shows your assigned issues and recent activity across all projects.</p>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Next</button>
                </div>
                ${closeLink}
            `
        },
        {
            html: `
                <h2>Keyboard Shortcuts</h2>
                <p class="onboarding-subtitle">Work faster with shortcuts.</p>
                <div class="onboarding-tips">
                    <div class="onboarding-tip"><kbd>C</kbd> Create a new issue</div>
                    <div class="onboarding-tip"><kbd>/</kbd> Search issues</div>
                    <div class="onboarding-tip"><kbd>Cmd+K</kbd> Command palette</div>
                    <div class="onboarding-tip"><kbd>B</kbd> Switch to board view</div>
                    <div class="onboarding-tip"><kbd>D</kbd> Go to dashboard</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Next</button>
                </div>
                ${closeLink}
            `
        },
        {
            html: `
                <h2>CLI Integration</h2>
                <p class="onboarding-subtitle">Manage issues from your terminal.</p>
                <div class="onboarding-tips">
                    <div class="onboarding-tip"><code>chaotic issue list</code> List issues</div>
                    <div class="onboarding-tip"><code>chaotic issue create "Title"</code> Create an issue</div>
                    <div class="onboarding-tip"><code>chaotic issue update ID --status done</code> Close an issue</div>
                    <div class="onboarding-tip"><code>chaotic status</code> Show current context</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-finish">Got it!</button>
                </div>
                ${closeLink}
            `
        }
    ];
}

function showError(elementId, message) {
    const el = document.getElementById(elementId);
    if (el) {
        el.textContent = message;
        el.classList.remove('hidden');
    }
}

function clearError(elementId) {
    const el = document.getElementById(elementId);
    if (el) {
        el.textContent = '';
        el.classList.add('hidden');
    }
}

function setButtonLoading(buttonId, loading) {
    const btn = document.getElementById(buttonId);
    if (!btn) return;
    btn.disabled = loading;
    if (loading) {
        btn.dataset.originalText = btn.textContent;
        btn.textContent = 'Creating...';
    } else if (btn.dataset.originalText) {
        btn.textContent = btn.dataset.originalText;
    }
}

function onboardingNext() {
    const steps = tourMode ? getTourSteps() : getSetupSteps();
    if (currentStep < steps.length - 1) {
        currentStep++;
        renderStep();
    }
}

function onboardingSkip() {
    markOnboardingComplete();
    hideOnboarding();
    initApp();
}

function onboardingFinish() {
    markOnboardingComplete();
    hideOnboarding();
    initApp();
}

async function onboardingCreateTeam(event) {
    event.preventDefault();
    clearError('onboarding-team-error');
    setButtonLoading('onboarding-team-submit', true);

    const name = document.getElementById('onboarding-team-name').value.trim();
    const key = document.getElementById('onboarding-team-key').value.toUpperCase().trim();

    try {
        createdTeam = await api.createTeam({ name, key });
        setOnboardingTeam(currentUserId(), createdTeam.id);
        currentStep++;
        renderStep();
    } catch (e) {
        showError('onboarding-team-error', e.message || 'Failed to create team');
        setButtonLoading('onboarding-team-submit', false);
    }
}

async function onboardingCreateProject(event) {
    event.preventDefault();
    clearError('onboarding-project-error');
    setButtonLoading('onboarding-project-submit', true);

    const name = document.getElementById('onboarding-project-name').value.trim();
    const key = document.getElementById('onboarding-project-key').value.toUpperCase().trim();

    try {
        createdProject = await api.createProject(createdTeam.id, { name, key });
        clearOwnOnboardingTeam();
        currentStep++;
        renderStep();
    } catch (e) {
        showError('onboarding-project-error', e.message || 'Failed to create project');
        setButtonLoading('onboarding-project-submit', false);
    }
}

async function onboardingCreateIssue(event) {
    event.preventDefault();
    clearError('onboarding-issue-error');
    setButtonLoading('onboarding-issue-submit', true);

    const title = document.getElementById('onboarding-issue-title').value.trim();

    try {
        createdIssue = await api.createIssue(createdProject.id, { title });
        currentStep++;
        renderStep();
    } catch (e) {
        showError('onboarding-issue-error', e.message || 'Failed to create issue');
        setButtonLoading('onboarding-issue-submit', false);
    }
}

export function showOnboarding(isTourMode = false) {
    openWizard({ tour: isTourMode });
}

function openWizard({ tour = false, step = 0, team = null } = {}) {
    tourMode = tour;
    currentStep = step;
    createdTeam = team;
    createdProject = null;
    createdIssue = null;
    createOverlay();
    renderStep();
}

export function hideOnboarding() {
    if (onboardingOverlay) {
        onboardingOverlay.remove();
        onboardingOverlay = null;
    }
}

export function resetOnboarding() {
    clearOnboarding();
    showOnboarding(true);
}

// ========================================
// Event Delegation Actions
// ========================================

registerActions({
    'onboarding-next': (event) => {
        event.preventDefault();
        onboardingNext();
    },
    'onboarding-skip': (event) => {
        event.preventDefault();
        onboardingSkip();
    },
    'onboarding-finish': (event) => {
        event.preventDefault();
        onboardingFinish();
    },
    'onboarding-create-team': (event) => {
        onboardingCreateTeam(event);
    },
    'onboarding-create-project': (event) => {
        onboardingCreateProject(event);
    },
    'onboarding-create-issue': (event) => {
        onboardingCreateIssue(event);
    },
});

