const Project = require('../models/Project');
const Expense = require('../models/Expense');

exports.getDashboardStats = async (req, res) => {
    try {
        const userId = req.user.id;
        const projects = await Project.find({ userId });

        const totalProjects = projects.length;
        const activeProjects = projects.filter(p => p.status === 'ongoing').length;
        const completedProjects = projects.filter(p => p.status === 'completed').length;

        // Total expenses across all users projects
        const expenses = await Expense.find({ userId });
        const totalExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);

        const totalContractAmount = projects.reduce((acc, curr) => acc + curr.contractAmount, 0);
        const overallProfitLoss = totalContractAmount - totalExpenses;

        // Expenses by Category
        const categoryDistribution = expenses.reduce((acc, exp) => {
            acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
            return acc;
        }, {});

        const pieChartData = Object.keys(categoryDistribution).map(key => ({
            name: key,
            value: categoryDistribution[key]
        }));

        res.json({
            totalProjects,
            activeProjects,
            completedProjects,
            totalExpenses,
            overallProfitLoss,
            pieChartData
        });

    } catch (err) {
        res.status(500).json({ message: 'Server error', err: err.message });
    }
};
