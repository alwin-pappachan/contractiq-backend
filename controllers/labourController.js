const Labour = require('../models/Labour');

exports.getLabours = async (req, res) => {
    try {
        const labours = await Labour.find({ userId: req.user.id });
        res.json(labours);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
exports.createLabour = async (req, res) => {
    try {
        const l = new Labour({ ...req.body, userId: req.user.id });
        await l.save();
        res.json(l);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
