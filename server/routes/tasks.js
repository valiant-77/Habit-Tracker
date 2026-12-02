const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

function sortTasksByOrderThenTime(tasks) {
    const hasOrder = tasks.some((t) => typeof t.order === 'number');
    return tasks.sort((a, b) => {
        if (hasOrder) {
            const ao = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
            const bo = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
            if (ao !== bo) return ao - bo;
        }
        return (a.time || '').localeCompare(b.time || '');
    });
}

async function reorderUserTasks(req, res) {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds)) {
        return res.status(400).json({ error: 'orderedIds must be an array of task ids' });
    }

    try {
        const ids = [...new Set(orderedIds.map((id) => String(id || '')).filter(Boolean))];

        for (let index = 0; index < ids.length; index++) {
            const id = ids[index];
            if (!mongoose.Types.ObjectId.isValid(id)) continue;
            await Task.updateOne(
                { _id: id, user: req.user._id },
                { $set: { order: index } }
            );
        }

        res.json({ message: 'Task order updated' });
    } catch (err) {
        console.error('Error updating task order:', err);
        res.status(500).json({ error: 'Failed to update task order' });
    }
}

router.get('/', authenticate, async (req, res) => {
    try {
        const tasks = await Task.find({ user: req.user._id });
        res.json(sortTasksByOrderThenTime(tasks));
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch tasks' });
    }
});

router.post('/reorder', authenticate, reorderUserTasks);
router.patch('/reorder', authenticate, reorderUserTasks);

router.post('/', authenticate, async (req, res) => {
    const { name, time, endTime } = req.body;

    if (!name || !time) {
        return res.status(400).json({ error: 'Task name and time are required' });
    }

    try {
        const taskData = {
            name,
            time,
            user: req.user._id,
        };

        if (endTime) {
            taskData.endTime = endTime;
        }

        const existing = await Task.find({ user: req.user._id });
        const hasOrder = existing.some((t) => typeof t.order === 'number');
        if (hasOrder) {
            const maxOrder = Math.max(...existing.map((t) => (typeof t.order === 'number' ? t.order : -1)));
            taskData.order = maxOrder + 1;
        }

        const newTask = new Task(taskData);
        await newTask.save();
        res.status(201).json(newTask);
    } catch (err) {
        res.status(500).json({ error: 'Failed to save task' });
    }
});

router.put('/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const { name, time, endTime, order } = req.body;

    if (!name || !time) {
        return res.status(400).json({ error: 'Task name and time are required' });
    }

    try {
        const setFields = { name, time };
        if (typeof order === 'number') {
            setFields.order = order;
        }
        if (endTime) {
            setFields.endTime = endTime;
        }

        const updateData = { $set: setFields };
        if (!endTime) {
            updateData.$unset = { endTime: '' };
        }

        const updatedTask = await Task.findOneAndUpdate(
            { _id: id, user: req.user._id },
            updateData,
            { new: true }
        );

        if (!updatedTask) {
            return res.status(404).json({ error: 'Task not found' });
        }

        res.json(updatedTask);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update task' });
    }
});

router.delete('/:id', authenticate, async (req, res) => {
    const { id } = req.params;

    try {
        const deletedTask = await Task.findOneAndDelete({ _id: id, user: req.user._id });

        if (!deletedTask) {
            return res.status(404).json({ error: 'Task not found' });
        }

        res.json({ message: 'Task deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete task' });
    }
});

router.delete('/', authenticate, async (req, res) => {
    try {
        await Task.deleteMany({ user: req.user._id });
        res.json({ message: 'All tasks deleted successfully. Schedule has been reset.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete all tasks' });
    }
});

function isFutureDateKey(date) {
    const parts = String(date || '').split('-');
    if (parts.length !== 3) return true;
    const day = Number(parts[0]);
    const month = Number(parts[1]);
    const year = Number(parts[2]);
    if (!day || !month || !year) return true;
    const selected = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selected.setHours(0, 0, 0, 0);
    return selected > today;
}

router.patch('/:id/complete', authenticate, async (req, res) => {
    const { id } = req.params;
    const { completed, date } = req.body;

    if (!date) {
        return res.status(400).json({ error: 'Date is required' });
    }

    if (isFutureDateKey(date)) {
        return res.status(400).json({ error: 'Cannot complete tasks for a future date' });
    }

    try {
        const task = await Task.findOne({ _id: id, user: req.user._id });

        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        task.completed.set(date, completed);
        await task.save();

        res.json(task);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update task completion status' });
    }
});

module.exports = router;
