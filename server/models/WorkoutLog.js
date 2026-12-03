const mongoose = require('mongoose');

const workoutSetSchema = new mongoose.Schema({
    reps: { type: Number, required: true },
    weight: { type: Number, required: false },
}, { _id: false });

const workoutEntrySchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    sets: { type: [workoutSetSchema], default: [] },
    rounds: { type: Number, required: false },
    reps: { type: Number, required: false },
    weight: { type: Number, required: false },
});

const workoutLogSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    entries: { type: [workoutEntrySchema], default: [] },
});

workoutLogSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('WorkoutLog', workoutLogSchema);
