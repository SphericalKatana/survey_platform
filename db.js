
const { Pool } = require('pg');

const pool = new Pool({
    user: 'survey_user',
    host: 'localhost',
    database: 'survey_platform',
    password: 'survey_password',
    port: 5432,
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
