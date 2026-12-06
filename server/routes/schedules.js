const express = require('express');
const Schedule = require('../models/Schedule');
const Task = require('../models/Task');
const { authenticate } = require('../middleware/auth');
const { getOrCreateFirstSchedule } = require('../utils/scheduleHelpers');

const router = express.Router();
const MAX_SCHEDULES = 10;

function normalizeName(name) {
    return String(name || '').trim();
}

function namesMatch(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

router.get('/', authenticate, async (req, res) => {
    try {
        await getOrCreateFirstSchedule(req.user._id);
        const schedules = await Schedule.find({ user: req.user._id }).sort({ order: 1, createdAt: 1 });
        res.json(schedules);
    } catch (err) {
        console.error('Error fetching schedules:', err);
        res.status(500).json({ error: 'Failed to fetch schedules' });
    }
});

router.post('/', authenticate, async (req, res) => {
    const name = normalizeName(req.body.name);

    if (!name) {
        return res.status(400).json({ error: 'Schedule name is required' });
    }

    try {
        const existing = await Schedule.find({ user: req.user._id });

        if (existing.length >= MAX_SCHEDULES) {
            return res.status(400).json({ error: 'Maximum of 10 schedules allowed' });
        }

        if (existing.some((schedule) => namesMatch(schedule.name, name))) {
            return res.status(400).json({ error: 'A schedule with that name already exists' });
        }

        const maxOrder = existing.reduce((max, schedule) => {
            const order = typeof schedule.order === 'number' ? schedule.order : -1;
            return order > max ? order : max;
        }, -1);

        const newSchedule = new Schedule({
            name,
            user: req.user._id,
            order: maxOrder + 1,
        });

        await newSchedule.save();
        res.status(201).json(newSchedule);
    } catch (err) {
        console.error('Error creating schedule:', err);
        res.status(500).json({ error: 'Failed to create schedule' });
    }
});

router.put('/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const name = normalizeName(req.body.name);

    if (!name) {
        return res.status(400).json({ error: 'Schedule name is required' });
    }

    try {
        const schedule = await Schedule.findOne({ _id: id, user: req.user._id });
        if (!schedule) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        const existing = await Schedule.find({ user: req.user._id });
        const duplicate = existing.some(
            (item) => String(item._id) !== String(schedule._id) && namesMatch(item.name, name)
        );
        if (duplicate) {
            return res.status(400).json({ error: 'A schedule with that name already exists' });
        }

        schedule.name = name;
        await schedule.save();
        res.json(schedule);
    } catch (err) {
        console.error('Error renaming schedule:', err);
        res.status(500).json({ error: 'Failed to update schedule' });
    }
});

router.delete('/:id', authenticate, async (req, res) => {
    const { id } = req.params;

    try {
        const schedule = await Schedule.findOne({ _id: id, user: req.user._id });
        if (!schedule) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        const count = await Schedule.countDocuments({ user: req.user._id });
        if (count <= 1) {
            return res.status(400).json({ error: 'Cannot delete the last remaining schedule' });
        }

        await Task.deleteMany({ user: req.user._id, schedule: schedule._id });
        await Schedule.deleteOne({ _id: schedule._id, user: req.user._id });

        res.json({ message: 'Schedule deleted successfully' });
    } catch (err) {
        console.error('Error deleting schedule:', err);
        res.status(500).json({ error: 'Failed to delete schedule' });
    }
});

module.exports = router;
