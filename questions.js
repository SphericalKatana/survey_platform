
const express = require('express');
const db = require('./db');
const authenticateToken = require('./middleware');

const router = express.Router();

// Проверка принадлежности опроса пользователю
async function checkSurveyOwnership(surveyId, userId) {
    const result = await db.query(
        'SELECT id FROM surveys WHERE id = $1 AND user_id = $2',
        [surveyId, userId]
    );

    return result.rows.length > 0;
}

// Получение вопросов вместе с вариантами ответов
router.get('/survey/:surveyId', authenticateToken, async (req, res) => {
    try {
        const allowed = await checkSurveyOwnership(
            req.params.surveyId,
            req.user.id
        );

        if (!allowed) {
            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        const result = await db.query(
            `SELECT
                q.id,
                q.survey_id,
                q.question_text,
                q.question_type,
                q.position,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', o.id,
                            'option_text', o.option_text
                        )
                    ) FILTER (WHERE o.id IS NOT NULL),
                    '[]'
                ) AS options
             FROM questions q
             LEFT JOIN options o ON o.question_id = q.id
             WHERE q.survey_id = $1
             GROUP BY q.id
             ORDER BY q.position, q.id`,
            [req.params.surveyId]
        );

        res.json({ questions: result.rows });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// Создание вопроса
router.post('/survey/:surveyId', authenticateToken, async (req, res) => {
    const { question_text, question_type, options = [] } = req.body;

    const allowedTypes = ['single', 'multiple', 'text'];

    if (!question_text || !allowedTypes.includes(question_type)) {
        return res.status(400).json({
            message: 'Укажите текст вопроса и корректный тип'
        });
    }

    if (!Array.isArray(options)) {
        return res.status(400).json({
            message: 'Варианты ответов должны быть массивом'
        });
    }

    if (
        question_type === 'text' && options.length > 0 ||
        question_type !== 'text' && options.length < 2 ||
        options.some(option => typeof option !== 'string' || !option.trim())
    ) {
        return res.status(400).json({
            message: 'Для текстового вопроса варианты не нужны, для остальных требуется минимум два'
        });
    }

    const client = await db.connect();

    try {
        await client.query('BEGIN');

        const survey = await client.query(
            'SELECT id FROM surveys WHERE id = $1 AND user_id = $2',
            [req.params.surveyId, req.user.id]
        );

        if (survey.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Опрос не найден' });
        }

        const positionResult = await client.query(
            'SELECT COALESCE(MAX(position), 0) + 1 AS position FROM questions WHERE survey_id = $1',
            [req.params.surveyId]
        );

        const questionResult = await client.query(
            `INSERT INTO questions
                (survey_id, question_text, question_type, position)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                req.params.surveyId,
                question_text.trim(),
                question_type,
                positionResult.rows[0].position
            ]
        );

        const question = questionResult.rows[0];
        const createdOptions = [];

        for (const option of options) {
            const result = await client.query(
                `INSERT INTO options (question_id, option_text)
                 VALUES ($1, $2)
                 RETURNING *`,
                [question.id, option.trim()]
            );

            createdOptions.push(result.rows[0]);
        }

        await client.query('COMMIT');

        res.status(201).json({
            message: 'Вопрос успешно создан',
            question: {
                ...question,
                options: createdOptions
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error(error);
        res.status(500).json({ message: 'Ошибка сервера' });
    } finally {
        client.release();
    }
});

// Удаление вопроса
router.delete('/:questionId', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            `DELETE FROM questions q
             USING surveys s
             WHERE q.id = $1
               AND q.survey_id = s.id
               AND s.user_id = $2
             RETURNING q.*`,
            [req.params.questionId, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Вопрос не найден'
            });
        }

        res.json({
            message: 'Вопрос успешно удалён'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

module.exports = router;
