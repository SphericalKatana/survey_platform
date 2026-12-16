
const express = require('express');
const db = require('./db');

const router = express.Router();

// Получение списка публичных опросов
router.get('/surveys', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT id, title, description
             FROM surveys
             ORDER BY id DESC`
        );

        res.json({
            surveys: result.rows
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Ошибка при загрузке списка опросов'
        });
    }
});

// Получение конкретного опроса без авторизации
router.get('/surveys/:surveyId', async (req, res) => {
    try {
        const surveyResult = await db.query(
            `SELECT id, title, description
             FROM surveys
             WHERE id = $1`,
            [req.params.surveyId]
        );

        if (surveyResult.rows.length === 0) {
            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        const questionsResult = await db.query(
            `SELECT
                q.id,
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

        res.json({
            survey: surveyResult.rows[0],
            questions: questionsResult.rows
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Отправка ответов на опрос
router.post('/surveys/:surveyId/submissions', async (req, res) => {
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
        return res.status(400).json({
            message: 'Необходимо заполнить опрос'
        });
    }

    let client;

    try {
        client = await db.connect();

        await client.query('BEGIN');

        // Проверяем существование опроса
        const surveyResult = await client.query(
            'SELECT id FROM surveys WHERE id = $1',
            [req.params.surveyId]
        );

        if (surveyResult.rows.length === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        // Получаем вопросы опроса
        const questionsResult = await client.query(
            `SELECT id, question_type
             FROM questions
             WHERE survey_id = $1`,
            [req.params.surveyId]
        );

        const questions = questionsResult.rows;

        const questionMap = new Map(
            questions.map(question => [question.id, question])
        );

        if (answers.length !== questions.length) {
            await client.query('ROLLBACK');

            return res.status(400).json({
                message: 'Ответьте на все вопросы'
            });
        }

        // Создаём запись прохождения опроса
        const submissionResult = await client.query(
            `INSERT INTO submissions (survey_id)
             VALUES ($1)
             RETURNING id`,
            [req.params.surveyId]
        );

        const submissionId = submissionResult.rows[0].id;

        const answeredQuestions = new Set();

        // Сохраняем ответы
        for (const answer of answers) {
            const questionId = Number(answer.question_id);
            const question = questionMap.get(questionId);

            if (!question || answeredQuestions.has(questionId)) {
                throw new Error('Некорректный вопрос в ответах');
            }

            answeredQuestions.add(questionId);

            // Текстовый ответ
            if (question.question_type === 'text') {
                if (
                    typeof answer.text_answer !== 'string' ||
                    !answer.text_answer.trim()
                ) {
                    throw new Error('Заполните текстовый ответ');
                }

                await client.query(
                    `INSERT INTO answers
                        (submission_id, question_id, text_answer)
                     VALUES ($1, $2, $3)`,
                    [
                        submissionId,
                        questionId,
                        answer.text_answer.trim()
                    ]
                );
            } else {
                // Ответ с вариантами
                const optionIds = answer.option_ids;

                if (!Array.isArray(optionIds) || optionIds.length === 0) {
                    throw new Error('Выберите вариант ответа');
                }

                if (
                    question.question_type === 'single' &&
                    optionIds.length !== 1
                ) {
                    throw new Error('Можно выбрать только один вариант');
                }

                if (
                    new Set(optionIds.map(Number)).size !== optionIds.length
                ) {
                    throw new Error('Обнаружены повторяющиеся варианты');
                }

                // Создаём запись ответа
                const answerResult = await client.query(
                    `INSERT INTO answers
                        (submission_id, question_id)
                     VALUES ($1, $2)
                     RETURNING id`,
                    [submissionId, questionId]
                );

                // Сохраняем выбранные варианты
                for (const optionId of optionIds) {
                    const optionResult = await client.query(
                        `SELECT id
                         FROM options
                         WHERE id = $1 AND question_id = $2`,
                        [optionId, questionId]
                    );

                    if (optionResult.rows.length === 0) {
                        throw new Error('Некорректный вариант ответа');
                    }

                    await client.query(
                        `INSERT INTO answer_options
                            (answer_id, option_id)
                         VALUES ($1, $2)`,
                        [answerResult.rows[0].id, optionId]
                    );
                }
            }
        }

        await client.query('COMMIT');

        res.status(201).json({
            message: 'Ответы успешно сохранены',
            submission_id: submissionId
        });
    } catch (error) {
        if (client) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Ошибка отката транзакции:', rollbackError);
            }
        }

        console.error(error);

        res.status(400).json({
            message: error.message || 'Ошибка при сохранении ответов'
        });
    } finally {
        if (client) {
            client.release();
        }
    }
});

module.exports = router;
