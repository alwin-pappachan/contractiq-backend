const mongoose = require('mongoose');

const machineSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    usageHours: { type: Number, default: 0 },
    fuelCost: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Machine', machineSchema);
