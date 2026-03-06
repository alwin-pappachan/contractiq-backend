const express = require('express');
const router = express.Router();
const { getLabours, createLabour } = require('../controllers/labourController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.route('/').get(getLabours).post(createLabour);
module.exports = router;
