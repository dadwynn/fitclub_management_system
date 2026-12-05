# FitClub Management System

Health and Fitness Club Management System that operates as a centralized, database‑driven platform for managing the daily activities and operations of a modern fitness center. Built with Node.js, Express, Pug and PostgreSQL. 


**Video demo:** [link to video](https://youtu.be/PK_9KfPQR9w)

_Time constraints prevent the video from covering each operation in detail. For a deeper understanding of the implementation, please consult the `server.js` file._

## Operations implemented

**Member**
- Registration
- Profile management
- Dashboard
- PT session scheduling

**Trainer**
- Schedule view
- Member lookup

**Admin Staff**
- Room booking
- Equipment maintenance



## File structure

```
fitclub_management_system/
├── app/
│   ├── images/          # logo
│   ├── pages/           # Pug templates for each page 
│   ├── scripts/         # JavaScript for the dashboard, maintenance and session pages
│   ├── styles/          # styles.css 
│   ├── initDB.js        # resets & initializes the database: runs DDL.sql, then DML.sql
│   ├── pgDB.js          # PostgreSQL connection pool
│   └── server.js        # Where main application logic lies: Express server and routes 
├── docs/
│   └── ERD.pdf          # ER diagram + Mapping + Normalization
├── sql/
│   ├── DDL.sql          # tables, constraints, triggers, view and indexes
│   └── DML.sql          # sample data
├── README.md            # How to run project, video link
├── package.json         # lists the project's dependencies    
└── package-lock.json
```

## How to run

**Requirements:** Node.js and PostgreSQL.

1. **Install dependencies** from the project root:

   ```bash
   npm install
   ```

2. **Create an empty database** in PostgreSQL

   ```sql
   CREATE DATABASE fitclubmanagementsystem;
   ```

3. **Create a `.env` file** in the project root with your database details:

   ```
   DB_PORT=5432
   DB_NAME=fitclubmanagementsystem
   DB_USER=postgres
   DB_PASSWORD=your_password
   ```

4. **Create the tables and load the sample data.** This drops and recreates everything, so it can also be used to reset the database at any time:

   ```bash
   node app/initDB.js
   ```

5. **Start the server:**

   ```bash
   node app/server.js
   ```

   Then open the address printed in the console in your browser.
