const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    name: { type: String, required: true },
    time: { type: String, required: true },
    endTime: { type: String, required: false },
    order: { type: Number, required: false },
    completed: { type: Map, of: Boolean, default: {} },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule' },
});

module.exports = mongoose.model('Task', taskSchema);
