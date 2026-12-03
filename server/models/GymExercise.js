const mongoose = require('mongoose');

const gymExerciseSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    order: { type: Number, required: false, default: 0 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
});

module.exports = mongoose.model('GymExercise', gymExerciseSchema);
