const express = require('express');
const mongoose = require('mongoose');
const GymExercise = require('../models/GymExercise');
const WorkoutLog = require('../models/WorkoutLog');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const DATE_KEY_RE = /^(\d{2})-(\d{2})-(\d{4})$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function toDateKey(year, month, day) {
    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

function isValidCalendarDate(year, month, day) {
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isValidDateKey(date) {
    const match = String(date || '').match(DATE_KEY_RE);
    if (!match) return false;
    return isValidCalendarDate(Number(match[3]), Number(match[2]), Number(match[1]));
}

function isFutureDateKey(date) {
    const parsed = parseDateInput(date);
    if (!parsed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    parsed.setHours(0, 0, 0, 0);
    return parsed > today;
}

function parseDateInput(value) {
    const raw = String(value || '').trim();
    const dmy = raw.match(DATE_KEY_RE);
    if (dmy) {
        const day = Number(dmy[1]);
        const month = Number(dmy[2]);
        const year = Number(dmy[3]);
        if (!isValidCalendarDate(year, month, day)) return null;
        return new Date(year, month - 1, day);
    }

    const iso = raw.match(ISO_DATE_RE);
    if (iso) {
        const year = Number(iso[1]);
        const month = Number(iso[2]);
        const day = Number(iso[3]);
        if (!isValidCalendarDate(year, month, day)) return null;
        return new Date(year, month - 1, day);
    }

    return null;
}

function dateKeysInRange(start, end) {
    const keys = [];
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());

    while (cursor <= last) {
        keys.push(toDateKey(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()));
        cursor.setDate(cursor.getDate() + 1);
    }

    return keys;
}

function sortableDateKey(dateKey) {
    const match = String(dateKey || '').match(DATE_KEY_RE);
    if (!match) return dateKey;
    return `${match[3]}-${match[2]}-${match[1]}`;
}

function normalizeName(name) {
    return String(name || '').trim();
}

function toOptionalNumber(value) {
    if (value === undefined || value === null || value === '') return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
}

function entryToPlain(entry) {
    if (!entry) return {};
    return typeof entry.toObject === 'function' ? entry.toObject() : entry;
}

function sanitizeSets(sets) {
    if (!Array.isArray(sets)) return [];

    return sets.reduce((valid, set) => {
        const reps = Number(set && set.reps);
        if (!Number.isFinite(reps) || reps <= 0) {
            return valid;
        }

        const sanitized = { reps };
        const weight = toOptionalNumber(set && set.weight);
        if (weight !== undefined) sanitized.weight = weight;
        valid.push(sanitized);
        return valid;
    }, []);
}

function legacySetsFromEntry(entry) {
    const reps = Number(entry && entry.reps);
    if (!Number.isFinite(reps) || reps <= 0) return [];

    const set = { reps };
    const weight = toOptionalNumber(entry && entry.weight);
    if (weight !== undefined) set.weight = weight;

    const rounds = Number(entry && entry.rounds);
    const count = Number.isFinite(rounds) && rounds > 1 ? Math.floor(rounds) : 1;
    return Array.from({ length: count }, () => Object.assign({}, set));
}

function readSetsFromEntry(entry) {
    const raw = entryToPlain(entry);
    const fromSets = sanitizeSets(raw.sets);
    if (fromSets.length > 0) return fromSets;
    if (!Array.isArray(raw.sets) || raw.sets.length === 0) {
        return legacySetsFromEntry(raw);
    }
    return [];
}

function sanitizeEntries(entries) {
    if (!Array.isArray(entries)) return [];

    return entries.reduce((valid, entry) => {
        const name = normalizeName(entry && entry.name);
        const sets = readSetsFromEntry(entry);
        if (!name || sets.length === 0) {
            return valid;
        }
        valid.push({ name, sets });
        return valid;
    }, []);
}

function normalizeLogEntries(entries) {
    return (entries || []).map((entry) => {
        const raw = entryToPlain(entry);
        return {
            name: normalizeName(raw.name),
            sets: readSetsFromEntry(raw),
        };
    }).filter((entry) => entry.name);
}

function entryVolume(entry) {
    return readSetsFromEntry(entry).reduce((sum, set) => {
        return sum + (Number(set.reps) * (Number(set.weight) || 1));
    }, 0);
}

function logVolume(entries) {
    return (entries || []).reduce((sum, entry) => sum + entryVolume(entry), 0);
}

function withNormalizedEntries(log) {
    const doc = typeof log.toObject === 'function' ? log.toObject() : log;
    const entries = normalizeLogEntries(doc.entries);
    return {
        ...doc,
        entries,
        volume: logVolume(entries),
    };
}

function withVolume(log) {
    return withNormalizedEntries(log);
}

async function reorderExercises(req, res) {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds)) {
        return res.status(400).json({ error: 'orderedIds must be an array of exercise ids' });
    }

    try {
        const ids = [...new Set(orderedIds.map((id) => String(id || '')).filter(Boolean))];

        for (let index = 0; index < ids.length; index++) {
            const id = ids[index];
            if (!mongoose.Types.ObjectId.isValid(id)) continue;
            await GymExercise.updateOne(
                { _id: id, user: req.user._id },
                { $set: { order: index } }
            );
        }

        res.json({ message: 'Exercise order updated' });
    } catch (err) {
        console.error('Error updating exercise order:', err);
        res.status(500).json({ error: 'Failed to update exercise order' });
    }
}

