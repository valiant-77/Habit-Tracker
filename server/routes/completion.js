const express = require('express');
const Task = require('../models/Task');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start date and end date are required' });
    }

    try {
        const tasks = await Task.find({ user: req.user._id });
        const completionRates = {};

        const start = new Date(startDate);
        const end = new Date(endDate);

        for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
            const dateKey = `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;

            let completedCount = 0;
            const totalTasks = tasks.length;

            if (totalTasks === 0) {
                completionRates[dateKey] = 0;
                continue;
            }

            tasks.forEach((task) => {
                if (task.completed && task.completed.get(dateKey)) {
                    completedCount++;
                }
            });

            completionRates[dateKey] = (completedCount / totalTasks) * 100;
        }

        res.json(completionRates);
    } catch (err) {
        console.error('Error fetching completion rates:', err);
        res.status(500).json({ error: 'Failed to fetch completion rates' });
    }
});

module.exports = router;
