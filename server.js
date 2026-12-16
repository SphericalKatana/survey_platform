
require('dotenv').config();

const express = require('express');
const db = require('./db');
const authRoutes = require('./auth');
const authenticateToken = require('./middleware');
const surveyRoutes = require('./surveys');
const questionRoutes = require('./questions');
const publicSurveyRoutes = require('./public-surveys');
const statisticsRoutes = require('./statistics');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

app.use('/api/auth', authRoutes);
app.use('/api/surveys', surveyRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/public', publicSurveyRoutes);
app.use('/api/statistics', statisticsRoutes);

app.get('/api/health', async (req, res) => {
    try {
        await db.query('SELECT NOW()');
        res.json({
            server: 'OK',
            database: 'Connected'
        });
    } catch (error) {
        res.status(500).json({
            server: 'OK',
            database: 'Disconnected'
        });
    }
});

app.get('/api/profile', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, username, email FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Пользователь не найден'
            });
        }

        res.json({
            message: 'Авторизация успешна',
            user: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
