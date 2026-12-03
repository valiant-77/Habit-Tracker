const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const scheduleRoutes = require('./routes/schedules');
const taskRoutes = require('./routes/tasks');
const completionRoutes = require('./routes/completion');
const gymRoutes = require('./routes/gym');
const { migrateSchedules } = require('./utils/migrateSchedules');
const { requireAppPage } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT;
const MONGODB_URI = process.env.MONGODB_URI;

async function connectToMongoDB() {
    const retries = 10;
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            await mongoose.connect(MONGODB_URI);
            console.log('Connected to MongoDB');
            return;
        } catch (err) {
            console.error(`MongoDB connect attempt ${attempt}/${retries} failed:`, err.message);
            if (attempt === retries) {
                console.error('Failed to connect to MongoDB after retries');
                return;
            }
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
    }
}

app.use(express.json());

['dashboard', 'schedule', 'calendar', 'progress'].forEach((page) => {
    app.get(`/Dashboard/${page}.html`, (req, res) => {
        res.redirect(`/app/${page}.html`);
    });
});

app.use(requireAppPage);
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api', authRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/completion-rates', completionRoutes);
app.use('/api/gym', gymRoutes);

async function start() {
    await connectToMongoDB();
    if (mongoose.connection.readyState === 1) {
        try {
            await migrateSchedules();
            console.log('Schedule migration complete');
        } catch (err) {
            console.error('Schedule migration failed:', err);
        }
    }

    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

start();
