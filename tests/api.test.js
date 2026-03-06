const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';

const app = require('../app');

let mongoServer;

const authRegister = async (user) => {
    const response = await request(app).post('/api/auth/register').send(user);
    return response.body;
};

describe('ContractIQ API', () => {
    beforeAll(async () => {
        mongoServer = await MongoMemoryServer.create();
        await mongoose.connect(mongoServer.getUri());
    }, 120000);

    afterAll(async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.connection.close();
        if (mongoServer) await mongoServer.stop();
    });

    afterEach(async () => {
        const collections = mongoose.connection.collections;
        await Promise.all(
            Object.values(collections).map((collection) => collection.deleteMany({}))
        );
    });

    test('register returns access + refresh tokens', async () => {
        const res = await request(app).post('/api/auth/register').send({
            name: 'Alice',
            email: 'alice@example.com',
            password: 'StrongPass123'
        });

        expect(res.status).toBe(200);
        expect(res.body.token).toBeTruthy();
        expect(res.body.refreshToken).toBeTruthy();
        expect(res.body.user.email).toBe('alice@example.com');
    });

    test('refresh rotates refresh token and logout invalidates it', async () => {
        const auth = await authRegister({
            name: 'Bob',
            email: 'bob@example.com',
            password: 'StrongPass123'
        });

        const refreshRes = await request(app).post('/api/auth/refresh').send({
            refreshToken: auth.refreshToken
        });
        expect(refreshRes.status).toBe(200);
        expect(refreshRes.body.refreshToken).toBeTruthy();
        expect(refreshRes.body.refreshToken).not.toBe(auth.refreshToken);

        const logoutRes = await request(app).post('/api/auth/logout').send({
            refreshToken: refreshRes.body.refreshToken
        });
        expect(logoutRes.status).toBe(200);

        const refreshAfterLogout = await request(app).post('/api/auth/refresh').send({
            refreshToken: refreshRes.body.refreshToken
        });
        expect(refreshAfterLogout.status).toBe(401);
    });

    test('project CRUD + ownership protection', async () => {
        const userA = await authRegister({
            name: 'User A',
            email: 'a@example.com',
            password: 'StrongPass123'
        });
        const userB = await authRegister({
            name: 'User B',
            email: 'b@example.com',
            password: 'StrongPass123'
        });

        const createRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${userA.token}`)
            .send({
                name: 'Bridge Project',
                type: 'infrastructure',
                location: 'Chennai',
                startDate: '2026-03-01',
                duration: 180,
                contractAmount: 2500000,
                status: 'planned'
            });

        expect(createRes.status).toBe(200);
        const projectId = createRes.body._id;

        const forbiddenRead = await request(app)
            .get(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${userB.token}`);
        expect(forbiddenRead.status).toBe(404);

        const ownerRead = await request(app)
            .get(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${userA.token}`);
        expect(ownerRead.status).toBe(200);
    });

    test('expense creation enforces project ownership', async () => {
        const userA = await authRegister({
            name: 'Owner',
            email: 'owner@example.com',
            password: 'StrongPass123'
        });
        const userB = await authRegister({
            name: 'Other',
            email: 'other@example.com',
            password: 'StrongPass123'
        });

        const projectRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${userA.token}`)
            .send({
                name: 'Canal Work',
                type: 'drainage',
                location: 'Bengaluru',
                startDate: '2026-04-01',
                duration: 90,
                contractAmount: 450000,
                status: 'ongoing'
            });

        const invalidExpense = await request(app)
            .post('/api/expenses')
            .set('Authorization', `Bearer ${userB.token}`)
            .send({
                projectId: projectRes.body._id,
                amount: 1000,
                category: 'fuel',
                date: '2026-04-03'
            });

        expect(invalidExpense.status).toBe(404);
    });

    test('validation rejects bad report and AI payloads', async () => {
        const auth = await authRegister({
            name: 'Validator',
            email: 'validator@example.com',
            password: 'StrongPass123'
        });

        const reportRes = await request(app)
            .post('/api/report/send')
            .set('Authorization', `Bearer ${auth.token}`)
            .send({
                projectId: '123',
                email: 'not-an-email'
            });

        expect(reportRes.status).toBe(400);

        const aiRes = await request(app)
            .post('/api/ai/predict-cost')
            .set('Authorization', `Bearer ${auth.token}`)
            .send({
                project_type: 'invalid',
                work_length: -10,
                area: 100,
                labour_count: 2,
                project_days: 3,
                machine_hours: 1,
                fuel_cost: 100,
                material_cost: 200
            });

        expect(aiRes.status).toBe(400);
    });
});
