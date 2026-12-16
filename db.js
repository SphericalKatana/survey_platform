
const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER || 'survey_user',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'survey_platform',
    password: process.env.DB_PASSWORD || 'survey_password',
    port: Number(process.env.DB_PORT) || 5432,
});

pool.connect()
    .then(client => {
        console.log('PostgreSQL connected successfully!');
        client.release();
    })
    .catch(error => {
        console.error('Database connection error:', error.message);
    });

module.exports = pool;
