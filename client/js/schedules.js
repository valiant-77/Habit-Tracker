const ACTIVE_SCHEDULE_STORAGE_KEY = 'activeScheduleId';
const MAX_SCHEDULES = 10;

function getActiveScheduleId() {
    try {
        return localStorage.getItem(ACTIVE_SCHEDULE_STORAGE_KEY);
    } catch (err) {
        return null;
    }
}

function setActiveScheduleId(id) {
    try {
        if (id) {
            localStorage.setItem(ACTIVE_SCHEDULE_STORAGE_KEY, String(id));
        } else {
            localStorage.removeItem(ACTIVE_SCHEDULE_STORAGE_KEY);
        }
    } catch (err) {}
}

function resolveActiveSchedule(schedules, preferredId) {
    if (!Array.isArray(schedules) || schedules.length === 0) {
        setActiveScheduleId(null);
        return null;
    }

    const wanted = preferredId || getActiveScheduleId();
    const match = wanted && schedules.find((schedule) => String(schedule._id) === String(wanted));
    const active = match || schedules[0];
    setActiveScheduleId(active._id);
    return active;
}

async function loadUserSchedules() {
    const response = await api('/api/schedules');
    if (!response.ok) {
        throw new Error('Failed to fetch schedules');
    }
    return response.json();
}

function withScheduleId(url, scheduleId) {
    const id = scheduleId || getActiveScheduleId();
    if (!id) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'scheduleId=' + encodeURIComponent(id);
}

function fillScheduleSelect(selectEl, schedules, selectedId) {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    (schedules || []).forEach((schedule) => {
        const option = document.createElement('option');
        option.value = String(schedule._id);
        option.textContent = schedule.name;
        selectEl.appendChild(option);
    });
    const id = selectedId ? String(selectedId) : '';
    if (id && Array.prototype.some.call(selectEl.options, function (opt) { return opt.value === id; })) {
        selectEl.value = id;
    }
}

window.ACTIVE_SCHEDULE_STORAGE_KEY = ACTIVE_SCHEDULE_STORAGE_KEY;
window.MAX_SCHEDULES = MAX_SCHEDULES;
window.getActiveScheduleId = getActiveScheduleId;
window.setActiveScheduleId = setActiveScheduleId;
window.resolveActiveSchedule = resolveActiveSchedule;
window.loadUserSchedules = loadUserSchedules;
window.withScheduleId = withScheduleId;
window.fillScheduleSelect = fillScheduleSelect;
