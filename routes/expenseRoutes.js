const express = require('express');
const router = express.Router();
const { getExpenses, createExpense, deleteExpense } = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');
const { createExpenseRules, expenseQueryRules, expenseIdParamRules } = require('../middleware/validators');

router.use(protect);

router.route('/')
    .get(expenseQueryRules, getExpenses)
    .post(createExpenseRules, createExpense);

router.route('/:id')
    .delete(expenseIdParamRules, deleteExpense);

module.exports = router;
