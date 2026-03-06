const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');

const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d';
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signAccessToken = (userId) =>
    jwt.sign({ user: { id: userId } }, process.env.JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });

const signRefreshToken = (userId, tokenId) =>
    jwt.sign({ sub: userId, tokenId, type: 'refresh' }, REFRESH_TOKEN_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES_IN });

const buildAuthPayload = async (user, req) => {
    const tokenId = crypto.randomUUID();
    const token = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id, tokenId);
    const decodedRefresh = jwt.decode(refreshToken);

    await RefreshToken.create({
        userId: user.id,
        tokenId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(decodedRefresh.exp * 1000),
        createdByIp: req.ip,
        userAgent: req.headers['user-agent'] || null
    });

    return {
        token,
        refreshToken,
        user: { id: user.id, name: user.name, email: user.email }
    };
};

exports.register = async (req, res) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!name || name.length < 2 || name.length > 60) {
            return res.status(400).json({ message: 'Name must be between 2 and 60 characters' });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ message: 'Please enter a valid email address' });
        }

        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({ message: 'Password must be between 8 and 72 characters' });
        }

        let user = await User.findOne({ email });
        if (user) return res.status(400).json({ message: 'User already exists' });

        user = new User({ name, email, password });
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(password, salt);
        await user.save();

        const payload = await buildAuthPayload(user, req);
        res.json(payload);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.login = async (req, res) => {
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!isValidEmail(email) || !password) {
            return res.status(400).json({ message: 'Invalid Credentials' });
        }

        let user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Invalid Credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: 'Invalid Credentials' });

        const payload = await buildAuthPayload(user, req);
        res.json(payload);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.refresh = async (req, res) => {
    try {
        const refreshToken = typeof req.body.refreshToken === 'string' ? req.body.refreshToken.trim() : '';
        if (!refreshToken) {
            return res.status(400).json({ message: 'refreshToken is required' });
        }

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);
        } catch (_) {
            return res.status(401).json({ message: 'Invalid refresh token' });
        }

        if (decoded.type !== 'refresh' || !decoded.tokenId || !decoded.sub) {
            return res.status(401).json({ message: 'Invalid refresh token' });
        }

        const hashed = hashToken(refreshToken);
        const tokenRecord = await RefreshToken.findOne({
            tokenId: decoded.tokenId,
            tokenHash: hashed,
            userId: decoded.sub,
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        });

        if (!tokenRecord) {
            return res.status(401).json({ message: 'Refresh token is revoked or expired' });
        }

        const user = await User.findById(decoded.sub);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const newTokenId = crypto.randomUUID();
        const newRefreshToken = signRefreshToken(user.id, newTokenId);
        const newDecoded = jwt.decode(newRefreshToken);

        tokenRecord.revokedAt = new Date();
        tokenRecord.replacedByTokenId = newTokenId;
        await tokenRecord.save();

        await RefreshToken.create({
            userId: user.id,
            tokenId: newTokenId,
            tokenHash: hashToken(newRefreshToken),
            expiresAt: new Date(newDecoded.exp * 1000),
            createdByIp: req.ip,
            userAgent: req.headers['user-agent'] || null
        });

        const token = signAccessToken(user.id);
        return res.json({
            token,
            refreshToken: newRefreshToken,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (err) {
        console.error(err.message);
        return res.status(500).json({ message: 'Server error' });
    }
};

exports.logout = async (req, res) => {
    try {
        const refreshToken = typeof req.body.refreshToken === 'string' ? req.body.refreshToken.trim() : '';
        if (!refreshToken) {
            return res.json({ message: 'Logged out' });
        }

        const decoded = jwt.decode(refreshToken);
        if (decoded?.tokenId) {
            await RefreshToken.updateOne(
                { tokenId: decoded.tokenId, tokenHash: hashToken(refreshToken), revokedAt: null },
                { $set: { revokedAt: new Date() } }
            );
        }

        return res.json({ message: 'Logged out' });
    } catch (err) {
        console.error(err.message);
        return res.status(500).json({ message: 'Server error' });
    }
};

exports.logoutAll = async (req, res) => {
    try {
        await RefreshToken.updateMany(
            { userId: req.user.id, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );
        return res.json({ message: 'Logged out from all devices' });
    } catch (err) {
        console.error(err.message);
        return res.status(500).json({ message: 'Server error' });
    }
};