router.get('/exercises', authenticate, async (req, res) => {
    try {
        const exercises = await GymExercise.find({ user: req.user._id }).sort({ order: 1, _id: 1 });
        res.json(exercises);
    } catch (err) {
        console.error('Error fetching gym exercises:', err);
        res.status(500).json({ error: 'Failed to fetch exercises' });
    }
});

router.post('/exercises', authenticate, async (req, res) => {
    const name = normalizeName(req.body.name);

    if (!name) {
        return res.status(400).json({ error: 'Exercise name is required' });
    }

    try {
        const existing = await GymExercise.find({ user: req.user._id });
        const maxOrder = existing.reduce((max, exercise) => {
            const order = typeof exercise.order === 'number' ? exercise.order : -1;
            return order > max ? order : max;
        }, -1);

        const exercise = new GymExercise({
            name,
            user: req.user._id,
            order: maxOrder + 1,
        });

        await exercise.save();
        res.status(201).json(exercise);
    } catch (err) {
        console.error('Error creating gym exercise:', err);
        res.status(500).json({ error: 'Failed to create exercise' });
    }
});

router.post('/exercises/reorder', authenticate, reorderExercises);
router.patch('/exercises/reorder', authenticate, reorderExercises);

router.put('/exercises/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const name = normalizeName(req.body.name);

    if (!name) {
        return res.status(400).json({ error: 'Exercise name is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid exercise id' });
    }

    try {
        const exercise = await GymExercise.findOneAndUpdate(
            { _id: id, user: req.user._id },
            { $set: { name } },
            { new: true }
        );

        if (!exercise) {
            return res.status(404).json({ error: 'Exercise not found' });
        }

        res.json(exercise);
    } catch (err) {
        console.error('Error updating gym exercise:', err);
        res.status(500).json({ error: 'Failed to update exercise' });
    }
});

router.delete('/exercises/:id', authenticate, async (req, res) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid exercise id' });
    }

    try {
        const exercise = await GymExercise.findOneAndDelete({ _id: id, user: req.user._id });

        if (!exercise) {
            return res.status(404).json({ error: 'Exercise not found' });
        }

        res.json({ message: 'Exercise deleted successfully' });
    } catch (err) {
        console.error('Error deleting gym exercise:', err);
        res.status(500).json({ error: 'Failed to delete exercise' });
    }
});

router.get('/logs', authenticate, async (req, res) => {
    const { date, startDate, endDate } = req.query;

    try {
        if (date) {
            if (!isValidDateKey(date)) {
                return res.status(400).json({ error: 'date must be DD-MM-YYYY' });
            }

            const log = await WorkoutLog.findOne({ user: req.user._id, date });
            if (!log) {
                return res.json({ entries: [] });
            }

            return res.json(withNormalizedEntries(log));
        }

        if (!startDate || !endDate) {
            return res.status(400).json({ error: 'date or startDate and endDate are required' });
        }

        const start = parseDateInput(startDate);
        const end = parseDateInput(endDate);

        if (!start || !end) {
            return res.status(400).json({ error: 'startDate and endDate must be valid dates' });
        }

        if (start > end) {
            return res.status(400).json({ error: 'startDate must be on or before endDate' });
        }

        const dates = dateKeysInRange(start, end);
        const logs = await WorkoutLog.find({
            user: req.user._id,
            date: { $in: dates },
        });

        const sorted = logs
            .map(withVolume)
            .sort((a, b) => sortableDateKey(a.date).localeCompare(sortableDateKey(b.date)));

        res.json(sorted);
    } catch (err) {
        console.error('Error fetching workout logs:', err);
        res.status(500).json({ error: 'Failed to fetch workout logs' });
    }
});

router.put('/logs', authenticate, async (req, res) => {
    const date = String(req.body.date || '').trim();
    const entries = sanitizeEntries(req.body.entries);

    if (!isValidDateKey(date)) {
        return res.status(400).json({ error: 'date must be DD-MM-YYYY' });
    }

    if (isFutureDateKey(date)) {
        return res.status(400).json({ error: 'Workouts can only be logged on or before today' });
    }

    if (entries.length === 0) {
        return res.status(400).json({ error: 'At least one valid entry (name and a set with reps) is required' });
    }

    try {
        const log = await WorkoutLog.findOneAndUpdate(
            { user: req.user._id, date },
            { $set: { user: req.user._id, date, entries } },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );

        res.json(withNormalizedEntries(log));
    } catch (err) {
        console.error('Error saving workout log:', err);
        res.status(500).json({ error: 'Failed to save workout log' });
    }
});

router.delete('/logs', authenticate, async (req, res) => {
    const date = String(req.query.date || '').trim();

    if (isFutureDateKey(date)) {
        return res.status(400).json({ error: 'Workouts can only be logged on or before today' });
    }

    if (!isValidDateKey(date)) {
        return res.status(400).json({ error: 'date must be DD-MM-YYYY' });
    }

    try {
        const deleted = await WorkoutLog.findOneAndDelete({ user: req.user._id, date });

        if (!deleted) {
            return res.status(404).json({ error: 'Workout log not found' });
        }

        res.json({ message: 'Workout log deleted successfully' });
    } catch (err) {
        console.error('Error deleting workout log:', err);
        res.status(500).json({ error: 'Failed to delete workout log' });
    }
});

module.exports = router;
