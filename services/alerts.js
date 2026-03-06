const logger = require('../logger');

const sendAlert = async (title, details = {}) => {
    const webhookUrl = process.env.ALERT_WEBHOOK_URL;
    if (!webhookUrl) return;

    try {
        await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title,
                service: 'contractiq-backend',
                details,
                timestamp: new Date().toISOString()
            })
        });
    } catch (err) {
        logger.error({ err }, 'Failed to dispatch alert webhook');
    }
};

module.exports = { sendAlert };
