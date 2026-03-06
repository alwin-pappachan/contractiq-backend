const mongoose = require('mongoose');
require('dotenv').config();
const app = require('./app');
const logger = require('./logger');
const { sendAlert } = require('./services/alerts');

const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET', 'EMAIL_USER', 'EMAIL_PASS'];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingEnvVars.length > 0) {
    logger.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    process.exit(1);
}

mongoose.set('strictQuery', true);
mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000
})
    .then(() => logger.info('MongoDB Connected'))
    .catch(err => {
        logger.error({ err }, 'MongoDB connection error');
        sendAlert('MongoDB connection error', { message: err.message });
    });

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => logger.info(`Server started on port ${PORT}`));

const shutdown = async () => {
    try {
        await mongoose.connection.close();
        server.close(() => process.exit(0));
    } catch (err) {
        logger.error({ err }, 'Shutdown error');
        process.exit(1);
    }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
