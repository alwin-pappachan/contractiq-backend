const pino = require('pino');

const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    base: {
        service: 'contractiq-backend'
    },
    redact: {
        paths: ['req.headers.authorization', 'req.body.password', 'refreshToken', 'token'],
        censor: '[REDACTED]'
    }
});

module.exports = logger;
