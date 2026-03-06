const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    location: { type: String, required: true },
    startDate: { type: Date, required: true },
    duration: { type: Number, required: true }, // in days
    contractAmount: { type: Number, required: true },
    status: { type: String, enum: ['planned', 'ongoing', 'completed'], default: 'planned' }
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);
