const AIInsight = require('../models/AIInsight');
const { spawn } = require('child_process');
const path = require('path');

const DEFAULT_ML_API_BASE_URL = 'http://127.0.0.1:8000';

const getMLApiBaseUrl = () =>
    (process.env.ML_API_BASE_URL || DEFAULT_ML_API_BASE_URL).replace(/\/+$/, '');

const callMLApi = async (path, payload) => {
    const url = `${getMLApiBaseUrl()}${path}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        let data = {};
        try {
            data = await response.json();
        } catch (_) {
            data = {};
        }

        if (!response.ok) {
            const message = data?.message || data?.error || `ML service error (${response.status})`;
            throw new Error(message);
        }

        return data;
    } finally {
        clearTimeout(timeout);
    }
};

const callLocalPythonModel = (mode, payload) =>
    new Promise((resolve, reject) => {
        const scriptPath = path.resolve(__dirname, '..', 'scripts', 'ml_bridge.py');
        const pythonCommand = process.env.PYTHON_BIN || 'python';
        const child = spawn(pythonCommand, [scriptPath, mode], { cwd: path.resolve(__dirname, '..') });

        let stdout = '';
        let stderr = '';

        child.stdout.on('data', (chunk) => {
            stdout += chunk.toString();
        });

        child.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
        });

        child.on('error', (err) => reject(new Error(`Failed to start Python bridge: ${err.message}`)));

        child.on('close', (code) => {
            if (code !== 0) {
                return reject(new Error(stderr || stdout || 'Python ML bridge failed'));
            }

            try {
                const parsed = JSON.parse(stdout);
                if (parsed?.error) {
                    return reject(new Error(parsed.error));
                }
                return resolve(parsed);
            } catch (err) {
                return reject(new Error(`Invalid ML bridge output: ${stdout || err.message}`));
            }
        });

        child.stdin.write(JSON.stringify(payload || {}));
        child.stdin.end();
    });

const normalizeCostPrediction = (raw) => {
    const value = raw?.predicted_cost ?? raw?.predictedCost ?? raw?.cost ?? raw?.prediction ?? raw;
    const predictedCost = Number(value);

    if (!Number.isFinite(predictedCost)) {
        throw new Error('ML service did not return a numeric cost prediction');
    }

    return Number(predictedCost.toFixed(2));
};

const normalizeAnomaly = (raw) => {
    const rawStatus = String(
        raw?.status ?? raw?.label ?? raw?.result ?? raw?.anomaly_status ?? raw?.prediction ?? ''
    ).toLowerCase();

    const isAbnormal = rawStatus.includes('abnormal') || rawStatus.includes('anomaly') || rawStatus === '-1';
    const status = isAbnormal ? 'Abnormal Expense' : 'Normal Expense';

    const rawScore = raw?.anomaly_score ?? raw?.anomalyScore ?? raw?.score ?? raw?.confidence ?? null;
    const anomalyScore = rawScore === null || rawScore === undefined ? null : Number(rawScore);

    return {
        status,
        isAbnormal,
        anomalyScore: Number.isFinite(anomalyScore) ? Number(anomalyScore.toFixed(4)) : null
    };
};

const logInsight = async ({ userId, insightType, input, output }) => {
    await AIInsight.create({ userId, insightType, input, output });
};

exports.predictCost = async (req, res) => {
    try {
        const payload = req.body || {};
        let mlResponse;

        try {
            mlResponse = await callMLApi('/predict-cost', payload);
        } catch (_) {
            mlResponse = await callLocalPythonModel('predict-cost', payload);
        }

        const predictedCost = normalizeCostPrediction(mlResponse);

        await logInsight({
            userId: req.user.id,
            insightType: 'cost_prediction',
            input: payload,
            output: { predictedCost }
        });

        return res.json({
            predictedCost,
            explanation: 'Generated using historical contractor data.',
            source: 'ml-service'
        });
    } catch (err) {
        return res.status(502).json({ message: err.message || 'Failed to fetch cost prediction from ML service' });
    }
};

exports.detectAnomaly = async (req, res) => {
    try {
        const payload = req.body || {};
        let mlResponse;

        try {
            mlResponse = await callMLApi('/detect-anomaly', payload);
        } catch (_) {
            mlResponse = await callLocalPythonModel('detect-anomaly', payload);
        }

        const normalized = normalizeAnomaly(mlResponse);

        await logInsight({
            userId: req.user.id,
            insightType: 'expense_anomaly',
            input: payload,
            output: normalized
        });

        return res.json({
            ...normalized,
            source: 'ml-service'
        });
    } catch (err) {
        return res.status(502).json({ message: err.message || 'Failed to fetch anomaly result from ML service' });
    }
};

exports.getAIInsights = async (req, res) => {
    try {
        const [recentPredictions, recentAnomalyChecks] = await Promise.all([
            AIInsight.find({ userId: req.user.id, insightType: 'cost_prediction' })
                .sort({ createdAt: -1 })
                .limit(8),
            AIInsight.find({ userId: req.user.id, insightType: 'expense_anomaly' })
                .sort({ createdAt: -1 })
                .limit(20)
        ]);

        const abnormalExpenses = recentAnomalyChecks
            .filter((item) => item.output?.isAbnormal)
            .slice(0, 8)
            .map((item) => ({
                id: item._id,
                createdAt: item.createdAt,
                input: item.input,
                output: item.output
            }));

        return res.json({
            recentPredictions: recentPredictions.map((item) => ({
                id: item._id,
                createdAt: item.createdAt,
                input: item.input,
                output: item.output
            })),
            abnormalExpenses,
            totals: {
                predictions: recentPredictions.length,
                anomalyChecks: recentAnomalyChecks.length,
                abnormalCount: abnormalExpenses.length
            }
        });
    } catch (err) {
        return res.status(500).json({ message: 'Failed to load AI insights', error: err.message });
    }
};
