const mongoose = require('mongoose');

const aiInsightSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        insightType: { type: String, enum: ['cost_prediction', 'expense_anomaly'], required: true },
        input: { type: Object, required: true },
        output: { type: Object, required: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('AIInsight', aiInsightSchema);
