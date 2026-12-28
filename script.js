(() => {
  'use strict';

  const DAYS_ORDER = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
  ];

  const JS_DAY_TO_NAME = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
  ];

  const VALID_COLORS = new Set(['teal', 'amber', 'crimson', 'forest', 'cobalt','lilac','peach','rose']);
  const VALID_LEAD_TIMES = new Set([5, 10, 15, 30]);

  const STORAGE_KEYS = {
    classes: 'smartime_classes_v1',
    dayNotes: 'smartime_day_notes_v1',
    reminderSettings: 'smartime_reminder_settings_v1'
  };

  const SAMPLE_CLASSES = [
    {
      id: 'sample-1',
      subject: 'Data Structures & Algorithms',
      day: 'Monday',
      startTime: '09:00',
      endTime: '10:30',
      color: 'teal',
      note: 'Lecture Hall A • Trees & Graph Traversal'
    },
    {
      id: 'sample-2',
      subject: 'Database Management Systems',
      day: 'Monday',
      startTime: '11:00',
      endTime: '12:30',
      color: 'cobalt',
      note: 'Room 204 • Normalization Quiz'
    },
    {
      id: 'sample-3',
      subject: 'Operating Systems Lab',
      day: 'Tuesday',
      startTime: '10:00',
      endTime: '12:00',
      color: 'forest',
      note: 'CS Lab 2 • Process Scheduling Simulation'
    },
    {
      id: 'sample-4',
      subject: 'Discrete Mathematics',
      day: 'Wednesday',
      startTime: '09:00',
      endTime: '10:30',
      color: 'amber',
      note: 'Room 108 • Graph Theory Problem Set'
    },
    {
      id: 'sample-5',
      subject: 'Computer Networks',
      day: 'Thursday',
      startTime: '14:00',
      endTime: '15:30',
      color: 'crimson',
      note: 'Room 302 • TCP Congestion Control'
    },
    {
      id: 'sample-6',
      subject: 'Software Engineering Seminar',
      day: 'Friday',
      startTime: '11:00',
      endTime: '12:30',
      color: 'teal',
      note: 'Auditorium B • Sprint Review Presentations'
    }
  ];

  const SAMPLE_DAY_NOTES = {
    Monday: 'Faculty morning briefing at 08:30 AM in Dean Conference Room.',
    Friday: 'Collect weekly lab attendance sheets before 04:00 PM.'
  };

  // Application State
  let classes = [];
  let dayNotes = {};
  let reminderSettings = {
    enabled: true,
    leadMinutes: 10,
    soundEnabled: true
  };
  let selectedColor = 'teal';
  let activeNoteContext = null; // { type: 'day'|'class', key: string }
  let confirmCallback = null;
  let lastModalOpener = null;
  let formSubmittedWithError = false;
  let sharedAudioContext = null;
  const triggeredReminders = new Set();

  // DOM References
  const el = {
    schedulerPanel: document.getElementById('schedulerPanel'),
    liveClock: document.getElementById('liveClock'),
    totalClassesCount: document.getElementById('totalClassesCount'),
    totalWeeklyHours: document.getElementById('totalWeeklyHours'),

    reminderPulse: document.getElementById('reminderPulse'),
    nextClassBanner: document.getElementById('nextClassBanner'),
    reminderEnabled: document.getElementById('reminderEnabled'),
    reminderLeadTime: document.getElementById('reminderLeadTime'),
    reminderSound: document.getElementById('reminderSound'),
    desktopNotifyBtn: document.getElementById('desktopNotifyBtn'),
    testReminderBtn: document.getElementById('testReminderBtn'),

    activeReminderAlert: document.getElementById('activeReminderAlert'),
    alertTitle: document.getElementById('alertTitle'),
    alertMessage: document.getElementById('alertMessage'),
    dismissAlertBtn: document.getElementById('dismissAlertBtn'),

    classForm: document.getElementById('classForm'),
    editingClassId: document.getElementById('editingClassId'),
    formHeading: document.getElementById('formHeading'),
    formSubheading: document.getElementById('formSubheading'),
    editingBadge: document.getElementById('editingBadge'),
    subjectName: document.getElementById('subjectName'),
    dayOfWeek: document.getElementById('dayOfWeek'),
    startTime: document.getElementById('startTime'),
    endTime: document.getElementById('endTime'),
    classNote: document.getElementById('classNote'),
    colorPicker: document.getElementById('colorPicker'),
    formFeedback: document.getElementById('formFeedback'),
    submitBtnText: document.getElementById('submitBtnText'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),

    loadSampleBtn: document.getElementById('loadSampleBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),

    searchInput: document.getElementById('searchInput'),
    dayFilter: document.getElementById('dayFilter'),
    timetableGrid: document.getElementById('timetableGrid'),

    noteModal: document.getElementById('noteModal'),
    noteModalTitle: document.getElementById('noteModalTitle'),
    noteModalSubtitle: document.getElementById('noteModalSubtitle'),
    noteModalTextarea: document.getElementById('noteModalTextarea'),
    noteModalForm: document.getElementById('noteModalForm'),
    closeNoteModalBtn: document.getElementById('closeNoteModalBtn'),
    cancelNoteModalBtn: document.getElementById('cancelNoteModalBtn'),
    clearSectionNoteBtn: document.getElementById('clearSectionNoteBtn'),

    confirmModal: document.getElementById('confirmModal'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmMessage: document.getElementById('confirmMessage'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmProceedBtn: document.getElementById('confirmProceedBtn'),

    toastRegion: document.getElementById('toastRegion')
  };

  // Safe Storage Helpers
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or restricted context errors gracefully
    }
  }

  function sanitizeStoredClasses(rawList) {
    const seenIds = new Set();
    const cleaned = [];

    rawList.forEach((item) => {
      if (!isValidStoredClass(item)) return;
      const id = item.id.trim();
      if (seenIds.has(id)) return;
      seenIds.add(id);

      cleaned.push({
        id,
        subject: item.subject.trim(),
        day: item.day,
        startTime: item.startTime.trim(),
        endTime: item.endTime.trim(),
        color: VALID_COLORS.has(item.color) ? item.color : 'teal',
        note: typeof item.note === 'string' ? item.note.trim() : ''
      });
    });

    return cleaned;
  }

  function sanitizeStoredNotes(rawNotes) {
    const cleaned = {};
    DAYS_ORDER.forEach((day) => {
      const val = rawNotes[day];
      if (typeof val === 'string' && val.trim().length > 0) {
        cleaned[day] = val.trim();
      }
    });
    return cleaned;
  }

  function loadInitialState() {
    const storedClasses = readStorage(STORAGE_KEYS.classes, null);
    if (Array.isArray(storedClasses)) {
      classes = sanitizeStoredClasses(storedClasses);
    } else {
      classes = SAMPLE_CLASSES.map((c) => ({ ...c }));
      writeStorage(STORAGE_KEYS.classes, classes);
    }

    const storedNotes = readStorage(STORAGE_KEYS.dayNotes, null);
    if (storedNotes && typeof storedNotes === 'object' && !Array.isArray(storedNotes)) {
      dayNotes = sanitizeStoredNotes(storedNotes);
    } else {
      dayNotes = { ...SAMPLE_DAY_NOTES };
      writeStorage(STORAGE_KEYS.dayNotes, dayNotes);
    }

    const storedSettings = readStorage(STORAGE_KEYS.reminderSettings, null);
    if (storedSettings && typeof storedSettings === 'object' && !Array.isArray(storedSettings)) {
      const lead = Number(storedSettings.leadMinutes);
      reminderSettings = {
        enabled: Boolean(storedSettings.enabled),
        leadMinutes: VALID_LEAD_TIMES.has(lead) ? lead : 10,
        soundEnabled: storedSettings.soundEnabled !== false
      };
    }

    el.reminderEnabled.checked = reminderSettings.enabled;
    el.reminderLeadTime.value = String(reminderSettings.leadMinutes);
    el.reminderSound.checked = reminderSettings.soundEnabled;
    updateDesktopNotifyButton();
  }

  function isValidStoredClass(item) {
    if (!item || typeof item !== 'object') return false;
    const startMin = parseTimeToMinutes(item.startTime);
    const endMin = parseTimeToMinutes(item.endTime);
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.subject === 'string' &&
      item.subject.trim().length > 0 &&
      DAYS_ORDER.includes(item.day) &&
      startMin !== null &&
      endMin !== null &&
      endMin > startMin
    );
  }

  // Time & Formatting Helpers
  function parseTimeToMinutes(timeStr) {
    if (typeof timeStr !== 'string') return null;
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function formatTimeRange(startTime, endTime) {
    return `${format12Hour(startTime)} – ${format12Hour(endTime)}`;
  }

  function format12Hour(timeStr) {
    const mins = parseTimeToMinutes(timeStr);
    if (mins === null) return timeStr;
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
  }

  function formatDuration(startTime, endTime) {
    const diff = parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime);
    if (diff <= 0) return '0m';
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
  }

  function getTodayName() {
    return JS_DAY_TO_NAME[new Date().getDay()];
  }

  function getLocalDateKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentMinutesOfDay() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function generateId() {
    return `cls-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  // Validation & Conflict Detection
  function findScheduleConflict(day, startMin, endMin, excludeId = null) {
    return classes.find((cls) => {
      if (cls.day !== day) return false;
      if (excludeId && cls.id === excludeId) return false;
      const existingStart = parseTimeToMinutes(cls.startTime);
      const existingEnd = parseTimeToMinutes(cls.endTime);
      return startMin < existingEnd && endMin > existingStart;
    });
  }

  function validateClassInput({ subject, day, startTime, endTime, editingId }) {
    if (!subject || subject.trim().length === 0) {
      return { valid: false, type: 'error', message: 'Please enter a valid subject name.' };
    }

    if (!DAYS_ORDER.includes(day)) {
      return { valid: false, type: 'error', message: 'Please select a valid day of the week.' };
    }

    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);

    if (startMin === null || endMin === null) {
      return { valid: false, type: 'error', message: 'Please provide valid start and end times.' };
    }

    if (endMin <= startMin) {
      return {
        valid: false,
        type: 'error',
        message: 'End time must be later than start time.'
      };
    }

    const conflict = findScheduleConflict(day, startMin, endMin, editingId || null);
    if (conflict) {
      return {
        valid: false,
        type: 'warning',
        message: `Time conflict on ${day}: overlaps with "${conflict.subject}" (${formatTimeRange(
          conflict.startTime,
          conflict.endTime
        )}).`
      };
    }

    return { valid: true };
  }

  function showFormFeedback(type, message) {
    el.formFeedback.className = `form-feedback ${type}`;
    el.formFeedback.textContent = message;
    el.formFeedback.classList.remove('hidden');
  }

  function clearFormFeedback() {
    el.formFeedback.classList.add('hidden');
    el.formFeedback.textContent = '';
  }

  function checkLiveConflictHint() {
    const subject = el.subjectName.value.trim();
    const day = el.dayOfWeek.value;
    const startTime = el.startTime.value;
    const endTime = el.endTime.value;
    const editingId = el.editingClassId.value;

    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);

    if (startMin === null || endMin === null) {
      if (formSubmittedWithError) {
        showFormFeedback('error', 'Please provide valid start and end times.');
      } else {
        clearFormFeedback();
      }
      return;
    }

    if (endMin <= startMin) {
      showFormFeedback('error', 'End time must be later than start time.');
      return;
    }

    const conflict = findScheduleConflict(day, startMin, endMin, editingId || null);
    if (conflict) {
      showFormFeedback(
        'warning',
        `Conflict detected on ${day} with "${conflict.subject}" (${formatTimeRange(
          conflict.startTime,
          conflict.endTime
        )}).`
      );
      return;
    }

    if (formSubmittedWithError && subject.length === 0) {
      showFormFeedback('error', 'Please enter a valid subject name.');
      return;
    }

    formSubmittedWithError = false;
    clearFormFeedback();
  }

  // Rendering
  function updateMetrics() {
    el.totalClassesCount.textContent = String(classes.length);
    const totalMinutes = classes.reduce((sum, cls) => {
      return sum + (parseTimeToMinutes(cls.endTime) - parseTimeToMinutes(cls.startTime));
    }, 0);

    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    el.totalWeeklyHours.textContent = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }

  function renderTimetable({ triggerReminders = false } = {}) {
    const query = el.searchInput.value.trim().toLowerCase();
    const filterValue = el.dayFilter.value;
    const todayName = getTodayName();
    const nowMinutes = getCurrentMinutesOfDay();
    const editingId = el.editingClassId.value;

    let visibleDays = DAYS_ORDER;
    if (filterValue === 'TODAY') {
      visibleDays = [todayName];
    } else if (DAYS_ORDER.includes(filterValue)) {
      visibleDays = [filterValue];
    }

    el.timetableGrid.innerHTML = '';

    visibleDays.forEach((day) => {
      const dayClassesAll = classes
        .filter((cls) => cls.day === day)
        .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

      const dayClassesFiltered = query
        ? dayClassesAll.filter(
            (cls) =>
              cls.subject.toLowerCase().includes(query) ||
              (cls.note && cls.note.toLowerCase().includes(query))
          )
        : dayClassesAll;

      const dayNote = (dayNotes[day] || '').trim();
      const dayMatchesQuery = !query || dayNote.toLowerCase().includes(query);

      if (query && dayClassesFiltered.length === 0 && !dayMatchesQuery) {
        return;
      }

      const column = document.createElement('section');
      column.className = `day-column${day === todayName ? ' is-today' : ''}`;
      column.setAttribute('aria-label', `${day} timetable section`);

      // Header
      const header = document.createElement('div');
      header.className = 'day-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'day-title-wrap';

      const dayHeading = document.createElement('h3');
      dayHeading.className = 'day-name';
      dayHeading.textContent = day;
      titleWrap.appendChild(dayHeading);

      if (day === todayName) {
        const todayBadge = document.createElement('span');
        todayBadge.className = 'today-badge';
        todayBadge.textContent = 'Today';
        titleWrap.appendChild(todayBadge);
      }

      const headerActions = document.createElement('div');
      headerActions.className = 'day-header-actions';

      const countPill = document.createElement('span');
      countPill.className = 'day-count';
      countPill.title = `${dayClassesAll.length} scheduled class(es)`;
      countPill.textContent = String(dayClassesAll.length);

      const noteBtn = document.createElement('button');
      noteBtn.type = 'button';
      noteBtn.className = `icon-btn${dayNote ? ' has-note' : ''}`;
      noteBtn.title = dayNote ? `Edit ${day} section note` : `Add note for ${day}`;
      noteBtn.setAttribute('aria-label', dayNote ? `Edit ${day} note` : `Add note for ${day}`);
      noteBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
        </svg>
      `;
      noteBtn.addEventListener('click', () => openNoteModal('day', day, noteBtn));

      headerActions.appendChild(countPill);
      headerActions.appendChild(noteBtn);
      header.appendChild(titleWrap);
      header.appendChild(headerActions);
      column.appendChild(header);

      // Day Section Note Box
      if (dayNote) {
        const noteBox = document.createElement('div');
        noteBox.className = 'day-note-box';

        const noteText = document.createElement('p');
        noteText.className = 'day-note-text';
        noteText.textContent = dayNote;

        const editNoteLink = document.createElement('button');
        editNoteLink.type = 'button';
        editNoteLink.className = 'day-note-edit-link';
        editNoteLink.textContent = 'Edit';
        editNoteLink.addEventListener('click', () => openNoteModal('day', day, editNoteLink));

        noteBox.appendChild(noteText);
        noteBox.appendChild(editNoteLink);
        column.appendChild(noteBox);
      }

      // Classes Container
      const classesContainer = document.createElement('div');
      classesContainer.className = 'day-classes';

      if (dayClassesFiltered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'day-empty';
        empty.innerHTML = `
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          <p>No classes scheduled</p>
        `;
        const quickBtn = document.createElement('button');
        quickBtn.type = 'button';
        quickBtn.className = 'quick-add-day';
        quickBtn.textContent = `+ Schedule on ${day}`;
        quickBtn.addEventListener('click', () => prefillDayInForm(day));
        empty.appendChild(quickBtn);
        classesContainer.appendChild(empty);
      } else {
        dayClassesFiltered.forEach((cls) => {
          const card = createClassCard(cls, {
            isToday: day === todayName,
            nowMinutes,
            isEditing: cls.id === editingId
          });
          classesContainer.appendChild(card);
        });
      }

      column.appendChild(classesContainer);
      el.timetableGrid.appendChild(column);
    });

    if (query && el.timetableGrid.children.length === 0) {
      const noMatch = document.createElement('div');
      noMatch.className = 'empty-search-state';

      const msg = document.createElement('p');
      msg.append('No classes or notes matched "');
      const strong = document.createElement('strong');
      strong.textContent = el.searchInput.value.trim();
      msg.append(strong, '"');
      if (filterValue !== 'ALL') {
        msg.append(` in ${filterValue === 'TODAY' ? todayName : filterValue}`);
      }
      msg.append('.');

      const actions = document.createElement('div');
      actions.className = 'empty-search-actions';

      const resetSearchBtn = document.createElement('button');
      resetSearchBtn.type = 'button';
      resetSearchBtn.className = 'btn btn-secondary btn-sm';
      resetSearchBtn.textContent = 'Clear Search';
      resetSearchBtn.addEventListener('click', () => {
        el.searchInput.value = '';
        renderTimetable();
      });
      actions.appendChild(resetSearchBtn);

      if (filterValue !== 'ALL') {
        const showAllBtn = document.createElement('button');
        showAllBtn.type = 'button';
        showAllBtn.className = 'btn btn-ghost btn-sm';
        showAllBtn.textContent = 'Show All Days';
        showAllBtn.addEventListener('click', () => {
          el.dayFilter.value = 'ALL';
          renderTimetable();
        });
        actions.appendChild(showAllBtn);
      }

      noMatch.appendChild(msg);
      noMatch.appendChild(actions);
      el.timetableGrid.appendChild(noMatch);
    }

    updateMetrics();
    if (!dateSnapshotMode) saveCurrentProfileData();
    evaluateSmartReminders(triggerReminders);
  }

  function createClassCard(cls, { isToday, nowMinutes, isEditing }) {
    const startMin = parseTimeToMinutes(cls.startTime);
    const endMin = parseTimeToMinutes(cls.endTime);
    const isLive = isToday && nowMinutes >= startMin && nowMinutes < endMin;
    const isSoon =
      isToday &&
      reminderSettings.enabled &&
      startMin > nowMinutes &&
      startMin - nowMinutes <= reminderSettings.leadMinutes;

    const card = document.createElement('article');
    card.className = `class-card${isEditing ? ' is-editing' : ''}`;
    card.dataset.color = VALID_COLORS.has(cls.color) ? cls.color : 'teal';

    const topRow = document.createElement('div');
    topRow.className = 'class-top-row';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'class-time';
    timeSpan.textContent = formatTimeRange(cls.startTime, cls.endTime);

    const badges = document.createElement('div');
    badges.className = 'class-badges';

    if (isLive) {
      const liveBadge = document.createElement('span');
      liveBadge.className = 'live-badge';
      liveBadge.textContent = 'Live';
      badges.appendChild(liveBadge);
    } else if (isSoon) {
      const soonBadge = document.createElement('span');
      soonBadge.className = 'live-badge';
      soonBadge.textContent = 'Soon';
      badges.appendChild(soonBadge);
    }

    const durBadge = document.createElement('span');
    durBadge.className = 'duration-badge';
    durBadge.textContent = formatDuration(cls.startTime, cls.endTime);
    badges.appendChild(durBadge);

    topRow.appendChild(timeSpan);
    topRow.appendChild(badges);

    const subjectEl = document.createElement('h4');
    subjectEl.className = 'class-subject';
    subjectEl.textContent = cls.subject;

    card.appendChild(topRow);
    card.appendChild(subjectEl);

    if (cls.note && cls.note.trim()) {
      const noteEl = document.createElement('p');
      noteEl.className = 'class-note';
      noteEl.textContent = cls.note.trim();
      card.appendChild(noteEl);
    }

    const actions = document.createElement('div');
    actions.className = 'class-actions';

    const noteBtn = document.createElement('button');
    noteBtn.type = 'button';
    noteBtn.className = 'card-action-btn';
    noteBtn.textContent = cls.note && cls.note.trim() ? 'Note' : '+ Note';
    noteBtn.addEventListener('click', () => openNoteModal('class', cls.id, noteBtn));

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'card-action-btn';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => startEditClass(cls.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'card-action-btn delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => deleteClass(cls.id));

    actions.appendChild(noteBtn);
    if (!dateSnapshotMode && activeFaculty === currentProfile) {
      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);
    }
    card.appendChild(actions);

    return card;
  }

  // Form Actions (Add / Edit / Delete)
  function setColorSelection(color) {
    selectedColor = VALID_COLORS.has(color) ? color : 'teal';
    const swatches = el.colorPicker.querySelectorAll('.color-swatch');
    swatches.forEach((btn) => {
      const match = btn.dataset.color === selectedColor;
      btn.classList.toggle('selected', match);
      btn.setAttribute('aria-checked', String(match));
    });
  }

  function prefillDayInForm(day) {
    formSubmittedWithError = false;
    el.dayOfWeek.value = day;
    checkLiveConflictHint();
    el.schedulerPanel?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    el.subjectName.focus();
  }

  function ensureClassVisibleInFilters(cls) {
    const filterValue = el.dayFilter.value;
    const todayName = getTodayName();
    if (
      (filterValue === 'TODAY' && cls.day !== todayName) ||
      (DAYS_ORDER.includes(filterValue) && filterValue !== cls.day)
    ) {
      el.dayFilter.value = 'ALL';
    }

    const query = el.searchInput.value.trim().toLowerCase();
    if (query) {
      const matches =
        cls.subject.toLowerCase().includes(query) ||
        (cls.note && cls.note.toLowerCase().includes(query));
      if (!matches) {
        el.searchInput.value = '';
      }
    }
  }

  function startEditClass(id) {
    const target = classes.find((c) => c.id === id);
    if (!target) return;

    formSubmittedWithError = false;
    el.editingClassId.value = target.id;
    el.subjectName.value = target.subject;
    el.dayOfWeek.value = target.day;
    el.startTime.value = target.startTime;
    el.endTime.value = target.endTime;
    el.classNote.value = target.note || '';
    setColorSelection(target.color);

    el.formHeading.textContent = 'Edit Class';
    el.formSubheading.textContent = `Updating "${target.subject}" on ${target.day}.`;
    el.editingBadge.classList.remove('hidden');
    el.submitBtnText.textContent = 'Save Changes';
    el.cancelEditBtn.classList.remove('hidden');

    clearFormFeedback();
    renderTimetable();
    el.schedulerPanel?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    el.subjectName.focus();
  }

  function resetFormToAddMode(shouldRender = true) {
    formSubmittedWithError = false;
    el.classForm.reset();
    el.editingClassId.value = '';
    el.startTime.value = '09:00';
    el.endTime.value = '10:00';
    setColorSelection('teal');

    el.formHeading.textContent = 'Add Class';
    el.formSubheading.textContent = 'Enter class details to place it on the weekly timetable.';
    el.editingBadge.classList.add('hidden');
    el.submitBtnText.textContent = 'Add Class';
    el.cancelEditBtn.classList.add('hidden');
    clearFormFeedback();

    if (shouldRender) {
      renderTimetable();
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();

    const editingId = el.editingClassId.value.trim();
    const subject = el.subjectName.value.trim();
    const day = el.dayOfWeek.value;
    const startTime = el.startTime.value;
    const endTime = el.endTime.value;
    const note = el.classNote.value.trim();

    const validation = validateClassInput({
      subject,
      day,
      startTime,
      endTime,
      editingId
    });

    if (!validation.valid) {
      formSubmittedWithError = true;
      showFormFeedback(validation.type, validation.message);
      if (!subject) el.subjectName.focus();
      return;
    }

    formSubmittedWithError = false;

    if (editingId) {
      const idx = classes.findIndex((c) => c.id === editingId);
      if (idx !== -1) {
        const updatedClass = {
          ...classes[idx],
          subject,
          day,
          startTime,
          endTime,
          color: selectedColor,
          note
        };
        classes[idx] = updatedClass;
        writeStorage(STORAGE_KEYS.classes, classes);
        ensureClassVisibleInFilters(updatedClass);
        resetFormToAddMode(false);
        renderTimetable({ triggerReminders: true });
        showToast(`Updated "${subject}" on ${day}.`);
      }
      return;
    }

    const newClass = {
      id: generateId(),
      subject,
      day,
      startTime,
      endTime,
      color: selectedColor,
      note
    };

    classes.push(newClass);
    writeStorage(STORAGE_KEYS.classes, classes);
    ensureClassVisibleInFilters(newClass);
    resetFormToAddMode(false);
    el.dayOfWeek.value = day;
    renderTimetable({ triggerReminders: true });
    showToast(`Added "${subject}" (${day}, ${formatTimeRange(startTime, endTime)}).`);
  }

  function deleteClass(id) {
    const idx = classes.findIndex((c) => c.id === id);
    if (idx === -1) return;

    const removed = { ...classes[idx] };
    classes.splice(idx, 1);
    writeStorage(STORAGE_KEYS.classes, classes);

    if (el.editingClassId.value === id) {
      resetFormToAddMode(false);
    }

    renderTimetable();
    showToast(`Removed "${removed.subject}".`, () => restoreDeletedClass(removed));
  }

  function restoreDeletedClass(candidate) {
    if (!candidate) return;
    if (classes.some((c) => c.id === candidate.id)) return;

    const conflict = findScheduleConflict(
      candidate.day,
      parseTimeToMinutes(candidate.startTime),
      parseTimeToMinutes(candidate.endTime)
    );

    if (conflict) {
      showToast(`Could not restore "${candidate.subject}" — slot now overlaps "${conflict.subject}".`);
      return;
    }

    classes.push(candidate);
    writeStorage(STORAGE_KEYS.classes, classes);
    ensureClassVisibleInFilters(candidate);
    renderTimetable({ triggerReminders: true });
    showToast(`Restored "${candidate.subject}".`);
  }

  // Section Notes Modal (for Day Sections & Individual Class Sections)
  function openNoteModal(type, key, opener = null) {
    activeNoteContext = { type, key };
    lastModalOpener = opener || document.activeElement;

    if (type === 'day') {
      el.noteModalTitle.textContent = `${key} Section Note`;
      el.noteModalSubtitle.textContent = `Add a custom note or reminder for the entire ${key} timetable section.`;
      el.noteModalTextarea.value = dayNotes[key] || '';
      el.clearSectionNoteBtn.classList.toggle('hidden', !(dayNotes[key] && dayNotes[key].trim()));
    } else {
      const cls = classes.find((c) => c.id === key);
      if (!cls) return;
      el.noteModalTitle.textContent = `${cls.subject} — Note`;
      el.noteModalSubtitle.textContent = `${cls.day}, ${formatTimeRange(cls.startTime, cls.endTime)}`;
      el.noteModalTextarea.value = cls.note || '';
      el.clearSectionNoteBtn.classList.toggle('hidden', !(cls.note && cls.note.trim()));
    }

    el.noteModal.classList.remove('hidden');
    el.noteModalTextarea.focus();
  }

  function restoreModalFocus() {
    if (lastModalOpener && lastModalOpener.isConnected && typeof lastModalOpener.focus === 'function') {
      lastModalOpener.focus();
    }
    lastModalOpener = null;
  }

  function closeNoteModal(restoreFocus = true) {
    el.noteModal.classList.add('hidden');
    activeNoteContext = null;
    if (restoreFocus) restoreModalFocus();
  }

  function saveSectionNote(noteValue) {
    if (!activeNoteContext) return;
    const trimmed = noteValue.trim();

    if (activeNoteContext.type === 'day') {
      const day = activeNoteContext.key;
      if (trimmed) {
        dayNotes[day] = trimmed;
      } else {
        delete dayNotes[day];
      }
      writeStorage(STORAGE_KEYS.dayNotes, dayNotes);
      showToast(trimmed ? `Saved note for ${day}.` : `Removed ${day} note.`);
    } else {
      const cls = classes.find((c) => c.id === activeNoteContext.key);
      if (cls) {
        cls.note = trimmed;
        writeStorage(STORAGE_KEYS.classes, classes);
        showToast(trimmed ? `Updated note for "${cls.subject}".` : `Removed note for "${cls.subject}".`);
      }
    }

    closeNoteModal(false);
    renderTimetable();
    restoreModalFocus();
  }

  // Confirmation Modal
  function openConfirmModal(title, message, onConfirm, opener = null) {
    lastModalOpener = opener || document.activeElement;
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    confirmCallback = onConfirm;
    el.confirmModal.classList.remove('hidden');
    el.confirmProceedBtn.focus();
  }

  function closeConfirmModal(restoreFocus = true) {
    el.confirmModal.classList.add('hidden');
    confirmCallback = null;
    if (restoreFocus) restoreModalFocus();
  }

  // Smart Teacher Reminder Engine
  function updateClock() {
    const now = new Date();
    el.liveClock.textContent = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function updateDesktopNotifyButton() {
    el.desktopNotifyBtn.classList.remove('btn-notify-granted');
    el.desktopNotifyBtn.disabled = false;

    if (!('Notification' in window)) {
      el.desktopNotifyBtn.textContent = 'Desktop N/A';
      el.desktopNotifyBtn.disabled = true;
      return;
    }

    if (Notification.permission === 'granted') {
      el.desktopNotifyBtn.textContent = 'Desktop Alerts On';
      el.desktopNotifyBtn.classList.add('btn-notify-granted');
    } else if (Notification.permission === 'denied') {
      el.desktopNotifyBtn.textContent = 'Alerts Blocked';
    } else {
      el.desktopNotifyBtn.textContent = 'Desktop Alerts';
    }
  }

  function playGentleChime() {
    if (!reminderSettings.soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
        sharedAudioContext = new AudioCtx();
      }
      if (sharedAudioContext.state === 'suspended') {
        sharedAudioContext.resume().catch(() => {});
      }

      const notes = [587.33, 880.0]; // D5 -> A5 gentle academic chime
      notes.forEach((freq, i) => {
        const osc = sharedAudioContext.createOscillator();
        const gain = sharedAudioContext.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const startAt = sharedAudioContext.currentTime + i * 0.16;
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.11, startAt + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.45);

        osc.connect(gain);
        gain.connect(sharedAudioContext.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.46);
      });
    } catch {
      // Audio playback blocked before user gesture; ignore silently
    }
  }

  function sendDesktopNotification(title, body) {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore platform restrictions
      }
    }
  }

  function showReminderBanner(title, message, withSound = true) {
    el.alertTitle.textContent = title;
    el.alertMessage.textContent = message;
    el.activeReminderAlert.classList.remove('hidden');

    if (withSound) {
      playGentleChime();
    }
    sendDesktopNotification(title, message);
    if (localStorage.getItem('smartime_read_aloud') === 'true') speakText(`${title}. ${message}`);
    if (localStorage.getItem('smartime_visual_alert') === 'true') {
      el.activeReminderAlert.classList.add('visual-alert');
      window.setTimeout(() => el.activeReminderAlert.classList.remove('visual-alert'), 5000);
    }
  }

  function evaluateSmartReminders(allowAlertTrigger = true) {
    const todayName = getTodayName();
    const nowMin = getCurrentMinutesOfDay();
    const dateStamp = getLocalDateKey();

    const todayClasses = classes
      .filter((c) => c.day === todayName)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

    if (!reminderSettings.enabled) {
      el.reminderPulse.className = 'status-dot paused';
      el.nextClassBanner.textContent = `Reminders paused • ${todayClasses.length} class(es) scheduled for ${todayName}.`;
      el.activeReminderAlert.classList.add('hidden');
      return;
    }

    const activeClass = todayClasses.find((c) => {
      const s = parseTimeToMinutes(c.startTime);
      const e = parseTimeToMinutes(c.endTime);
      return nowMin >= s && nowMin < e;
    });

    const nextClass = todayClasses.find((c) => parseTimeToMinutes(c.startTime) > nowMin);

    if (nextClass) {
      const minsUntil = parseTimeToMinutes(nextClass.startTime) - nowMin;
      const isWithinLead = minsUntil <= reminderSettings.leadMinutes;

      el.reminderPulse.className = `status-dot${isWithinLead ? ' soon' : ''}`;

      if (activeClass) {
        const minsLeft = parseTimeToMinutes(activeClass.endTime) - nowMin;
        el.nextClassBanner.textContent = `In session: "${activeClass.subject}" (${minsLeft}m left) • Next: "${nextClass.subject}" at ${format12Hour(
          nextClass.startTime
        )}.`;
      } else {
        el.nextClassBanner.textContent = `Next today (${todayName}): "${nextClass.subject}" at ${format12Hour(
          nextClass.startTime
        )} (in ${minsUntil} min).`;
      }

      if (allowAlertTrigger && isWithinLead) {
        const triggerKey = `${dateStamp}:${nextClass.id}:${nextClass.startTime}`;
        if (!triggeredReminders.has(triggerKey)) {
          triggeredReminders.add(triggerKey);
          const noteSuffix = nextClass.note ? ` • Note: ${nextClass.note}` : '';
          showReminderBanner(
            `Class starting in ${minsUntil} minute${minsUntil === 1 ? '' : 's'}`,
            `${nextClass.subject} (${formatTimeRange(nextClass.startTime, nextClass.endTime)})${noteSuffix}`,
            true
          );
        }
      }
    } else if (activeClass) {
      const minsLeft = parseTimeToMinutes(activeClass.endTime) - nowMin;
      el.reminderPulse.className = 'status-dot';
      el.nextClassBanner.textContent = `In session: "${activeClass.subject}" (${minsLeft}m remaining) — final class today.`;
    } else if (todayClasses.length > 0) {
      el.reminderPulse.className = 'status-dot';
      el.nextClassBanner.textContent = `All ${todayClasses.length} class(es) for ${todayName} are complete.`;
    } else {
      el.reminderPulse.className = 'status-dot';
      el.nextClassBanner.textContent = `No classes scheduled for ${todayName}.`;
    }
  }

  function triggerTestReminder() {
    const todayName = getTodayName();
    const upcoming =
      classes.find((c) => c.day === todayName) ||
      classes[0] || {
        subject: 'Sample Lecture: Computer Science',
        day: todayName,
        startTime: '09:00',
        endTime: '10:00',
        note: 'Room 101'
      };

    const notePart = upcoming.note ? ` • ${upcoming.note}` : '';
    showReminderBanner(
      `Teacher Reminder Preview (${reminderSettings.leadMinutes}m lead)`,
      `Upcoming: "${upcoming.subject}" on ${upcoming.day} (${formatTimeRange(
        upcoming.startTime,
        upcoming.endTime
      )})${notePart}`,
      true
    );
  }

  // Toast Notifications
  function clearToasts() {
    el.toastRegion.innerHTML = '';
  }

  function showToast(message, onUndo = null) {
    const toast = document.createElement('div');
    toast.className = 'toast';

    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    if (typeof onUndo === 'function') {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        onUndo();
        toast.remove();
      });
      toast.appendChild(undoBtn);
    }

    el.toastRegion.appendChild(toast);

    window.setTimeout(() => {
      if (toast.isConnected) {
        toast.remove();
      }
    }, onUndo ? 5500 : 3200);
  }

  // Event Binding
  function bindEvents() {
    el.classForm.addEventListener('submit', handleFormSubmit);
    el.cancelEditBtn.addEventListener('click', () => resetFormToAddMode(true));

    [el.dayOfWeek, el.startTime, el.endTime, el.subjectName].forEach((input) => {
      input.addEventListener('input', checkLiveConflictHint);
      input.addEventListener('change', checkLiveConflictHint);
    });

    el.colorPicker.addEventListener('click', (e) => {
      const swatch = e.target.closest('.color-swatch');
      if (swatch) {
        setColorSelection(swatch.dataset.color);
      }
    });

    el.searchInput.addEventListener('input', () => renderTimetable());
    el.dayFilter.addEventListener('change', () => renderTimetable());

    // Smart Reminder Controls
    el.reminderEnabled.addEventListener('change', () => {
      reminderSettings.enabled = el.reminderEnabled.checked;
      writeStorage(STORAGE_KEYS.reminderSettings, reminderSettings);
      renderTimetable({ triggerReminders: true });
    });

    el.reminderLeadTime.addEventListener('change', () => {
      const parsed = Number(el.reminderLeadTime.value);
      reminderSettings.leadMinutes = VALID_LEAD_TIMES.has(parsed) ? parsed : 10;
      writeStorage(STORAGE_KEYS.reminderSettings, reminderSettings);
      renderTimetable({ triggerReminders: true });
    });

    el.reminderSound.addEventListener('change', () => {
      reminderSettings.soundEnabled = el.reminderSound.checked;
      writeStorage(STORAGE_KEYS.reminderSettings, reminderSettings);
    });

    el.desktopNotifyBtn.addEventListener('click', () => {
      if (!('Notification' in window)) {
        showToast('Desktop notifications are not supported in this browser.');
        return;
      }
      if (Notification.permission === 'granted') {
        showToast('Desktop notifications are already enabled.');
        return;
      }
      if (Notification.permission === 'denied') {
        showToast('Desktop alerts are blocked in browser settings; in-app alerts remain active.');
        return;
      }
      Notification.requestPermission()
        .then((perm) => {
          updateDesktopNotifyButton();
          if (perm === 'granted') {
            showToast('Desktop notifications enabled for Smartime reminders.');
          } else {
            showToast('Desktop notifications were not granted; in-app alerts remain active.');
          }
        })
        .catch(() => {
          updateDesktopNotifyButton();
          showToast('Desktop notifications could not be requested.');
        });
    });

    el.testReminderBtn.addEventListener('click', triggerTestReminder);
    el.dismissAlertBtn.addEventListener('click', () => {
      el.activeReminderAlert.classList.add('hidden');
    });

    // Utility Footer Actions
    el.loadSampleBtn.addEventListener('click', () => {
      openConfirmModal(
        'Restore Sample Timetable?',
        'This will replace your current schedule and day notes with the sample college timetable.',
        () => {
          classes = SAMPLE_CLASSES.map((c) => ({ ...c }));
          dayNotes = { ...SAMPLE_DAY_NOTES };
          triggeredReminders.clear();
          clearToasts();
          writeStorage(STORAGE_KEYS.classes, classes);
          writeStorage(STORAGE_KEYS.dayNotes, dayNotes);
          resetFormToAddMode(false);
          renderTimetable({ triggerReminders: true });
          showToast('Sample college timetable restored.');
        },
        el.loadSampleBtn
      );
    });

    el.clearAllBtn.addEventListener('click', () => {
      if (classes.length === 0 && Object.keys(dayNotes).length === 0) {
        showToast('The timetable is already empty.');
        return;
      }
      openConfirmModal(
        'Clear Entire Timetable?',
        'All scheduled classes and section notes will be permanently removed.',
        () => {
          classes = [];
          dayNotes = {};
          triggeredReminders.clear();
          clearToasts();
          writeStorage(STORAGE_KEYS.classes, classes);
          writeStorage(STORAGE_KEYS.dayNotes, dayNotes);
          resetFormToAddMode(false);
          renderTimetable();
          showToast('Timetable cleared.');
        },
        el.clearAllBtn
      );
    });

    // Note Modal
    el.noteModalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      saveSectionNote(el.noteModalTextarea.value);
    });
    el.clearSectionNoteBtn.addEventListener('click', () => saveSectionNote(''));
    el.closeNoteModalBtn.addEventListener('click', () => closeNoteModal(true));
    el.cancelNoteModalBtn.addEventListener('click', () => closeNoteModal(true));
    el.noteModal.addEventListener('click', (e) => {
      if (e.target === el.noteModal) closeNoteModal(true);
    });

    // Confirm Modal
    el.confirmCancelBtn.addEventListener('click', () => closeConfirmModal(true));
    el.confirmProceedBtn.addEventListener('click', () => {
      const fn = confirmCallback;
      closeConfirmModal(false);
      if (typeof fn === 'function') fn();
      restoreModalFocus();
    });
    el.confirmModal.addEventListener('click', (e) => {
      if (e.target === el.confirmModal) closeConfirmModal(true);
    });

    // Escape closes active modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.noteModal.classList.contains('hidden')) closeNoteModal(true);
        if (!el.confirmModal.classList.contains('hidden')) closeConfirmModal(true);
      }
    });
  }


  // Extended Smartime features (browser-only prototype)
  const EXTRA_KEYS = {
    theme: 'smartime_theme_v1',
    profiles: 'smartime_profiles_v1',
    currentProfile: 'smartime_current_profile_v1',
    snapshots: 'smartime_date_snapshots_v1'
  };
  let currentProfile = localStorage.getItem(EXTRA_KEYS.currentProfile) || 'My timetable';
  let currentRole = 'Faculty';
  let activeFaculty = currentProfile;
  let dateSnapshotMode = false;
  let baseClassesBeforeSnapshot = null;

  const quoteBank = [
    ['Great things are done by a series of small things brought together.','— Vincent van Gogh'],
    ['The secret of getting ahead is getting started.','— Mark Twain'],
    ['Education is the most powerful weapon which you can use to change the world.','— Nelson Mandela'],
    ['It always seems impossible until it is done.','— Nelson Mandela'],
    ['Learning never exhausts the mind.','— Leonardo da Vinci'],
    ['The future depends on what you do today.','— Mahatma Gandhi'],
    ['Believe you can and you are halfway there.','— Theodore Roosevelt'],
    ['Success is the sum of small efforts, repeated day in and day out.','— Robert Collier']
  ];

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function setDailyQuote() {
    const item = quoteBank[Math.floor(new Date().setHours(0,0,0,0) / 86400000) % quoteBank.length];
    document.getElementById('dailyQuote').textContent = `“${item[0]}”`;
    document.getElementById('quoteAttribution').textContent = item[1];
  }
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(EXTRA_KEYS.theme, theme);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀ Light mode' : '☾ Dark mode';
  }
  function snapshotStore() {
    try { return JSON.parse(localStorage.getItem(EXTRA_KEYS.snapshots) || '{}'); }
    catch { return {}; }
  }
  function profileStore() {
    try { return JSON.parse(localStorage.getItem(EXTRA_KEYS.profiles) || '{}'); }
    catch { return {}; }
  }
  function saveCurrentProfileData() {
    const profiles = profileStore();
    profiles[activeFaculty] = { role: profiles[activeFaculty]?.role || currentRole, classes, dayNotes };
    localStorage.setItem(EXTRA_KEYS.profiles, JSON.stringify(profiles));
  }
  function refreshFacultyOptions() {
    const select = document.getElementById('facultyView');
    const profiles = profileStore();
    select.innerHTML = '<option value="self">My timetable</option>';
    if (['HOD','Dean','Principal'].includes(currentRole)) {
      Object.keys(profiles).sort().forEach(name => {
        if (name === currentProfile) return;
        const option = document.createElement('option');
        option.value = name; option.textContent = name;
        select.appendChild(option);
      });
    }
    select.disabled = !['HOD','Dean','Principal'].includes(currentRole);
  }
  const get = id => document.getElementById(id);
  function bindAccount(){
    const modal=get('account'), name=get('facultyName'), phone=get('phone');
    const contactKey='smartime_contact_v1:', out='smartime_logged_out';
    function badge(){
      const initials=currentProfile.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
      get('profileBtn').textContent=currentProfile==='My timetable'?'Profile':initials+' · Profile';
    }
    badge();
    get('profileBtn').onclick=()=>{
      const contact=JSON.parse(localStorage.getItem(contactKey+currentProfile)||'{}');
      name.value=currentProfile==='My timetable'?'':currentProfile;
      get('facultyRole').value=name.value?currentRole:'';
      phone.value=contact.phone||'';
      get('email').value=contact.email||'';
      name.setCustomValidity('');phone.setCustomValidity('');
      modal.showModal();
    };
    get('dismiss').onclick=()=>modal.close();
    phone.oninput=()=>phone.setCustomValidity('');
    name.oninput=()=>name.setCustomValidity('');
    get('profileForm').onsubmit=e=>{
      e.preventDefault();
      const key=name.value.trim(), profiles=profileStore();
      if(key in Object.prototype || ['My timetable','self'].includes(key) || (key!==currentProfile && Object.hasOwn(profiles,key))){
        name.setCustomValidity('Choose a unique profile name.');return name.reportValidity();
      }
      if(!/^\+?\d{7,15}$/.test(phone.value.replace(/[ ()-]/g,''))){
        phone.setCustomValidity('Enter 7 to 15 digits with an optional country code.');return phone.reportValidity();
      }
      const role=get('facultyRole').value;
      profiles[key]={...(profiles[currentProfile]||{classes,dayNotes}),role};
      if(key!==currentProfile) delete profiles[currentProfile];
      localStorage.setItem(contactKey+key,JSON.stringify({phone:phone.value,email:get('email').value}));
      if(key!==currentProfile)localStorage.removeItem(contactKey+currentProfile);
      localStorage.setItem(EXTRA_KEYS.profiles,JSON.stringify(profiles));
      localStorage.setItem(EXTRA_KEYS.currentProfile,key);
      modal.close();location.reload();
    };
    get('logout').onclick=()=>{localStorage.setItem(out,'yes');location.reload()};
    get('away').oncancel=e=>e.preventDefault();
    get('resume').onclick=()=>{localStorage.removeItem(out);location.reload()};
  }
  function switchFaculty(name) {
    saveCurrentProfileData();
    if (name === 'self') {
      activeFaculty = currentProfile;
      const saved = profileStore()[currentProfile];
      if (saved) { classes = saved.classes || []; dayNotes = saved.dayNotes || {}; }
    } else {
      activeFaculty = name;
      const saved = profileStore()[name];
      if (!saved) return;
      classes = saved.classes || []; dayNotes = saved.dayNotes || {};
    }
    resetFormToAddMode(false);
    el.schedulerPanel.classList.toggle('hidden', activeFaculty !== currentProfile);
    renderTimetable();
    showToast(name === 'self' ? 'Returned to your timetable.' : `Viewing ${name}'s timetable in read-only mode (local demo).`);
  }
  function speakText(text) {
    if (!('speechSynthesis' in window)) { showToast('Read aloud is not supported by this browser.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }
  function currentVisibleSchedule() {
    const selectedDate = document.getElementById('reviewDate').value;
    const selectedDay = selectedDate ? new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US',{weekday:'long'}) : null;
    const day = selectedDay || (el.dayFilter.value === 'TODAY' ? getTodayName() : el.dayFilter.value);
    return classes.filter(c => day === 'ALL' || !DAYS_ORDER.includes(day) || c.day === day)
      .slice().sort((a,b) => DAYS_ORDER.indexOf(a.day)-DAYS_ORDER.indexOf(b.day) || a.startTime.localeCompare(b.startTime));
  }
  function scheduleTableHTML(list, title) {
    const rows = list.map(c => `<tr><td>${escapeHTML(c.day)}</td><td>${escapeHTML(formatTimeRange(c.startTime,c.endTime))}</td><td>${escapeHTML(c.subject)}</td><td>${escapeHTML(c.note || '—')}</td></tr>`).join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHTML(title)}</title><style>
      body{font:14px Arial,sans-serif;color:#17232c;padding:28px}h1{margin-bottom:4px}p{color:#58636c}
      table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #9aa4aa;padding:10px;text-align:left}
      th{background:#eaf0f1}tr:nth-child(even){background:#f7f8f8}@media print{body{padding:0}thead{display:table-header-group}}
      </style></head><body><h1>Smartime — Timetable</h1><p>${escapeHTML(title)} · ${escapeHTML(currentProfile)}</p>
      <table><thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Section / Note</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No classes scheduled.</td></tr>'}</tbody></table></body></html>`;
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function printPreview() {
    const win = window.open('', '_blank');
    if (!win) { showToast('Allow pop-ups to preview or print the timetable.'); return; }
    win.document.open();
    win.document.write(scheduleTableHTML(currentVisibleSchedule(), document.getElementById('reviewDate').value || 'Weekly schedule'));
    win.document.close();
    win.focus();
  }
  function downloadCSV() {
    const rows = [['Day','Start','End','Subject','Section / Note'], ...currentVisibleSchedule().map(c => [c.day,c.startTime,c.endTime,c.subject,c.note || ''])];
    const csv = rows.map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href=url; a.download=`smartime-${dateKey()}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  function saveDateSnapshot() {
    const date = document.getElementById('reviewDate').value || dateKey();
    const store = snapshotStore();
    store[activeFaculty] = store[activeFaculty] || {};
    store[activeFaculty][date] = { classes: classes.map(c=>({...c})), dayNotes: {...dayNotes} };
    localStorage.setItem(EXTRA_KEYS.snapshots, JSON.stringify(store));
    document.getElementById('historyStatus').textContent = `Snapshot saved for ${date}`;
    showToast(`Timetable snapshot saved for ${date}.`);
  }
  function reviewSelectedDate() {
    const date = document.getElementById('reviewDate').value;
    if (!date) { showToast('Choose a date to review.'); return; }
    const store = snapshotStore();
    const saved = store[activeFaculty] && store[activeFaculty][date];
    if (saved) {
      baseClassesBeforeSnapshot = classes;
      classes = saved.classes.map(c=>({...c}));
      dayNotes = {...(saved.dayNotes || {})};
      dateSnapshotMode = true;
      el.schedulerPanel.classList.add('hidden');
      document.getElementById('historyStatus').textContent = `Saved historical snapshot · ${date}`;
    } else {
      dateSnapshotMode = false;
      baseClassesBeforeSnapshot = null;
      el.schedulerPanel.classList.toggle('hidden', activeFaculty !== currentProfile);
      const day = new Date(`${date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long'});
      document.getElementById('dayFilter').value = day;
      document.getElementById('historyStatus').textContent = `Showing ${day}'s recurring weekly template · no snapshot saved`;
    }
    renderTimetable();
  }
  function restoreAfterDateReview() {
    if (dateSnapshotMode && baseClassesBeforeSnapshot) {
      classes = baseClassesBeforeSnapshot; baseClassesBeforeSnapshot = null;
    }
    dateSnapshotMode = false;
    el.schedulerPanel.classList.toggle('hidden', activeFaculty !== currentProfile);
    el.dayFilter.value = 'ALL';
    document.getElementById('historyStatus').textContent = 'Live weekly timetable';
    renderTimetable();
  }

  // IndexedDB stores uploaded documents locally in this browser.
  const FILE_DB = 'smartime_files_db';
  function openFileDB() {
    return new Promise((resolve,reject) => {
      const req = indexedDB.open(FILE_DB,1);
      req.onupgradeneeded = () => req.result.createObjectStore('files',{keyPath:'id',autoIncrement:true});
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  async function loadFileList() {
    const box = document.getElementById('fileList');
    try {
      const db = await openFileDB();
      const tx = db.transaction('files','readonly');
      const req = tx.objectStore('files').getAll();
      req.onsuccess = () => {
        box.innerHTML = '';
        req.result.forEach(file => {
          const row = document.createElement('div'); row.className='file-item';
          const label = document.createElement('span'); label.textContent=`${file.name} (${Math.max(1,Math.round(file.size/1024))} KB)`;
          const download = document.createElement('button'); download.className='btn btn-ghost btn-sm'; download.textContent='Download';
          download.addEventListener('click',()=>{const url=URL.createObjectURL(file.blob);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();URL.revokeObjectURL(url);});
          const remove = document.createElement('button'); remove.className='btn btn-text btn-danger-text'; remove.textContent='Remove';
          remove.addEventListener('click',async()=>{const d=await openFileDB();d.transaction('files','readwrite').objectStore('files').delete(file.id);loadFileList();});
          row.append(label,download,remove); box.appendChild(row);
        });
        if (!req.result.length) box.textContent='No files uploaded yet. Files stay in this browser on this device.';
      };
    } catch { box.textContent='Local file storage is unavailable in this browser.'; }
  }
  async function storeFiles(fileList) {
    try {
      const db = await openFileDB();
      for (const file of fileList) {
        if (file.size > 15*1024*1024) { showToast(`${file.name} exceeds the 15 MB limit.`); continue; }
        await new Promise((resolve,reject)=>{
          const tx=db.transaction('files','readwrite');
          tx.objectStore('files').add({name:file.name,size:file.size,type:file.type,blob:file});
          tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
        });
      }
      loadFileList(); showToast('Files saved locally in this browser.');
    } catch { showToast('Could not save files. Check browser storage permissions.'); }
  }
  function bindExtraFeatures() {
    applyTheme(localStorage.getItem(EXTRA_KEYS.theme) || 'light');
    setDailyQuote();
    bindNotepad();
    document.getElementById('themeToggle').addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
    bindAccount();
    document.getElementById('facultyView').addEventListener('change',e=>switchFaculty(e.target.value));
    document.getElementById('readAloud').checked = localStorage.getItem('smartime_read_aloud') === 'true';
    document.getElementById('visualAlert').checked = localStorage.getItem('smartime_visual_alert') === 'true';
    document.getElementById('readAloud').addEventListener('change',e=>{
      localStorage.setItem('smartime_read_aloud',String(e.target.checked));
      if(e.target.checked) showToast('Read aloud enabled for reminders.');
    });
    document.getElementById('visualAlert').addEventListener('change',e=>{
      localStorage.setItem('smartime_visual_alert',String(e.target.checked));
      showToast(e.target.checked ? 'High-visibility visual alerts enabled.' : 'Visual alerts disabled.');
    });
    document.getElementById('previewPrintBtn').addEventListener('click',printPreview);
    document.getElementById('downloadCsvBtn').addEventListener('click',downloadCSV);
    document.getElementById('saveSnapshotBtn').addEventListener('click',saveDateSnapshot);
    document.getElementById('returnLiveBtn').addEventListener('click',restoreAfterDateReview);
    document.getElementById('reviewDateBtn').addEventListener('click',reviewSelectedDate);
    document.getElementById('reviewDate').value=dateKey();
    document.getElementById('importantFiles').addEventListener('change',e=>storeFiles(e.target.files));
    document.getElementById('facultyName').value=currentProfile;
    const savedProfile=profileStore()[currentProfile];
    if(savedProfile){currentRole=savedProfile.role||'Faculty';classes=savedProfile.classes||classes;dayNotes=savedProfile.dayNotes||dayNotes;}
    document.getElementById('facultyRole').value=currentRole;
    refreshFacultyOptions(); loadFileList();
  }


  // Personal notepad: notes are stored locally in this browser.
  const NOTE_KEY='smartime_personal_notes_v1';
  let editingNoteId=null, paper=0;
  function setPaper(i){
    paper=i;
    document.querySelector('.note-editor').dataset.paper=i;
    get('papers').querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
  }
  function readNotes(){try{return JSON.parse(localStorage.getItem(NOTE_KEY)||'[]')}catch{return []}}
  function writeNotes(items){localStorage.setItem(NOTE_KEY,JSON.stringify(items));renderNotes()}
  function renderNotes(){
    const q=(document.getElementById('noteSearch')?.value||'').toLowerCase();
    const list=document.getElementById('notesList'); if(!list)return;
    const notes=readNotes().filter(n=>(n.title+' '+n.body+' '+n.category).toLowerCase().includes(q)).sort((a,b)=>(b.pinned-a.pinned)||b.updatedAt-a.updatedAt);
    list.innerHTML=notes.length?notes.map((n,i)=>`<article class="note-item" data-paper="${Number(n.paper??i%6)}"><h4>${n.pinned?'📌 ':''}${escapeHTML(n.title||'Untitled note')}</h4><span class="note-meta">${escapeHTML(n.category)} · ${new Date(n.updatedAt).toLocaleString()}</span><p>${escapeHTML(n.body)}</p><div class="note-item-actions"><button class="btn btn-secondary" data-note-edit="${n.id}">Edit</button><button class="btn btn-secondary" data-note-export="${n.id}">Export .txt</button><button class="btn btn-ghost" data-note-delete="${n.id}">Delete</button></div></article>`).join(''):'<p class="muted-note">No notes yet. Create your first note above.</p>';
  }
  function savePersonalNote(){
    const title=document.getElementById('noteTitle').value.trim(),body=document.getElementById('noteBody').value.trim();
    if(!title&&!body){showToast('Write a title or some note content first.');return;}
    const notes=readNotes(),now=Date.now();
    if(editingNoteId){const n=notes.find(x=>x.id===editingNoteId);if(n)Object.assign(n,{title,body,paper,category:document.getElementById('noteCategory').value,pinned:document.getElementById('notePin').checked,updatedAt:now});}
    else notes.push({id:'note-'+now+'-'+Math.random().toString(36).slice(2,7),title,body,paper,category:document.getElementById('noteCategory').value,pinned:document.getElementById('notePin').checked,updatedAt:now});
    localStorage.setItem(NOTE_KEY,JSON.stringify(notes));clearNoteEditor();renderNotes();showToast('Note saved on this device.');
  }
  function clearNoteEditor(){setPaper((paper+1)%6);editingNoteId=null;document.getElementById('noteTitle').value='';document.getElementById('noteBody').value='';document.getElementById('noteCategory').value='General';document.getElementById('notePin').checked=false;document.getElementById('saveNoteBtn').textContent='Save note';}
  function bindNotepad(){
    setPaper(0);
    get('papers').onclick=e=>{if(e.target.matches('button'))setPaper(Number(e.target.dataset.paper))};
    document.getElementById('saveNoteBtn').addEventListener('click',savePersonalNote);document.getElementById('clearNoteEditorBtn').addEventListener('click',clearNoteEditor);document.getElementById('noteSearch').addEventListener('input',renderNotes);
    document.getElementById('notesList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const notes=readNotes(),n=notes.find(x=>x.id===b.dataset.noteEdit||x.id===b.dataset.noteExport||x.id===b.dataset.noteDelete);if(!n)return;
      if(b.dataset.noteEdit){editingNoteId=n.id;setPaper(n.paper??0);document.getElementById('noteTitle').value=n.title;document.getElementById('noteBody').value=n.body;document.getElementById('noteCategory').value=n.category;document.getElementById('notePin').checked=n.pinned;document.getElementById('saveNoteBtn').textContent='Update note';document.getElementById('noteTitle').focus();}
      if(b.dataset.noteExport)downloadBlob(new Blob([`${n.title||'Note'}\nCategory: ${n.category}\nUpdated: ${new Date(n.updatedAt).toLocaleString()}\n\n${n.body}`],{type:'text/plain;charset=utf-8'}),`${(n.title||'smartime-note').replace(/[^a-z0-9-_]/gi,'_')}.txt`);
      if(b.dataset.noteDelete&&confirm('Delete this note?')){if(editingNoteId===n.id)clearNoteEditor();localStorage.setItem(NOTE_KEY,JSON.stringify(notes.filter(x=>x.id!==n.id)));renderNotes();}
    });renderNotes();
  }

  // Initialize Application
  function init() {
    loadInitialState();
    bindEvents();
    bindExtraFeatures();
    updateClock();
    renderTimetable({ triggerReminders: true });

    let lastRenderedMinute = getCurrentMinutesOfDay();
    window.setInterval(() => {
      updateClock();
      evaluateSmartReminders(true);

      const currentMin = getCurrentMinutesOfDay();
      const focusInsideGrid = el.timetableGrid.contains(document.activeElement);
      const modalOpen =
        !el.noteModal.classList.contains('hidden') ||
        !el.confirmModal.classList.contains('hidden');

      if (currentMin !== lastRenderedMinute && !focusInsideGrid && !modalOpen) {
        lastRenderedMinute = currentMin;
        renderTimetable();
      }
    }, 15000);
  }


  // SmarTime v2 tools: slot finder, workload analytics, calendar export and portable backup.
  function minuteValue(t){const [h,m]=t.split(':').map(Number);return h*60+m;}
  function timeLabel(m){return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
  function findAvailableSlots(){
    const day=document.getElementById('freeDay').value;
    const duration=Number(document.getElementById('freeDuration').value);
    const busy=classes.filter(c=>c.day===day).map(c=>[minuteValue(c.startTime),minuteValue(c.endTime)]).sort((a,b)=>a[0]-b[0]);
    const start=8*60,end=18*60,slots=[];let cursor=start;
    for(const [a,b] of busy){if(a-cursor>=duration)slots.push([cursor,a]);cursor=Math.max(cursor,b);}
    if(end-cursor>=duration)slots.push([cursor,end]);
    const results=document.getElementById('freeSlotResults');
    const suitable=slots.map(([a,b])=>[a,b]).filter(([a,b])=>b-a>=duration);
    results.innerHTML=suitable.length?`<strong>${suitable.length} available window(s) on ${day}:</strong><br>`+suitable.map(([a,b])=>`<span class="slot-chip">${timeLabel(a)} – ${timeLabel(b)}</span>`).join(''):`No ${duration}-minute slot found between 08:00 and 18:00. Try another day or duration.`;
  }
  function allWorkloadProfiles(){
    const profiles=profileStore();
    if(!profiles[currentProfile])profiles[currentProfile]={role:currentRole,classes:classes,dayNotes};
    else if(activeFaculty===currentProfile)profiles[currentProfile]={...profiles[currentProfile],role:currentRole,classes,dayNotes};
    return profiles;
  }
  function renderWorkloadAnalytics(){
    const profiles=allWorkloadProfiles();
    const rows=Object.entries(profiles).map(([name,p])=>{const mins=(p.classes||[]).reduce((sum,c)=>sum+Math.max(0,minuteValue(c.endTime)-minuteValue(c.startTime)),0);return {name,mins};}).sort((a,b)=>b.mins-a.mins);
    const total=rows.reduce((s,r)=>s+r.mins,0),max=Math.max(1,...rows.map(r=>r.mins));
    document.getElementById('workloadSummary').textContent=`${rows.length} profile(s) · ${Math.round(total/60*10)/10} combined faculty-hours per week`;
    document.getElementById('workloadChart').innerHTML=rows.length?rows.map(r=>`<div class="workload-row"><span title="${escapeHTML(r.name)}">${escapeHTML(r.name.length>16?r.name.slice(0,15)+'…':r.name)}</span><div class="workload-track"><div class="workload-fill" style="width:${r.mins/max*100}%"></div></div><strong>${(r.mins/60).toFixed(1)}h</strong></div>`).join(''):'No saved faculty profiles yet.';
  }
  function escapeICS(s){return String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
  function exportCalendar(){
    const dayNums={Sunday:0,Monday:1,Tuesday:2,Wednesday:3,Thursday:4,Friday:5,Saturday:6};
    const now=new Date(),monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(now.getDate()-((now.getDay()+6)%7));
    const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SmarTime//Academic Planner//EN','CALSCALE:GREGORIAN'];
    classes.forEach((c,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+dayNums[c.day]);const [sh,sm]=c.startTime.split(':').map(Number),[eh,em]=c.endTime.split(':').map(Number);const start=new Date(d);start.setHours(sh,sm,0,0);const end=new Date(d);end.setHours(eh,em,0,0);lines.push('BEGIN:VEVENT',`UID:smartime-${i}-${Date.now()}@local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(start)}`,`DTEND:${stamp(end)}`,'RRULE:FREQ=WEEKLY',`SUMMARY:${escapeICS(c.subject)}`,`DESCRIPTION:${escapeICS(c.note||'SmarTime class')}`,'END:VEVENT');});
    lines.push('END:VCALENDAR');downloadBlob(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}),'smartime-timetable.ics');showToast('Calendar file downloaded. Import it into your calendar app.');
  }
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function downloadBackup(){
    const data={app:'SmarTime',version:2,exportedAt:new Date().toISOString(),currentProfile,currentRole,profiles:profileStore(),classes,dayNotes,snapshots:snapshotStore()};
    downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'smartime-backup.json');showToast('Backup downloaded successfully.');
  }
  async function restoreBackup(file){
    try{const data=JSON.parse(await file.text());if(!data||data.app!=='SmarTime'||!Array.isArray(data.classes)||typeof data.profiles!=='object')throw new Error('Invalid backup');
      if(!confirm('Restore this backup? Existing timetable profiles and snapshots in this browser will be replaced.'))return;
      localStorage.setItem(EXTRA_KEYS.profiles,JSON.stringify(data.profiles||{}));localStorage.setItem(EXTRA_KEYS.snapshots,JSON.stringify(data.snapshots||{}));
      currentProfile=data.currentProfile||'My timetable';activeFaculty=currentProfile;currentRole=data.currentRole||'Faculty';classes=data.classes;dayNotes=data.dayNotes||{};
      localStorage.setItem(EXTRA_KEYS.currentProfile,currentProfile);saveCurrentProfileData();document.getElementById('facultyName').value=currentProfile;document.getElementById('facultyRole').value=currentRole;refreshFacultyOptions();renderTimetable();renderWorkloadAnalytics();showToast('Backup restored.');
    }catch(e){showToast('Could not restore: choose a valid SmarTime JSON backup.');}
  }
  function bindV2Tools(){
    document.getElementById('findSlotsBtn').addEventListener('click',findAvailableSlots);
    document.getElementById('exportCalendarBtn').addEventListener('click',exportCalendar);
    document.getElementById('backupBtn').addEventListener('click',downloadBackup);
    document.getElementById('restoreBackupInput').addEventListener('change',e=>{if(e.target.files[0])restoreBackup(e.target.files[0]);e.target.value='';});
    document.getElementById('freeDay').value=JS_DAY_TO_NAME[new Date().getDay()];
    renderWorkloadAnalytics();
    window.setInterval(renderWorkloadAnalytics, 10000);
  }

  if(localStorage.getItem('smartime_logged_out')){
    applyTheme(localStorage.getItem(EXTRA_KEYS.theme)||'light');
    document.querySelector('.app-shell').hidden=true;
    bindAccount();get('away').showModal();return;
  }
  init();
  bindV2Tools();
  // Browser-local academic planner. Calendar dates use local time.
  function startStudyTools(){
    const key='smartime_study_v1', dialog=get('study'), body=get('studyBody');
    const query=get('globalQuery'), editor=get('entry'), esc=escapeHTML;
    const types=['Exams','Assignments','Attendance'];
    const labels=['Exam','Assignment','Subject'];
    const shortcuts={'/':'Search','c':'Calendar','e':'Exams','a':'Assignments','t':'Attendance','?':'Shortcuts'};
    let items=readStorage(key,[]) || [], view='', selected=dateKey(), hits=[];
    const dayOf=d=>JS_DAY_TO_NAME[new Date(d+'T12:00').getDay()];
    const format=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
    const action=(text,cmd,style='')=>`<button class="${style}" data-cmd="${cmd}">${esc(text)}</button>`;
    const examMs=x=>new Date(x.date+'T'+x.time).getTime()-Date.now();
    function countdown(x){
      const seconds=Math.ceil(examMs(x)/1000);
      if(seconds<0)return 'Start time passed';
      return Math.floor(seconds/86400)+'d '+Math.floor(seconds/3600%24)+'h '+Math.floor(seconds/60%60)+'m '+seconds%60+'s';
    }
    function summary(){
      const exam=items.filter(x=>x.kind===0 && examMs(x)>=0).sort((a,b)=>examMs(a)-examMs(b))[0];
      const open=items.filter(x=>x.kind===1 && x.status!=='Completed');
      const late=open.filter(x=>x.date<dateKey()).length;
      get('studySummary').innerHTML=(exam?'<button data-view="Exams">Next exam · '+esc(exam.name)+' · <strong id="timerText"></strong></button>':'')+
        (open.length?'<button data-view="Assignments">'+open.length+' open assignments · '+late+' overdue</button>':'');
      if(exam)get('timerText').textContent=countdown(exam);
      return exam;
    }
    let upcoming=summary(), today=dateKey();
    function commit(next){
      try{localStorage.setItem(key,JSON.stringify(next))}
      catch{alert('Browser storage is full or unavailable. Changes could not be saved.');return false}
      items=next;upcoming=summary();render();return true;
    }
    function attendance(p,n){
      if(!n)return 'No classes recorded';
      const need=3*n-4*p;
      return (100*p/n).toFixed(1)+'% · '+p+'/'+n+' attended · '+(need>0?'Attend the next '+need+' to reach 75%':'Can miss '+Math.floor(-need/3)+' and stay at or above 75%');
    }
    function card(x){
      const i=items.indexOf(x);
      let info='', controls='';
      if(x.kind===0)info=format(x.date)+' · '+x.time+' · <strong data-clock="'+i+'">'+countdown(x)+'</strong>';
      if(x.kind===1){
        const late=x.status!=='Completed'&&x.date<dateKey();
        info='Due '+format(x.date)+' · '+esc(x.priority)+' priority · '+esc(x.status)+(late?' · <b class="late">Overdue</b>':'');
        controls=action(x.status==='Completed'?'Reopen':'Complete','done:'+i,'primaryAction');
      }
      if(x.kind===2){
        info=attendance(x.present,x.total)+'<progress aria-label="Attendance percentage" value="'+x.present+'" max="'+(x.total||1)+'"></progress>';
        controls=action('+ Present','present:'+i,'primaryAction')+action('+ Absent','absent:'+i);
      }
      return '<article class="studyCard"><strong>'+esc(x.name)+'</strong><small>'+info+'</small><div class="studyActions">'+controls+action('Edit','edit:'+i)+action('Delete','delete:'+i)+'</div></article>';
    }
    function calendar(){
      const date=new Date(selected+'T12:00'),y=date.getFullYear(),m=date.getMonth();
      const offset=(new Date(y,m,1).getDay()+6)%7;
      let grid=['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>'<b>'+d+'</b>').join('')+'<span></span>'.repeat(offset);
      for(let d=1;d<=new Date(y,m+1,0).getDate();d++){
        const iso=dateKey(new Date(y,m,d));
        const flags=[classes.some(c=>c.day===dayOf(iso)),... [0,1].map(k=>items.some(x=>x.kind===k&&x.date===iso))];
        const dots=flags.map((yes,i)=>yes?'<i style="background:'+['#9677db','#ec739c','#479e8b'][i]+'"></i>':'').join('');
        grid+=`<button data-cmd="day:${iso}" aria-label="${format(iso)}" aria-pressed="${iso===selected}" ${iso===dateKey()?'aria-current="date"':''}>${d}<span>${dots}</span></button>`;
      }
      const agenda=classes.filter(c=>c.day===dayOf(selected)).sort((a,b)=>a.startTime.localeCompare(b.startTime)).map(c=>'<div class="studyCard">'+esc(c.startTime+' – '+c.endTime+' · '+c.subject+' · '+(c.note||''))+'</div>').join('');
      const due=items.filter(x=>x.date===selected).map(card).join('');
      body.innerHTML='<div class="studyRow">'+action('‹ Prev','prev')+'<strong>'+date.toLocaleDateString('en-GB',{month:'long',year:'numeric'})+'</strong>'+action('Next ›','next')+action('Today','today')+'</div><div class="monthGrid">'+grid+'</div><small>🟣 Weekly class &nbsp; 🩷 Exam &nbsp; 🟢 Assignment</small><p><b>'+dayOf(selected)+', '+format(selected)+'</b></p><div class="studyActions">'+action('+ Exam','new:0')+action('+ Assignment','new:1')+'</div>'+(agenda+due||'<p>Nothing scheduled.</p>');
    }
    function search(){
      const q=query.value.trim().toLowerCase();
      hits=[
        ...classes.map(c=>['Class',c.subject,c.day+' '+c.startTime+' – '+c.endTime+' '+(c.note||''),()=>jump(c.day,c.subject)]),
        ...Object.entries(dayNotes).map(([d,n])=>['Day note',d,n,()=>jump(d,'')]),
        ...readNotes().map(n=>['Note',n.title||'Untitled',n.category+' '+n.body,()=>{
          dialog.close();get('noteSearch').closest('details').open=true;get('noteSearch').value=n.title||n.body;renderNotes();get('noteSearch').focus();
        }]),
        ...items.map(x=>[labels[x.kind],x.name,x.kind===2?attendance(x.present,x.total):x.date+' '+(x.time||x.status+' '+x.priority),()=>{openView(types[x.kind]);edit(x.kind,x)}])
      ].filter(h=>h.slice(0,3).join(' ').toLowerCase().includes(q));
      body.innerHTML='<p>'+hits.length+' results</p>'+hits.map(([type,name,detail],i)=>`<button class="hit" data-cmd="hit:${i}"><b>${type} · ${esc(name)}</b><small>${esc(detail.slice(0,140))}</small></button>`).join('');
    }
    function jump(day,subject){
      dialog.close();get('searchInput').value=subject;get('dayFilter').value=day;
      get('searchInput').dispatchEvent(new Event('input'));get('dayFilter').dispatchEvent(new Event('change'));
      get('timetableGrid').scrollIntoView();
    }
    function render(){
      if(view==='Calendar')return calendar();
      if(view==='Search')return search();
      if(view==='Shortcuts'){
        body.innerHTML='<p>Press a key outside a text field. Use Esc to close a panel.</p>'+Object.entries(shortcuts).map(([key,title])=>'<div class="keyline">'+title+'<kbd>'+key.toUpperCase()+'</kbd></div>').join('');return;
      }
      const kind=types.indexOf(view);
      const rows=items.filter(x=>x.kind===kind).sort((a,b)=>Number(a.status==='Completed')-Number(b.status==='Completed')||(kind===0?Number(examMs(a)<0)-Number(examMs(b)<0):0)||(a.date||a.name).localeCompare(b.date||b.name)||(a.time||'').localeCompare(b.time||''));
      body.innerHTML=action('+ Add '+labels[kind].toLowerCase(),'new:'+kind,'primaryAction')+(rows.map(card).join('')||'<p>No entries yet.</p>');
    }
    function openView(name){
      view=name;get('studyTitle').textContent=name==='Exams'?'Exam countdown':name;
      query.hidden=name!=='Search';query.value='';render();
      if(!dialog.open)dialog.showModal();
      dialog.scrollTop=0;if(!query.hidden)query.focus();
    }
    function edit(kind,old){
      get('entryTitle').textContent=(old?'Edit ':'Add ')+labels[kind].toLowerCase();
      get('entryLabel').textContent=labels[kind]+' name';
      get('entryError').textContent='';
      for(const [id,visible] of Object.entries({dateField:kind!==2,timeField:kind===0,priorityField:kind===1,statusField:kind===1,presentField:kind===2,totalField:kind===2})){
        get(id).hidden=!visible;get(id).querySelector('input,select').disabled=!visible;
      }
      const field=id=>get(id).value;
      get('entryName').value=old?.name||'';
      get('entryDate').value=old?.date||(view==='Calendar'?selected:dateKey());
      get('entryTime').value=old?.time||'09:00';
      get('priority').value=old?.priority||'Normal';get('taskStatus').value=old?.status||'To do';
      get('presentCount').value=old?.present||0;get('totalCount').value=old?.total||0;
      get('entryForm').onsubmit=e=>{
        e.preventDefault();
        const x={kind,name:field('entryName').trim()};
        if(kind!==2)x.date=field('entryDate');
        if(kind===0)x.time=field('entryTime');
        if(kind===1)Object.assign(x,{priority:field('priority'),status:field('taskStatus')});
        if(kind===2){
          x.present=+field('presentCount');x.total=+field('totalCount');
          if(x.present>x.total){get('entryError').textContent='Attended classes cannot exceed total classes.';return}
        }
        if(view==='Calendar')selected=x.date;
        if(commit(old?items.map(v=>v===old?x:v):[...items,x]))editor.close();
      };
      editor.showModal();
    }
    body.onclick=e=>{
      const button=e.target.closest('[data-cmd]');if(!button)return;
      const [cmd,arg]=button.dataset.cmd.split(':'),i=Number(arg),x=items[i];
      if(cmd==='hit')return hits[i][3]();
      if(cmd==='new')return edit(i);
      if(cmd==='edit')return edit(x.kind,x);
      if(cmd==='delete'){if(confirm('Delete '+x.name+'?'))commit(items.filter(v=>v!==x));return}
      if(cmd==='done')return commit(items.map(v=>v===x?{...x,status:x.status==='Completed'?'To do':'Completed'}:v));
      if(cmd==='present'||cmd==='absent')return commit(items.map(v=>v===x?{...x,total:x.total+1,present:x.present+Number(cmd==='present')}:v));
      if(cmd==='day')selected=arg;
      if(cmd==='today')selected=dateKey();
      if(cmd==='prev'||cmd==='next'){
        const d=new Date(selected+'T12:00');d.setDate(1);d.setMonth(d.getMonth()+(cmd==='prev'?-1:1));
        if(d.getFullYear()>=1000&&d.getFullYear()<=9999)selected=dateKey(d);
      }
      calendar();body.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    for(const id of ['studyNav','studySummary'])get(id).onclick=e=>{
      const b=e.target.closest('[data-view]');if(b)openView(b.dataset.view);
    };
    get('studyClose').onclick=()=>dialog.close();get('entryCancel').onclick=()=>editor.close();
    query.oninput=search;
    document.addEventListener('keydown',e=>{
      if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open],.modal-backdrop:not(.hidden)'))return;
      const name=shortcuts[e.key.toLowerCase()];if(name){e.preventDefault();openView(name)}
    });
    setInterval(()=>{
      if(dateKey()!==today||(upcoming&&examMs(upcoming)<0)){
        today=dateKey();upcoming=summary();if(dialog.open&&!editor.open)render();
      }
      if(upcoming)get('timerText').textContent=countdown(upcoming);
      if(dialog.open)body.querySelectorAll('[data-clock]').forEach(node=>node.textContent=countdown(items[node.dataset.clock]));
    },1000);
  }
  startStudyTools();
})();