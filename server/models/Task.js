const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    name: { type: String, required: true },
    caption: { type: String, required: false },
    time: { type: String, required: false },
    endTime: { type: String, required: false },
    order: { type: Number, required: false },
    completed: { type: Map, of: Boolean, default: {} },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule' },
});

module.exports = mongoose.model('Task', taskSchema);
