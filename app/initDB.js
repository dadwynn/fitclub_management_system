// This code will reset the tables of the fitclubmanagmementsystem db to their original state each time that it runs.
// 1. connect 2. drop everything 3. add original data (execute ddl and dml)


const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const { Client } = require('pg');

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
        await client.connect();
        console.log(`Connected to database "${process.env.DB_NAME}"`);

        const ddl = fs.readFileSync(DDL_PATH, 'utf8');
        const dml = fs.readFileSync(DML_PATH, 'utf8');

        // run both files in one transaction:
        await client.query('BEGIN');

        //dropping everything
        await client.query(ddl); // DDL.sql already starts with DROP TABLE so running it drops every table and recreates them empty.
        console.log('Tables dropped and recreated (DDL.sql)');

        //adding og data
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