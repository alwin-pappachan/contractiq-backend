const Material = require('../models/Material');

exports.getMaterials = async (req, res) => {
    try {
        const materials = await Material.find({ userId: req.user.id });
        res.json(materials);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
exports.createMaterial = async (req, res) => {
    try {
        const m = new Material({ ...req.body, userId: req.user.id });
        await m.save();
        res.json(m);
    } catch (err) { res.status(500).json({ message: "Error" }); }
};
