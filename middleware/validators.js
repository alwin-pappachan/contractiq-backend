const { body, param, query, validationResult } = require('express-validator');

const validate = (req, res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    return res.status(400).json({
        message: 'Validation failed',
        errors: result.array().map((item) => ({
            field: item.path,
            message: item.msg
        }))
    });
};

const projectPayloadRules = [
    body('name').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Invalid project name'),
    body('type').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Invalid project type'),
    body('location').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Invalid location'),
    body('startDate').isISO8601().withMessage('Invalid startDate'),
    body('duration').isInt({ min: 1, max: 3650 }).withMessage('Duration must be 1-3650 days'),
    body('contractAmount').isFloat({ min: 0 }).withMessage('Contract amount must be >= 0'),
    body('status').optional().isIn(['planned', 'ongoing', 'completed']).withMessage('Invalid status')
];

const createProjectRules = [...projectPayloadRules, validate];

const updateProjectRules = [
    param('id').isMongoId().withMessage('Invalid project id'),
    body().custom((value) => value && Object.keys(value).length > 0).withMessage('Update payload is required'),
    body('name').optional().isString().trim().isLength({ min: 2, max: 120 }),
    body('type').optional().isString().trim().isLength({ min: 2, max: 60 }),
    body('location').optional().isString().trim().isLength({ min: 2, max: 120 }),
    body('startDate').optional().isISO8601(),
    body('duration').optional().isInt({ min: 1, max: 3650 }),
    body('contractAmount').optional().isFloat({ min: 0 }),
    body('status').optional().isIn(['planned', 'ongoing', 'completed']),
    validate
];

const projectIdParamRules = [param('id').isMongoId().withMessage('Invalid project id'), validate];

const createExpenseRules = [
    body('projectId').isMongoId().withMessage('Invalid projectId'),
    body('date').optional().isISO8601().withMessage('Invalid date'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be >= 0'),
    body('category').isIn(['labour', 'fuel', 'material', 'machine', 'miscellaneous']).withMessage('Invalid category'),
    body('notes').optional().isString().trim().isLength({ max: 500 }).withMessage('Notes must be <= 500 chars'),
    validate
];

const expenseQueryRules = [
    query('projectId').optional().isMongoId().withMessage('Invalid projectId query'),
    validate
];

const expenseIdParamRules = [param('id').isMongoId().withMessage('Invalid expense id'), validate];

const predictCostRules = [
    body('project_type').isIn(['road_construction', 'canal_cleaning', 'drainage_works']).withMessage('Invalid project_type'),
    body('work_length').isFloat({ min: 0 }),
    body('area').isFloat({ min: 0 }),
    body('labour_count').isFloat({ min: 0 }),
    body('project_days').isFloat({ min: 0 }),
    body('machine_hours').isFloat({ min: 0 }),
    body('fuel_cost').isFloat({ min: 0 }),
    body('material_cost').isFloat({ min: 0 }),
    validate
];

const detectAnomalyRules = [
    body('expense_amount').isFloat({ min: 0 }).withMessage('expense_amount must be >= 0'),
    body('labour_count').isFloat({ min: 0 }).withMessage('labour_count must be >= 0'),
    body('machine_hours').isFloat({ min: 0 }).withMessage('machine_hours must be >= 0'),
    validate
];

const sendReportRules = [
    body('projectId').isMongoId().withMessage('Invalid projectId'),
    body('email').isEmail().normalizeEmail().withMessage('Invalid email'),
    validate
];

module.exports = {
    createProjectRules,
    updateProjectRules,
    projectIdParamRules,
    createExpenseRules,
    expenseQueryRules,
    expenseIdParamRules,
    predictCostRules,
    detectAnomalyRules,
    sendReportRules
};
