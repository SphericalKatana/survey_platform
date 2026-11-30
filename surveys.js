const express = require('express');
const db = require('./db');
const authenticateToken = require('./middleware');

const router = express.Router();

// Создание опроса
router.post('/', authenticateToken, async (req, res) => {
    const { title, description } = req.body;

    if (!title) {
        return res.status(400).json({
            message: 'Название опроса обязательно'
        });
    }

    try {
        const result = await db.query(
            `INSERT INTO surveys (user_id, title, description)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [req.user.id, title, description || null]
        );

        res.status(201).json({
            message: 'Опрос успешно создан',
            survey: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Получение списка опросов пользователя
router.get('/', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT * FROM surveys
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.json({
            surveys: result.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Получение одного опроса по ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT * FROM surveys
             WHERE id = $1 AND user_id = $2`,
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        res.json({
            survey: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Обновление опроса
router.put('/:id', authenticateToken, async (req, res) => {
    const { title, description } = req.body;

    if (!title) {
        return res.status(400).json({
            message: 'Название опроса обязательно'
        });
    }

    try {
        const result = await db.query(
            `UPDATE surveys
             SET title = $1, description = $2
             WHERE id = $3 AND user_id = $4
             RETURNING *`,
            [title, description || null, req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        res.json({
            message: 'Опрос успешно обновлён',
            survey: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Удаление опроса
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            `DELETE FROM surveys
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Опрос не найден'
            });
        }

        res.json({
            message: 'Опрос успешно удалён',
            survey: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

module.exports = router;