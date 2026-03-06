const express = require('express');
const router = express.Router();
const { getMachines, createMachine } = require('../controllers/machineController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.route('/').get(getMachines).post(createMachine);
module.exports = router;
