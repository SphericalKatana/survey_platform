
const express = require('express');
const db = require('./db');
const authenticateToken = require('./middleware');

const router = express.Router();

// Получение статистики текущего пользователя
router.get('/', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT
                (SELECT COUNT(*)
                 FROM surveys
                 WHERE user_id = $1) AS surveys_count,

                (SELECT COUNT(*)
                 FROM questions q
                 JOIN surveys s ON s.id = q.survey_id
                 WHERE s.user_id = $1) AS questions_count,

                (SELECT COUNT(*)
                 FROM answers a
                 JOIN submissions sub ON sub.id = a.submission_id
                 JOIN surveys s ON s.id = sub.survey_id
                 WHERE s.user_id = $1) AS answers_count,

                (SELECT COUNT(*)
                 FROM surveys
                 WHERE user_id = $1) AS public_surveys_count`,
            [req.user.id]
        );

        const statistics = result.rows[0];

        res.json({
            statistics: {
                surveys: Number(statistics.surveys_count),
                questions: Number(statistics.questions_count),
                answers: Number(statistics.answers_count),
                publicSurveys: Number(statistics.public_surveys_count)
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);

        res.status(500).json({
            message: 'Не удалось загрузить статистику'
        });
    }
});

module.exports = router;
