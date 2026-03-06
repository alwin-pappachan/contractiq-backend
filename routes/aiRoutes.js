const express = require('express');
const { protect } = require('../middleware/auth');
const { predictCost, detectAnomaly, getAIInsights } = require('../controllers/aiController');
const { predictCostRules, detectAnomalyRules } = require('../middleware/validators');

const router = express.Router();

router.use(protect);

router.post('/predict-cost', predictCostRules, predictCost);
router.post('/detect-anomaly', detectAnomalyRules, detectAnomaly);
router.get('/insights', getAIInsights);

module.exports = router;
