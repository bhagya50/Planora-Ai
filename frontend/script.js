/**
 * PLANORA AI — Frontend Application Logic
 * Handles chat interactions, structured Stitch card rendering,
 * backend API communication, and localStorage persistence.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Storage Keys & Configuration
  // ---------------------------------------------------------------------------
  const STORAGE_KEYS = {
    CONVERSATIONS: 'planora_conversations_v1',
    ACTIVE_ID: 'planora_active_id_v1',
    SETTINGS: 'planora_settings_v1',
  };

  const DEFAULT_SETTINGS = {
    userName: 'Alex Rivera',
    userRole: 'CS Student • Builder',
    beginnerMode: true,
    sprintLength: '4 Weeks',
  };

  const AI_AVATAR_URL =
    'https://lh3.googleusercontent.com/aida/ALJJyrBJmAB4Dx7qRqPc5kRYz82nww3cMeyjb2GqD31zkFEhw3dv5I4c07gDXyPzGsVIfWZZNY29w6u00KndgCY8YrShvQ1CMqn17Og-IzIuky8YCaKNYTLrsp_kD0lvtkBOYfTQZ7PJc8Yc3fnad0x7EPVeXDh8fYotoH7BtSbKl86BkLh1w48xj-a4XHm811gfH5gfT9tqW86DkuJLmFXpwf7Jv40dFbPU5wYtbA8IxdZhLg_Nt1fdvPBn6A8';

  // If opened directly via file:// instead of Express server, target localhost:5000
  const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5000' : '';

  // ---------------------------------------------------------------------------
  // DOM Elements
  // ---------------------------------------------------------------------------
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const openSidebarBtn = document.getElementById('open-sidebar-btn');
  const closeSidebarBtn = document.getElementById('close-sidebar-btn');

  const newChatBtn = document.getElementById('new-chat-btn');
  const recentListEl = document.getElementById('recent-conversations-list');
  const savedListEl = document.getElementById('saved-conversations-list');

  const saveChatBtn = document.getElementById('save-chat-btn');
  const saveChatIcon = document.getElementById('save-chat-icon');
  const saveChatLabel = document.getElementById('save-chat-label');
  const clearChatBtn = document.getElementById('clear-chat-btn');

  const aiStatusBadge = document.getElementById('ai-status-badge');
  const aiStatusDot = document.getElementById('ai-status-dot');
  const aiStatusText = document.getElementById('ai-status-text');

  const chatScrollArea = document.getElementById('chat-scroll-area');
  const welcomeSection = document.getElementById('welcome-section');
  const chatMessages = document.getElementById('chat-messages');

  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');

  const attachBtn = document.getElementById('attach-btn');
  const fileInput = document.getElementById('file-input');
  const attachmentPreview = document.getElementById('attachment-preview');
  const attachmentNameEl = document.getElementById('attachment-name');
  const removeAttachmentBtn = document.getElementById('remove-attachment-btn');

  const settingsBtn = document.getElementById('settings-btn');
  const settingsModal = document.getElementById('settings-modal');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  const clearAllHistoryBtn = document.getElementById('clear-all-history-btn');

  const profileNameDisplay = document.getElementById('profile-name-display');
  const profileRoleDisplay = document.getElementById('profile-role-display');
  const settingUserName = document.getElementById('setting-user-name');
  const settingUserRole = document.getElementById('setting-user-role');
  const settingBeginnerMode = document.getElementById('setting-beginner-mode');
  const settingSprintLength = document.getElementById('setting-sprint-length');

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------
  let conversations = loadConversations();
  let activeConversationId = localStorage.getItem(STORAGE_KEYS.ACTIVE_ID) || null;
  let settings = loadSettings();
  let pendingAttachment = null; // { name, content }
  let isGenerating = false;

  // Validate activeConversationId still exists
  if (activeConversationId && !conversations.some((c) => c.id === activeConversationId)) {
    activeConversationId = null;
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_ID);
  }

  // ---------------------------------------------------------------------------
  // Persistence Helpers (localStorage)
  // ---------------------------------------------------------------------------
  function loadConversations() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveConversations() {
    try {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    } catch (err) {
      console.error('Failed to save conversations to localStorage:', err);
    }
  }

  function setActiveConversationId(id) {
    activeConversationId = id;
    if (id) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_ID);
    }
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      const parsed = raw ? JSON.parse(raw) : {};
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettingsToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }

  function getActiveConversation() {
    return conversations.find((c) => c.id === activeConversationId) || null;
  }

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  /**
   * Safely formats plain text with simple inline markdown (**bold**, `code`, line breaks).
   */
  function formatProse(text) {
    if (!text) return '';
    let safe = escapeHtml(text);
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-on-surface font-semibold">$1</strong>');
    safe = safe.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded-sm bg-surface-container-high border border-outline font-mono text-label-sm text-secondary">$1</code>');
    safe = safe.replace(/\n/g, '<br>');
    return safe;
  }

  function buildTitleFromPrompt(text) {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= 36) return cleaned;
    return cleaned.slice(0, 36).trimEnd() + '…';
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatScrollArea.scrollTop = chatScrollArea.scrollHeight;
    });
  }

  function autoResizeTextarea() {
    chatInput.style.height = 'auto';
    chatInput.style.height = Math.min(chatInput.scrollHeight, 140) + 'px';
  }

  // ---------------------------------------------------------------------------
  // Sidebar & Modal Controls
  // ---------------------------------------------------------------------------
  function toggleSidebar(show) {
    if (show) {
      sidebar.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
    } else {
      sidebar.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
    }
  }

  function toggleSettings(show) {
    if (show) {
      settingUserName.value = settings.userName;
      settingUserRole.value = settings.userRole;
      settingBeginnerMode.checked = Boolean(settings.beginnerMode);
      settingSprintLength.value = settings.sprintLength || '4 Weeks';
      settingsModal.classList.remove('hidden');
      settingsModal.classList.add('flex');
    } else {
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    }
  }

  function applySettingsToUI() {
    profileNameDisplay.textContent = settings.userName || DEFAULT_SETTINGS.userName;
    profileRoleDisplay.textContent = settings.userRole || DEFAULT_SETTINGS.userRole;
  }

  // ---------------------------------------------------------------------------
  // Backend Health Check (Updates AI ONLINE indicator)
  // ---------------------------------------------------------------------------
  async function checkBackendStatus() {
    try {
      const res = await fetch(`${API_BASE}/api/health`);
      if (!res.ok) throw new Error('Health check failed');
      const data = await res.json();

      if (data.apiKeyConfigured) {
        aiStatusBadge.className =
          'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-secondary border border-secondary/45 font-mono text-label-sm shadow-[0_0_14px_rgba(0,245,255,0.22)] shrink-0';
        aiStatusDot.className = 'w-2 h-2 rounded-full bg-secondary shadow-[0_0_8px_rgba(0,245,255,0.9)]';
        aiStatusText.textContent = 'AI ONLINE';
      } else {
        aiStatusBadge.className =
          'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-warning border border-warning/45 font-mono text-label-sm shrink-0';
        aiStatusDot.className = 'w-2 h-2 rounded-full bg-warning shadow-[0_0_8px_rgba(245,158,11,0.9)]';
        aiStatusText.textContent = 'API KEY NEEDED';
      }
    } catch {
      aiStatusBadge.className =
        'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-error border border-error/45 font-mono text-label-sm shrink-0';
      aiStatusDot.className = 'w-2 h-2 rounded-full bg-error shadow-[0_0_8px_rgba(255,84,73,0.9)]';
      aiStatusText.textContent = 'SERVER OFFLINE';
    }
  }

  // ---------------------------------------------------------------------------
  // Sidebar Rendering (Recent & Saved Conversations)
  // ---------------------------------------------------------------------------
  function createConversationRow(convo, isSavedList) {
    const isActive = convo.id === activeConversationId;
    const row = document.createElement('div');
    row.className = 'convo-row group relative flex items-center gap-1';

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = isActive
      ? 'flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-md bg-surface-container-high/90 border border-secondary/35 text-left text-on-surface transition-colors duration-state-change'
      : 'flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-md border border-transparent text-left text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60 hover:border-outline transition-colors duration-state-change';

    const iconName = isSavedList || convo.saved ? 'bookmark' : 'chat_bubble';
    const iconColor = isSavedList || convo.saved
      ? 'text-tertiary'
      : isActive
        ? 'text-secondary'
        : 'text-primary';
    const fillStyle = isSavedList || convo.saved ? "style=\"font-variation-settings: 'FILL' 1;\"" : '';

    selectBtn.innerHTML = `
      <span class="material-symbols-outlined text-[17px] ${iconColor} shrink-0" ${fillStyle} aria-hidden="true">${iconName}</span>
      <span class="font-body text-body-sm truncate">${escapeHtml(convo.title)}</span>
    `;
    selectBtn.addEventListener('click', () => {
      setActiveConversationId(convo.id);
      renderAll();
      toggleSidebar(false);
    });

    const actions = document.createElement('div');
    actions.className = 'convo-actions flex items-center gap-0.5 shrink-0';

    const bookmarkBtn = document.createElement('button');
    bookmarkBtn.type = 'button';
    bookmarkBtn.title = convo.saved ? 'Remove from Saved' : 'Save conversation';
    bookmarkBtn.setAttribute('aria-label', convo.saved ? 'Remove from Saved' : 'Save conversation');
    bookmarkBtn.className = `inline-flex items-center justify-center w-7 h-7 rounded-sm hover:bg-surface-container-highest ${
      convo.saved ? 'text-tertiary' : 'text-on-surface-variant hover:text-tertiary'
    }`;
    bookmarkBtn.innerHTML = `<span class="material-symbols-outlined text-[16px]" ${
      convo.saved ? "style=\"font-variation-settings: 'FILL' 1;\"" : ''
    } aria-hidden="true">bookmark</span>`;
    bookmarkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleConversationSaved(convo.id);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.title = 'Delete conversation';
    deleteBtn.setAttribute('aria-label', 'Delete conversation');
    deleteBtn.className = 'inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:text-error hover:bg-surface-container-highest';
    deleteBtn.innerHTML = '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>';
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteConversation(convo.id);
    });

    actions.appendChild(bookmarkBtn);
    actions.appendChild(deleteBtn);

    row.appendChild(selectBtn);
    row.appendChild(actions);
    return row;
  }

  function renderSidebar() {
    const sorted = [...conversations].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const recent = sorted.slice(0, 12);
    const saved = sorted.filter((c) => c.saved);

    recentListEl.innerHTML = '';
    if (recent.length === 0) {
      recentListEl.innerHTML =
        '<p class="px-3 py-2 font-body text-body-sm text-on-surface-variant/70">No recent chats yet. Start planning!</p>';
    } else {
      recent.forEach((c) => recentListEl.appendChild(createConversationRow(c, false)));
    }

    savedListEl.innerHTML = '';
    if (saved.length === 0) {
      savedListEl.innerHTML =
        '<p class="px-3 py-2 font-body text-body-sm text-on-surface-variant/70">Bookmark any chat to save it here.</p>';
    } else {
      saved.forEach((c) => savedListEl.appendChild(createConversationRow(c, true)));
    }
  }

  function updateHeaderButtons() {
    const active = getActiveConversation();
    if (active && active.messages.length > 0) {
      saveChatBtn.classList.remove('hidden');
      clearChatBtn.classList.remove('hidden');
      if (active.saved) {
        saveChatBtn.classList.add('border-tertiary/55', 'text-tertiary');
        saveChatIcon.style.fontVariationSettings = "'FILL' 1";
        saveChatLabel.textContent = 'SAVED';
      } else {
        saveChatBtn.classList.remove('border-tertiary/55', 'text-tertiary');
        saveChatIcon.style.fontVariationSettings = "'FILL' 0";
        saveChatLabel.textContent = 'SAVE';
      }
    } else {
      saveChatBtn.classList.add('hidden');
      clearChatBtn.classList.add('hidden');
    }
  }

  // ---------------------------------------------------------------------------
  // Structured Cyberpunk Card Builders (Matches Stitch Design)
  // ---------------------------------------------------------------------------
  function buildProjectIdeasHtml(ideas) {
    if (!Array.isArray(ideas) || ideas.length === 0) return '';

    const accentCycle = ['secondary', 'primary', 'tertiary'];

    return ideas
      .map((idea, index) => {
        const accent = accentCycle[index % accentCycle.length];
        const borderClass =
          accent === 'secondary'
            ? 'border-secondary/35 shadow-[0_0_28px_rgba(0,245,255,0.08)]'
            : accent === 'primary'
              ? 'border-primary/40 shadow-[0_0_28px_rgba(168,85,247,0.1)]'
              : 'border-tertiary/35 shadow-[0_0_28px_rgba(255,43,214,0.08)]';

        const difficulty = (idea.difficulty || 'Intermediate').toUpperCase();
        const timeline = idea.estimatedTimeline ? escapeHtml(idea.estimatedTimeline) : '';

        const objectivesHtml =
          Array.isArray(idea.objectives) && idea.objectives.length > 0
            ? `
              <div class="flex flex-col gap-1.5">
                <h4 class="font-body text-title-sm text-on-surface">Objectives</h4>
                <ul class="flex flex-col gap-1 font-body text-body-sm text-on-surface-variant list-disc list-inside">
                  ${idea.objectives.map((obj) => `<li>${escapeHtml(obj)}</li>`).join('')}
                </ul>
              </div>
            `
            : '';

        const featuresHtml =
          Array.isArray(idea.mainFeatures) && idea.mainFeatures.length > 0
            ? `
              <div class="flex flex-col gap-1.5">
                <h4 class="font-body text-title-sm text-on-surface">Main Features</h4>
                <ul class="flex flex-col gap-1 font-body text-body-sm text-on-surface-variant list-disc list-inside">
                  ${idea.mainFeatures.map((feat) => `<li>${escapeHtml(feat)}</li>`).join('')}
                </ul>
              </div>
            `
            : '';

        const techChips = Array.isArray(idea.techStack)
          ? idea.techStack
              .map((tech, tIdx) => {
                const chipColor =
                  tIdx % 3 === 0 ? 'text-secondary' : tIdx % 3 === 1 ? 'text-primary' : 'text-tertiary';
                return `<span class="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline font-mono text-label-sm ${chipColor}">${escapeHtml(tech)}</span>`;
              })
              .join('')
          : '';

        return `
          <article class="rounded-lg bg-surface-container/90 backdrop-blur-md border ${borderClass} p-6 flex flex-col gap-4">
            <header class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex flex-col gap-1 min-w-0">
                <span class="font-mono text-label-sm text-secondary uppercase">Project Idea Blueprint ${ideas.length > 1 ? `#${index + 1}` : ''}</span>
                <h3 class="font-headline text-headline-md text-on-surface">${escapeHtml(idea.title || 'Project Concept')}</h3>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <span class="inline-flex items-center px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container border border-tertiary/40 font-mono text-label-sm">
                  DIFFICULTY: ${escapeHtml(difficulty)}
                </span>
                ${
                  timeline
                    ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border border-secondary/35 font-mono text-label-sm">
                        <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                        ${timeline}
                      </span>`
                    : ''
                }
              </div>
            </header>

            ${
              idea.description
                ? `<p class="font-body text-body-md text-on-surface-variant text-pretty">${escapeHtml(idea.description)}</p>`
                : ''
            }

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-outline-variant">
              ${
                idea.problemStatement
                  ? `
                    <div class="flex flex-col gap-1.5">
                      <h4 class="font-body text-title-sm text-on-surface">Problem Statement</h4>
                      <p class="font-body text-body-sm text-on-surface-variant text-pretty">${escapeHtml(idea.problemStatement)}</p>
                    </div>
                  `
                  : ''
              }
              ${featuresHtml}
              ${objectivesHtml}
            </div>

            ${
              techChips
                ? `
                  <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/60">
                    <span class="font-mono text-label-sm text-on-surface-variant mr-1">TECH:</span>
                    ${techChips}
                  </div>
                `
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  function buildRoadmapHtml(roadmap) {
    if (!roadmap || typeof roadmap !== 'object') return '';

    const phaseColors = ['text-secondary', 'text-primary', 'text-tertiary', 'text-success'];

    const reqTechHtml =
      Array.isArray(roadmap.requiredTechnologies) && roadmap.requiredTechnologies.length > 0
        ? `
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-label-sm text-on-surface-variant mr-1">STACK:</span>
            ${roadmap.requiredTechnologies
              .map((tech, idx) => {
                const c = idx % 3 === 0 ? 'text-secondary' : idx % 3 === 1 ? 'text-primary' : 'text-tertiary';
                return `<span class="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline font-mono text-label-sm ${c}">${escapeHtml(tech)}</span>`;
              })
              .join('')}
          </div>
        `
        : '';

    const phasesHtml =
      Array.isArray(roadmap.phases) && roadmap.phases.length > 0
        ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${roadmap.phases
              .map((phase, idx) => {
                const colorClass = phaseColors[idx % phaseColors.length];
                const label = phase.phaseLabel || `PHASE ${idx + 1}`;
                const tasks = Array.isArray(phase.tasks) ? phase.tasks : [];
                return `
                  <div class="rounded-md bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-mono text-label-sm ${colorClass}">${escapeHtml(label)}</span>
                      ${
                        phase.focusArea
                          ? `<span class="font-body text-label-md text-on-surface-variant">${escapeHtml(phase.focusArea)}</span>`
                          : ''
                      }
                    </div>
                    <h4 class="font-body text-title-sm text-on-surface">${escapeHtml(phase.title || '')}</h4>
                    <ul class="font-body text-body-sm text-on-surface-variant flex flex-col gap-1 list-disc list-inside">
                      ${tasks.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
                    </ul>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        : '';

    const impl = roadmap.implementationDetails;
    const implEntries = impl
      ? [
          { key: 'frontend', label: 'Frontend Implementation', icon: 'web', color: 'text-secondary', border: 'border-secondary/30' },
          { key: 'backend', label: 'Backend Implementation', icon: 'dns', color: 'text-primary', border: 'border-primary/30' },
          { key: 'database', label: 'Database Integration', icon: 'database', color: 'text-tertiary', border: 'border-tertiary/30' },
          { key: 'testingDeployment', label: 'Testing & Deployment', icon: 'rocket_launch', color: 'text-success', border: 'border-success/30' },
        ].filter((item) => impl[item.key])
      : [];

    const implHtml =
      implEntries.length > 0
        ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            ${implEntries
              .map(
                (item) => `
                  <div class="rounded-md bg-surface-container-low/80 border ${item.border} p-3.5 flex flex-col gap-1.5">
                    <div class="flex items-center gap-2">
                      <span class="material-symbols-outlined text-[17px] ${item.color}" aria-hidden="true">${item.icon}</span>
                      <h4 class="font-body text-title-sm text-on-surface">${item.label}</h4>
                    </div>
                    <p class="font-body text-body-sm text-on-surface-variant">${escapeHtml(impl[item.key])}</p>
                  </div>
                `
              )
              .join('')}
          </div>
        `
        : '';

    const resourcesHtml =
      Array.isArray(roadmap.learningResources) && roadmap.learningResources.length > 0
        ? `
          <div class="pt-3 border-t border-outline-variant flex flex-col gap-1.5">
            <h4 class="font-body text-title-sm text-on-surface">Recommended Learning Resources</h4>
            <ul class="font-body text-body-sm text-on-surface-variant flex flex-col gap-1 list-disc list-inside">
              ${roadmap.learningResources.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
        `
        : '';

    return `
      <article class="rounded-lg bg-surface-container/90 backdrop-blur-md border border-primary/40 p-6 shadow-[0_0_28px_rgba(168,85,247,0.1)] flex flex-col gap-5">
        <header class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex flex-col gap-1">
            <span class="font-mono text-label-sm text-primary uppercase">Development Roadmap</span>
            <h3 class="font-headline text-headline-md text-on-surface">${escapeHtml(roadmap.title || 'Execution Plan')}</h3>
          </div>
          ${
            roadmap.estimatedTimeline
              ? `
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container border border-secondary/35 font-mono text-label-sm">
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">schedule</span>
                  EST. TIMELINE: ${escapeHtml(roadmap.estimatedTimeline.toUpperCase())}
                </span>
              `
              : ''
          }
        </header>

        ${
          roadmap.overview
            ? `<p class="font-body text-body-sm text-on-surface-variant"><strong class="text-on-surface font-semibold">Project Overview:</strong> ${escapeHtml(roadmap.overview)}</p>`
            : ''
        }

        ${reqTechHtml}
        ${phasesHtml}
        ${implHtml}
        ${resourcesHtml}
      </article>
    `;
  }

  function buildTechStackHtml(techStack) {
    if (!Array.isArray(techStack) || techStack.length === 0) return '';

    const icons = ['web', 'dns', 'database', 'deployed_code', 'neurology'];
    const accents = [
      { border: 'border-secondary/30', text: 'text-secondary' },
      { border: 'border-primary/35', text: 'text-primary' },
      { border: 'border-tertiary/35', text: 'text-tertiary' },
    ];

    return `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        ${techStack
          .map((item, idx) => {
            const style = accents[idx % accents.length];
            const layerLower = (item.layer || '').toLowerCase();
            let icon = icons[idx % icons.length];
            if (layerLower.includes('front')) icon = 'web';
            else if (layerLower.includes('back')) icon = 'dns';
            else if (layerLower.includes('data')) icon = 'database';
            else if (layerLower.includes('ai') || layerLower.includes('ml')) icon = 'neurology';
            else if (layerLower.includes('deploy') || layerLower.includes('host')) icon = 'cloud_upload';

            return `
              <article class="rounded-md bg-surface-container/85 border ${style.border} p-4 flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-[18px] ${style.text}" aria-hidden="true">${icon}</span>
                  <h4 class="font-body text-title-sm text-on-surface">${escapeHtml(item.layer || 'Layer')}</h4>
                </div>
                <p class="font-mono text-label-sm ${style.text}">${escapeHtml(item.technology || '')}</p>
                <p class="font-body text-body-sm text-on-surface-variant">${escapeHtml(item.reason || '')}</p>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function buildDetailBlocksHtml(blocks) {
    if (!Array.isArray(blocks) || blocks.length === 0) return '';

    return blocks
      .map(
        (block) => `
          <article class="rounded-lg bg-surface-container/85 backdrop-blur-md border border-outline p-5 flex flex-col gap-2.5">
            ${
              block.heading
                ? `<h4 class="font-headline text-headline-sm text-on-surface">${escapeHtml(block.heading)}</h4>`
                : ''
            }
            ${
              block.content
                ? `<p class="font-body text-body-sm text-on-surface-variant">${formatProse(block.content)}</p>`
                : ''
            }
            ${
              Array.isArray(block.bullets) && block.bullets.length > 0
                ? `<ul class="font-body text-body-sm text-on-surface-variant flex flex-col gap-1 list-disc list-inside">
                    ${block.bullets.map((b) => `<li>${formatProse(b)}</li>`).join('')}
                  </ul>`
                : ''
            }
          </article>
        `
      )
      .join('');
  }

  // ---------------------------------------------------------------------------
  // Message Rendering
  // ---------------------------------------------------------------------------
  function createUserMessageElement(msg) {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex justify-end animate-message-enter';

    const attachmentBadge = msg.attachmentName
      ? `
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 mb-2 rounded-sm bg-surface-container/70 border border-secondary/40 font-mono text-label-sm text-secondary">
          <span class="material-symbols-outlined text-[14px]" aria-hidden="true">description</span>
          <span>${escapeHtml(msg.attachmentName)}</span>
        </div>
      `
      : '';

    wrapper.innerHTML = `
      <div class="max-w-xl rounded-lg rounded-br-sm bg-primary-container/90 border border-primary/50 px-5 py-3.5 shadow-[0_0_20px_rgba(168,85,247,0.18)]">
        ${attachmentBadge}
        <p class="font-body text-body-md text-on-primary-container whitespace-pre-wrap">${escapeHtml(msg.text)}</p>
      </div>
    `;
    return wrapper;
  }

  function createAiMessageElement(msg) {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex items-start gap-3.5 animate-message-enter';

    const data = msg.data || { reply: msg.text || '' };

    const replyHtml = data.reply
      ? `<div class="font-body text-body-md text-on-surface leading-relaxed">${formatProse(data.reply)}</div>`
      : '';

    const ideasHtml = buildProjectIdeasHtml(data.projectIdeas);
    const roadmapHtml = buildRoadmapHtml(data.roadmap);
    const techHtml = buildTechStackHtml(data.techStack);
    const detailsHtml = buildDetailBlocksHtml(data.detailBlocks);

    const followUps = Array.isArray(data.followUpPrompts) ? data.followUpPrompts.slice(0, 3) : [];
    const followUpContainer = document.createElement('div');

    wrapper.innerHTML = `
      <div class="w-9 h-9 rounded-full overflow-hidden border border-secondary/60 shadow-[0_0_16px_rgba(0,245,255,0.35)] shrink-0 mt-1 bg-surface-container">
        <img src="${AI_AVATAR_URL}" onerror="this.onerror=null;this.src='assets/planora-logo.svg';" alt="Planora AI" class="w-full h-full object-cover">
      </div>
      <div class="ai-content-col flex-1 flex flex-col gap-5 min-w-0">
        ${replyHtml}
        ${ideasHtml}
        ${roadmapHtml}
        ${techHtml}
        ${detailsHtml}
      </div>
    `;

    if (followUps.length > 0) {
      followUpContainer.className = 'flex flex-wrap items-center gap-2 pt-1';
      followUps.forEach((prompt) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className =
          'px-3 py-1.5 rounded-full bg-surface-container-high border border-outline hover:border-secondary/65 text-body-sm text-on-surface-variant hover:text-secondary transition-colors duration-state-change text-left';
        chip.textContent = prompt;
        chip.addEventListener('click', () => {
          sendMessage(prompt);
        });
        followUpContainer.appendChild(chip);
      });
      wrapper.querySelector('.ai-content-col').appendChild(followUpContainer);
    }

    return wrapper;
  }

  function createErrorElement(errorText, canRetry) {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex items-start gap-3.5 animate-message-enter';
    wrapper.innerHTML = `
      <div class="w-9 h-9 rounded-full flex items-center justify-center border border-error/60 bg-surface-container shrink-0 mt-1 text-error">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
      </div>
      <div class="flex-1 rounded-lg bg-surface-container/90 border border-error/50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-col gap-1 min-w-0">
          <span class="font-mono text-label-sm text-error uppercase">Connection / API Notice</span>
          <p class="font-body text-body-sm text-on-surface-variant">${escapeHtml(errorText)}</p>
        </div>
        ${
          canRetry
            ? `<button type="button" class="retry-last-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-high border border-secondary/50 text-secondary font-mono text-label-sm hover:bg-secondary/10 transition-colors duration-state-change shrink-0">
                <span class="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
                Retry
              </button>`
            : ''
        }
      </div>
    `;
    const retryBtn = wrapper.querySelector('.retry-last-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', retryLastMessage);
    }
    return wrapper;
  }

  function createLoadingElement() {
    const wrapper = document.createElement('div');
    wrapper.id = 'ai-loading-indicator';
    wrapper.className = 'flex items-start gap-3.5 animate-message-enter';
    wrapper.innerHTML = `
      <div class="w-9 h-9 rounded-full overflow-hidden border border-secondary/60 shadow-[0_0_16px_rgba(0,245,255,0.35)] shrink-0 mt-1 bg-surface-container">
        <img src="${AI_AVATAR_URL}" onerror="this.onerror=null;this.src='assets/planora-logo.svg';" alt="Planora AI" class="w-full h-full object-cover">
      </div>
      <div class="rounded-lg bg-surface-container/90 backdrop-blur-md border border-secondary/35 px-5 py-3.5 shadow-[0_0_20px_rgba(0,245,255,0.1)] flex items-center gap-3">
        <div class="flex items-center gap-1.5" aria-hidden="true">
          <span class="typing-dot w-2 h-2 rounded-full bg-secondary"></span>
          <span class="typing-dot w-2 h-2 rounded-full bg-primary"></span>
          <span class="typing-dot w-2 h-2 rounded-full bg-tertiary"></span>
        </div>
        <span class="font-mono text-label-sm text-secondary">Planora AI is architecting your plan...</span>
      </div>
    `;
    return wrapper;
  }

  function renderChatStream() {
    const active = getActiveConversation();
    chatMessages.innerHTML = '';

    if (!active || active.messages.length === 0) {
      welcomeSection.classList.remove('hidden');
      chatMessages.classList.add('hidden');
      chatMessages.classList.remove('flex');
      return;
    }

    welcomeSection.classList.add('hidden');
    chatMessages.classList.remove('hidden');
    chatMessages.classList.add('flex');

    active.messages.forEach((msg, index) => {
      if (msg.role === 'user') {
        chatMessages.appendChild(createUserMessageElement(msg));
      } else if (msg.role === 'error') {
        const isLastMessage = index === active.messages.length - 1;
        const prevIsUser = index > 0 && active.messages[index - 1].role === 'user';
        chatMessages.appendChild(createErrorElement(msg.text, isLastMessage && prevIsUser));
      } else {
        chatMessages.appendChild(createAiMessageElement(msg));
      }
    });

    scrollToBottom();
  }

  function renderAll() {
    applySettingsToUI();
    renderSidebar();
    updateHeaderButtons();
    renderChatStream();
  }

  // ---------------------------------------------------------------------------
  // Conversation Actions
  // ---------------------------------------------------------------------------
  function startNewChat() {
    setActiveConversationId(null);
    clearPendingAttachment();
    renderAll();
    chatInput.focus();
    toggleSidebar(false);
  }

  function toggleConversationSaved(id) {
    const convo = conversations.find((c) => c.id === id);
    if (!convo) return;
    convo.saved = !convo.saved;
    saveConversations();
    renderSidebar();
    updateHeaderButtons();
  }

  function deleteConversation(id) {
    conversations = conversations.filter((c) => c.id !== id);
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    saveConversations();
    renderAll();
  }

  function clearCurrentConversation() {
    if (!activeConversationId) return;
    deleteConversation(activeConversationId);
  }

  function retryLastMessage() {
    if (isGenerating) return;
    const active = getActiveConversation();
    if (!active || active.messages.length < 2) return;

    const lastMsg = active.messages[active.messages.length - 1];
    const prevMsg = active.messages[active.messages.length - 2];
    if (lastMsg.role !== 'error' || prevMsg.role !== 'user') return;

    // Remove the failed user + error pair and re-send cleanly
    active.messages.splice(active.messages.length - 2, 2);
    saveConversations();

    if (prevMsg.attachmentName && prevMsg.attachmentContent) {
      pendingAttachment = {
        name: prevMsg.attachmentName,
        content: prevMsg.attachmentContent,
      };
    }

    sendMessage(prevMsg.text);
  }

  function clearAllHistory() {
    conversations = [];
    setActiveConversationId(null);
    saveConversations();
    renderAll();
    toggleSettings(false);
  }

  // ---------------------------------------------------------------------------
  // Attachment Handling (.txt, .md, .json project briefs)
  // ---------------------------------------------------------------------------
  function clearPendingAttachment() {
    pendingAttachment = null;
    fileInput.value = '';
    attachmentPreview.classList.add('hidden');
    attachmentPreview.classList.remove('flex');
    attachmentNameEl.textContent = '';
  }

  attachBtn.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;

    if (file.size > 20 * 1024) {
      alert('Please attach a brief under 20 KB (.txt, .md, or .json).');
      fileInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      pendingAttachment = {
        name: file.name,
        content: String(reader.result || '').slice(0, 8000),
      };
      attachmentNameEl.textContent = `Attached brief: ${file.name}`;
      attachmentPreview.classList.remove('hidden');
      attachmentPreview.classList.add('flex');
    };
    reader.readAsText(file);
  });

  removeAttachmentBtn.addEventListener('click', clearPendingAttachment);

  // ---------------------------------------------------------------------------
  // Send Message to Gemini Backend
  // ---------------------------------------------------------------------------
  async function sendMessage(rawText) {
    const trimmed = (rawText || '').trim();
    if (!trimmed && !pendingAttachment) return;
    if (isGenerating) return;

    const userDisplayText = trimmed || `Analyze the attached project brief: ${pendingAttachment.name}`;
    const attachmentSnapshot = pendingAttachment ? { ...pendingAttachment } : null;

    // Create a new conversation if none active
    let convo = getActiveConversation();
    if (!convo) {
      convo = {
        id: 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        title: buildTitleFromPrompt(userDisplayText),
        saved: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };
      conversations.push(convo);
      setActiveConversationId(convo.id);
    }

    // Append user message
    const userMessage = {
      role: 'user',
      text: userDisplayText,
      attachmentName: attachmentSnapshot ? attachmentSnapshot.name : null,
      attachmentContent: attachmentSnapshot ? attachmentSnapshot.content : null,
    };

    // Build history from previous valid turns before pushing current message
    const historyPayload = convo.messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-12)
      .map((m) => {
        if (m.role === 'user') {
          const content = m.attachmentContent
            ? `${m.text}\n\n[Attached File: ${m.attachmentName}]\n${m.attachmentContent}`
            : m.text;
          return { role: 'user', content };
        }
        return {
          role: 'model',
          content: JSON.stringify(m.data || { reply: m.text || '' }),
        };
      });

    convo.messages.push(userMessage);
    convo.updatedAt = Date.now();
    saveConversations();

    // Clear input and show loading indicator
    chatInput.value = '';
    autoResizeTextarea();
    clearPendingAttachment();
    isGenerating = true;
    sendBtn.disabled = true;

    renderAll();

    const loadingEl = createLoadingElement();
    chatMessages.appendChild(loadingEl);
    scrollToBottom();

    const messageForApi = attachmentSnapshot
      ? `${userDisplayText}\n\n[Attached File: ${attachmentSnapshot.name}]\n${attachmentSnapshot.content}`
      : userDisplayText;

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageForApi,
          history: historyPayload,
          preferences: {
            beginnerMode: Boolean(settings.beginnerMode),
            sprintLength: settings.sprintLength || '4 Weeks',
          },
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || `Server error (${response.status})`);
      }

      convo.messages.push({
        role: 'assistant',
        data: result.data || { reply: result.reply || 'No response received.' },
      });
      convo.updatedAt = Date.now();
      saveConversations();
      checkBackendStatus();
    } catch (err) {
      convo.messages.push({
        role: 'error',
        text: err.message || 'Unable to reach Planora AI backend. Make sure the Node.js server is running.',
      });
      convo.updatedAt = Date.now();
      saveConversations();
    } finally {
      isGenerating = false;
      sendBtn.disabled = false;
      renderAll();
      chatInput.focus();
    }
  }

  // ---------------------------------------------------------------------------
  // Event Listeners
  // ---------------------------------------------------------------------------
  if (openSidebarBtn) openSidebarBtn.addEventListener('click', () => toggleSidebar(true));
  if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
  if (backdrop) backdrop.addEventListener('click', () => toggleSidebar(false));

  if (settingsBtn) settingsBtn.addEventListener('click', () => toggleSettings(true));
  if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', () => toggleSettings(false));
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', () => {
      settings.userName = settingUserName.value.trim() || DEFAULT_SETTINGS.userName;
      settings.userRole = settingUserRole.value.trim() || DEFAULT_SETTINGS.userRole;
      settings.beginnerMode = settingBeginnerMode.checked;
      settings.sprintLength = settingSprintLength.value || '4 Weeks';
      saveSettingsToStorage();
      applySettingsToUI();
      toggleSettings(false);
    });
  }
  if (clearAllHistoryBtn) clearAllHistoryBtn.addEventListener('click', clearAllHistory);

  // Close settings modal on backdrop click or Escape key
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) toggleSettings(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settingsModal.classList.contains('hidden')) {
      toggleSettings(false);
    }
  });

  newChatBtn.addEventListener('click', startNewChat);
  saveChatBtn.addEventListener('click', () => {
    if (activeConversationId) toggleConversationSaved(activeConversationId);
  });
  clearChatBtn.addEventListener('click', clearCurrentConversation);

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(chatInput.value);
  });

  // Enter to send, Shift + Enter for new line
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(chatInput.value);
    }
  });
  chatInput.addEventListener('input', autoResizeTextarea);

  // Suggested prompt cards on welcome screen
  document.querySelectorAll('.prompt-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt') || '';
      sendMessage(prompt);
    });
  });

  // ---------------------------------------------------------------------------
  // Initialize App
  // ---------------------------------------------------------------------------
  renderAll();
  checkBackendStatus();
})();
