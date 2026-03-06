const express = require('express');
const router = express.Router();
const { getMaterials, createMaterial } = require('../controllers/materialController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.route('/').get(getMaterials).post(createMaterial);
module.exports = router;
