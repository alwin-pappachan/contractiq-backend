const express = require('express');
const router = express.Router();
const { sendReport } = require('../controllers/reportController');
const { protect } = require('../middleware/auth');
const { sendReportRules } = require('../middleware/validators');

router.post('/send', protect, sendReportRules, sendReport);

module.exports = router;
