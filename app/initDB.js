// This code will reset the tables of the fitclubmanagmementsystem db to their original each time that it runs.
// 1. connect 2. drop everything 3. add og data (execute dml.sql)

// DDL.sql already starts with DROP TABLE so running it drops every table (plus its triggers, indexes and the view) and recreates them empty.

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const { Client } = require('pg');

// change these if your .sql files live somewhere else
const DDL_PATH = path.join(__dirname, '..', 'sql', 'DDL.sql');
const DML_PATH = path.join(__dirname, '..', 'sql', 'DML.sql');


async function main() {
    const client = new Client({
        host:'localhost',
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
    });

    try {
        // 1. connect
        await client.connect();
        console.log(`Connected to database "${process.env.DB_NAME}"`);

        const ddl = fs.readFileSync(DDL_PATH, 'utf8');
        const dml = fs.readFileSync(DML_PATH, 'utf8');

        // run both files in one transaction:
        await client.query('BEGIN');

        // 2. drop everything
        await client.query(ddl);
        console.log('Tables dropped and recreated (DDL.sql)');

        // 3. add og data
        await client.query(dml);
        console.log('Sample data inserted (DML.sql)');

        await client.query('COMMIT');
        console.log('Database reset complete');
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Reset failed, no changes were made:', err.message);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

main();