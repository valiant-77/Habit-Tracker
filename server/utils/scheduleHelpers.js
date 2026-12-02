const mongoose = require('mongoose');
const Schedule = require('../models/Schedule');

async function getFirstSchedule(userId) {
    return Schedule.findOne({ user: userId }).sort({ order: 1, createdAt: 1 });
}

async function getOrCreateFirstSchedule(userId) {
    let schedule = await getFirstSchedule(userId);
    if (!schedule) {
        schedule = await Schedule.create({
            name: 'Daily',
            user: userId,
            order: 0,
        });
    }
    return schedule;
}

async function resolveOwnedSchedule(userId, scheduleId, { fallbackToFirst = false } = {}) {
    if (scheduleId) {
        if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
            const error = new Error('Invalid scheduleId');
            error.status = 400;
            throw error;
        }

        const schedule = await Schedule.findOne({ _id: scheduleId, user: userId });
        if (!schedule) {
            const error = new Error('Schedule not found');
            error.status = 404;
            throw error;
        }

        return schedule;
    }

    if (fallbackToFirst) {
        return getOrCreateFirstSchedule(userId);
    }

    const error = new Error('scheduleId is required');
    error.status = 400;
    throw error;
}

function sendRouteError(res, err, fallbackMessage) {
    if (err && err.status) {
        return res.status(err.status).json({ error: err.message });
    }
    console.error(fallbackMessage, err);
    return res.status(500).json({ error: fallbackMessage });
}

module.exports = {
    getFirstSchedule,
    getOrCreateFirstSchedule,
    resolveOwnedSchedule,
    sendRouteError,
};
