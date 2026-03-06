const Machine = require('../models/Machine');

exports.getMachines = async (req, res) => {
    try {
        const machines = await Machine.find({ userId: req.user.id });
        res.json(machines);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
exports.createMachine = async (req, res) => {
    try {
        const m = new Machine({ ...req.body, userId: req.user.id });
        await m.save();
        res.json(m);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
