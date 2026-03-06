const Expense = require('../models/Expense');
const Project = require('../models/Project');

exports.getExpenses = async (req, res) => {
    try {
        let filter = { userId: req.user.id };
        if (req.query.projectId) filter.projectId = req.query.projectId;
        const expenses = await Expense.find(filter).sort({ date: -1 }).populate('projectId', 'name');
        res.json(expenses);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

exports.createExpense = async (req, res) => {
    try {
        const project = await Project.findOne({ _id: req.body.projectId, userId: req.user.id });
        if (!project) {
            return res.status(404).json({ message: 'Project not found for this user' });
        }

        const newExpense = new Expense({ ...req.body, userId: req.user.id });
        await newExpense.save();
        res.json(newExpense);
    } catch (err) {
        res.status(500).json({ message: 'Server error', err: err.message });
    }
};

exports.deleteExpense = async (req, res) => {
    try {
        const expense = await Expense.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!expense) return res.status(404).json({ message: 'Expense not found' });
        res.json({ message: 'Expense deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};
