const mongoose = require('mongoose');

const labourSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true },
    wagePerDay: { type: Number, required: true },
    attendanceDays: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Labour', labourSchema);
