const User = require('../models/User');
const Task = require('../models/Task');
const Schedule = require('../models/Schedule');
const { getFirstSchedule } = require('./scheduleHelpers');

async function migrateSchedules() {
    const users = await User.find({});

    for (const user of users) {
        const scheduleCount = await Schedule.countDocuments({ user: user._id });
        if (scheduleCount === 0) {
            await Schedule.create({
                name: 'Daily',
                user: user._id,
                order: 0,
            });
        }

        const firstSchedule = await getFirstSchedule(user._id);
        if (!firstSchedule) {
            continue;
        }

        await Task.updateMany(
            {
                user: user._id,
                $or: [{ schedule: { $exists: false } }, { schedule: null }],
            },
            { $set: { schedule: firstSchedule._id } }
        );
    }
}

module.exports = { migrateSchedules };
