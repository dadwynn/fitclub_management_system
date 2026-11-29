const path = require("path");
const pug = require("pug");
const express = require("express");
const session = require("express-session");
const pool = require("./pgDB")

const app = express();
const PORT = 3000;


//mapping roles to their table names, PK collumn and home page, used for login route
const ROLES = {
    member:  { table: "Member",     pkCol: "member_id",  home: "/members/" },
    trainer: { table: "Trainer",    pkCol: "trainer_id", home: "/trainers/" },
    admin:   { table: "adminStaff", pkCol: "admin_id",   home: "/admin/" },
};

// Configure Express to handle PUG and point it to the PUG pages
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "pages"));

//use express-session 
app.use(session({
    secret: 'f93^A7z!9uBv#2QpX0kLm@4sWrT8&dEe',
    resave: false, // Do not save session every time
    saveUninitialized: true // Create session upon connection
}));

// Built-in middleware to parse JSON bodies
app.use(express.json());
app.use(express.urlencoded({extended: true}));

// Serve static files
app.use("/scripts", express.static(path.join(__dirname, "scripts")));
app.use("/styles", express.static(path.join(__dirname, "styles")));
app.use("/images", express.static(path.join(__dirname, "images")));


//getter for member dashboard data
async function getMemberInfo(req, res, client, mID){

        //get user personalInfo
        const memberResult = await client.query(
            `SELECT * FROM member_dashboard
            WHERE member_id = $1`,
            [mID]
        );
        const personalInfo = memberResult.rows[0];

        if (!personalInfo) {
            return res.status(404).json({ error: "User not found" });
        }

        //if requesting for a profile that isnt yours and ur not a trainer
        if(req.session.email!==personalInfo.email && (req.session.role!=='trainer')){
            res.status(401).send("Unauthorized");
            return;
        }
        
        //get user goalHistory, ordered by status
        const goalResult = await client.query(
            `SELECT * FROM fitnessGoal
            WHERE member_id = $1
            ORDER BY 
                CASE status
                    WHEN 'in progress' THEN 1
                    WHEN 'upcoming'  THEN 2
                    WHEN 'achieved'  THEN 3
                    WHEN 'abandoned' THEN 4
                    ELSE 5
                END ASC`, [mID]
        );

        const goalHistory = goalResult.rows.length === 0 ? null : goalResult.rows;


        //get classHistory ordered by status, trainer, begin at
        const classResult = await client.query(
            `SELECT p.session_id,
                p.begin_at,
                p.end_at,
                p.description,
                p.status,
                t.fname || ' ' || t.lname AS trainer_name,
                room_name
            FROM PTSession p
            INNER JOIN Trainer t ON t.trainer_id = p.trainer_id
            LEFT JOIN  Scheduled_in s ON s.session_id = p.session_id
            LEFT JOIN  Room r ON r.room_id = s.room_id
            WHERE p.member_id = $1
            ORDER BY
                CASE p.status
                    WHEN 'scheduled' THEN 1
                    WHEN 'completed' THEN 2
                    WHEN 'cancelled' THEN 3
                END,
                trainer_name, p.begin_at`, [mID]
        );

        const classHistory = classResult.rows.length === 0 ? null : classResult.rows;

        return { personalInfo, goalHistory, classHistory }

}

// getter for admin dashboard info
async function getAdminInfo(req, res, client){

        //get user personalInfo
        const memberResult = await client.query(
            `SELECT fname, admin_id 
            FROM adminStaff
            WHERE admin_id = $1`,
            [req.session.userId]
        );
        const personalInfo = memberResult.rows[0];

        if (!personalInfo) {
            return res.status(404).json({ error: "User not found" });
        }

        
        //get list of all equipment
        const equipResult = await client.query(
            `SELECT equipment_id,
            equipment.name || ' (' || room_name || ')' AS name,
            status
            FROM Equipment NATURAL INNER JOIN Room
            ORDER BY status DESC, room_name`

        );

        const equipment = equipResult.rows.length === 0 ? null : equipResult.rows;


        //get list of all upcoming classes
        const classResult = await client.query(
            `SELECT p.session_id,
                    p.begin_at,
                    p.end_at,
                    p.description,
                    p.status,
                    t.fname || ' ' || t.lname AS trainer_name,
                    room_name
            FROM PTSession p
            INNER JOIN Trainer t ON t.trainer_id = p.trainer_id
            LEFT JOIN  Scheduled_in s ON s.session_id = p.session_id
            LEFT JOIN  Room r ON r.room_id = s.room_id
            WHERE p.status = 'scheduled'`
        );


        const classes = classResult.rows.length === 0 ? null : classResult.rows;

        //get list of all rooms
        const roomResult = await client.query(`SELECT * FROM Room` );


        const rooms = roomResult.rows.length === 0 ? null : roomResult.rows;

        //get list of all rooms

        return { personalInfo, classes, equipment, rooms }

}

// turns session scheduling errors into readable messages
function sessionErrorMessage(err) {
    // messages from either trigger (check_PTSession or check_booking)
    if (err.code === "P0001") {
        return err.message; //these exceptions already return text
    }

    //CHECK constraints
    if (err.code === "23514") {
        if (err.constraint === "valid_session"){
            return "The session must end after it starts";
        }
        if (err.constraint === "valid_session_length"){
            return "Sessions must be 30, 45 or 60 minutes long";
        }
        return "Invalid session details";
    }


    return null;   // unexpected error
}

//Authentification function checking if user is logged in
function userAuth(req,res,next){
    if(!req.session.userId){
        res.status(401).send("Unauthorized");
        return;
    }

    next();
}

//Authentification function checking if user isnt logged in
function nonUserAuth(req,res,next){
    if(req.session.userId){
        res.status(401).send("Unauthorized");
        return;
    }

    next();
}

//Authentification function checking if user is a member
function memberAuth(req,res,next){
    if(!(req.session.role === "member")){
        res.status(403).send("Forbidden");
        return;
    }

    next();
}

//Authentification function checking if user is a trainer
function trainerAuth(req,res,next){
    if(!(req.session.role === "trainer")){
        res.status(403).send("Forbidden");
        return;
    }

    next();
}

//Authentification function checking if user is an admin
function adminAuth(req,res,next){
    if(!(req.session.role === "admin")){
        res.status(403).send("Forbidden");
        return;
    }

    next();
}

//checking if user has permission to view member info (member or trainer)
function viewMemberInfo(req,res,next){
    if(!(req.session.role === "trainer"|| req.session.role === "member")){
        res.status(403).send("Forbidden");
        return;
    }

    next();
}



// ----------------------------------
// Handle requests for to logout 
// ----------------------------------
app.get("/logout", userAuth, (req, res) => {
    req.session.destroy(err => {
        res.redirect("/");
    });
});

// ----------------------------------
// Handle requests for the login page
// ----------------------------------
app.get("/", async (req, res) => {
    res.render("login", {error: null});
});


// ----------------------------------
// Handle requests to login
// ----------------------------------
app.post("/login", nonUserAuth, async (req, res) => {
    const { email, password, role } = req.body;
   
   //getting role mapping
    const userMapping = ROLES[role];

    const client = await pool.connect();   

    
    try {
        // Check that account exits
        const result = await client.query(
            `SELECT ${userMapping.pkCol} AS id FROM ${userMapping.table}
            WHERE ${userMapping.pkCol} = $1 AND LOWER(email) = LOWER($2)`,
            [password, email]
        );
        const entityId = result.rows[0].id;

        if (!entityId) {
            throw new Error("Account doesnt exist");
        }
    
        // log the user in
        req.session.userId = entityId;
        req.session.role   = role;
        req.session.email   = email;

        //send user to their dashboard
        res.redirect(userMapping.home + req.session.userId);

    } catch (err) {
        console.log(err)
        res.render("login", {error: "Invalid credentials" });
    } finally {
        client.release();  //returning connection to pool
    }

});


// ----------------------------------
// Handle requests for the registration page
// ----------------------------------
app.get("/register", nonUserAuth, async (req, res) => {
    res.render("register", {error: null});
});


// ----------------------------------
// Handle requests to register (new account)
// ----------------------------------
app.post("/register", nonUserAuth, async (req, res) => {

    //extracting data from form
    const { fname, lname, dob, email, phone, EXP, Gender, height, weight } = req.body;

    const client = await pool.connect();   

    try {
        //member registration is handled as transaction, if theres an error nothing is changed (rollback)
        await client.query("BEGIN");

        // insert member and get the new member_id back
        const memberResult = await client.query(
            `INSERT INTO Member (fname, lname, dob, email, phone, lifting_experience, gender)
             VALUES ($1,$2, $3, LOWER($4), $5, $6,$7)
             RETURNING member_id`,
            [fname, lname, dob, email, phone, EXP, Gender]
        );

        const memberId = memberResult.rows[0].member_id;

        // insert initial health metric
        await client.query(
            `INSERT INTO healthMetric (member_id, weight, height)
             VALUES ($1, $2, $3)`,
            [memberId, weight, height]
        );

        await client.query("COMMIT");

        // log the new member in
        req.session.userId = memberId;
        req.session.role   = "member";
        req.session.email   = email;

        //redirect to member dashboard
        res.redirect(`/members/${req.session.userId}`);

    } catch (err) {
        await client.query("ROLLBACK");

        let message = "Error registering account";

        //if error was due to the unique constraints
        if (err.code === "23505") {
            if (err.constraint === "member_email_key") {
                message = "A member with this email already exists";
            } else if (err.constraint === "member_phone_key") {
                message = "A member with this phone number already exists";
            }
        }

        
        res.render("register", {error: message});

    } finally {
        client.release();  //returning connection to pool
    }

});


// ----------------------------------
// Handle requests for user profile
// ----------------------------------
app.get("/members/:mID", userAuth, viewMemberInfo, async(req, res) => {
    console.log("Request for profile of user " + req.params.mID);

    const mID = req.params.mID
    const client = await pool.connect();   

    try {
        //retrieving user info
        const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)

        res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing users account");

    } finally {
        client.release();  //returning connection to pool
    }   
});

// ----------------------------------
// Handling member lookup
// ----------------------------------
app.get("/members", userAuth, trainerAuth, async(req, res) => {
    const client = await pool.connect();  
    const tID = req.session.userId; 

    try {
        //cleaning user input 
        const fname = req.query.fname.trim();
        const lname = req.query.lname?.trim() || null;

        let userResult = undefined;
        //searching for members
        if(lname){
            userResult = await client.query(
                `
                SELECT fname || ' ' || lname AS member_name, member_id 
                FROM Member 
                WHERE LOWER(fname) = LOWER ($1) AND LOWER(lname) = LOWER ($2)
                `, [fname, lname]
            );
        }else{
            userResult = await client.query(
                `
                SELECT fname || ' ' || lname AS member_name, member_id 
                FROM Member 
                WHERE LOWER(fname) = LOWER ($1)
                `, [fname]
            );

        }

        const users = userResult.rows.length === 0 ? null : userResult.rows;

        //getting info for trainer 
        const nameResult = await client.query(
            `SELECT fname, lname
            FROM Trainer
            WHERE trainer_id = $1`, [tID]
        );

        const name = nameResult.rows.length === 0 ? null : nameResult.rows[0];


        //getting all scheduled sessions for trainer 
        result = await client.query(
            `
            SELECT p.begin_at,
                p.end_at,
                p.description,
                p.status,
                t.fname,
                t.lname,
                r.room_name,
                m.fname || ' ' || m.lname AS member_name
            FROM PTSession p
            INNER JOIN Trainer t      ON t.trainer_id = p.trainer_id
            INNER JOIN Member m       ON m.member_id  = p.member_id
            LEFT JOIN  Scheduled_in s ON s.session_id = p.session_id
            LEFT JOIN  Room r         ON r.room_id    = s.room_id
            WHERE p.trainer_id = $1
            AND p.status = 'scheduled'
            ORDER BY p.begin_at`, [tID]
        );

        const schedule = result.rows.length === 0 ? null : result.rows;
                
        res.render("trainerDashboard", {schedule, users, name, searching: true})


    } catch (err) {
        console.log(err)
        res.status(500).send("Error retrieving users");
    } finally {
        client.release();  //returning connection to pool
    }    

});
// ----------------------------------
// Handle requests to add user health metric
// ----------------------------------
app.post("/members/:mID/metrics", userAuth, memberAuth, async(req, res) => {
    console.log("Request to add new health metric for user" + req.params.mID)
    const mID = req.params.mID;
    const client = await pool.connect(); 
    const {height, weight} = req.body;

    try{

        //adding metric
        const result = await client.query(
            `
            INSERT into healthMetric(member_id, weight, height)
            VALUES ($1, $3, $2)
            RETURNING metric_id`, [mID, height, weight]
        )

        //if id is returned, insert was sucessful
        if(result.rows[0].metric_id){ 
            console.log("Health metrics updated successfully")
            res.redirect(`/members/${req.session.userId}`);
        }else{
            throw new Error()
        }
        
    }catch(err){
        console.log(err);

        //outputs proper error message for check constraint (if invalid metrics were entered)
        let message = "";
        if (err.code === "23514") {

            if (err.constraint === "valid_metrics"){
                message = "Invalid health metric"
            }

            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)
            return res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role, updateMetricError: message});
        }


        //anything else is a real error
        res.status(500).send("Error updating health metrics");

    } finally {
        client.release();
    }

});


// ----------------------------------
// Handle requests to update user profile
// ----------------------------------
app.post("/members/:mID", userAuth, memberAuth, async(req, res) => {
    console.log("Request to update user" + req.params.mID);
    const mID = req.params.mID;
    const client = await pool.connect();   

    const {fname, lname, email, phone, EXP, Gender} = req.body;

    try{
        const result = await client.query(
            `
            UPDATE Member
            SET fname = $1,
            lname = $2,
            email = $3,
            phone = $4,
            lifting_experience = $5,
            gender = $6
            WHERE member_id = $7`, [fname, lname, email, phone, EXP, Gender, mID]
        );

        if(result.rowCount){ //checking if user was updated
            console.log("User updated successfully")
 
            //update session info
            req.session.email=email;
            res.redirect(`/members/${req.session.userId}`);
        }
        
    } catch (err) {
        console.log(err, err.code);


        //unique violation (email or phone alr in use)
        let message = "";
        if (err.code === "23505") {
            if (err.constraint === "member_email_key"){
                message = "An account with this email already exists";
            }
            if (err.constraint === "member_phone_key"){
                message = "An account with this phone number already exists"
            }

            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)

            return res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role, updateInfoError: message});
        }


        //anything else is a real server error
        res.status(500).send("Error updating user info");

    } finally {
        client.release();
    }   
});


// ----------------------------------
// Handle requests to update fitnessGoal
// ----------------------------------
app.post("/members/:mID/goals/:gID", userAuth, memberAuth, async(req, res) => {
    console.log(`Request to update fitness goal ${req.params.gID} for user ${req.params.mID}`)

    const gID = req.params.gID
    const mID = req.params.mID
    const client = await pool.connect(); 

    const {description, status, start_date, target_date} = req.body;

    try{
        const result = await client.query(
            `
            UPDATE fitnessGoal
            SET description = $1,
            status = $2,
            start_date = $3,
            target_date = $4
            WHERE goal_id = $5`, [description, status, start_date, target_date, gID]
        );

        if(result.rowCount){ //checking if goal was updated
            console.log("FitnesGoal updated successfully")
            res.redirect(`/members/${req.session.userId}`); 
        }else{
            throw new Error()
        }
        
    }catch(err){
        console.log(err);

        //check constraint (if invalid dates were entered)
        let message = "";
        if (err.code === "23514") {

            if (err.constraint === "valid_goal"){
                message = "Target Date is before Start Date"
            }

            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)
            return res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role, updateGoalError: message});
        }


        //anything else is a real server error
        res.status(500).send("Error updating user info");

    } finally {
        client.release();
    }

});

// ----------------------------------
// Handle requests to add new fitnessGoal
// ----------------------------------
app.post("/members/:mID/goals", userAuth, memberAuth, async(req, res) => {
    console.log(`Request to add new fitness goal for user ${req.params.mID}`)

    const mID = req.params.mID
    const client = await pool.connect(); 

    const {description, status, start_date, target_date} = req.body;

    try{
        const result = await client.query(
            `
            INSERT into fitnessGoal(member_id, description, status, start_date, target_date)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING goal_id`, [mID, description, status, start_date, target_date]
        )

        if(result.rows[0].goal_id){ //if id is returned insert was sucessful
            console.log("Goal successfully added")
            res.redirect(`/members/${req.session.userId}`);
        }else{
            throw new Error()
        }
        
    }catch(err){
        console.log(err);

        //check constraint (if invalid dates were entered)
        let message = "";
        if (err.code === "23514") {

            if (err.constraint === "valid_goal"){
                message = "Target Date is before Start Date"
            }

            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)
            return res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role, updateGoalError: message});
        }


        //anything else is a real server error
        res.status(500).send("Error adding goal info");

    } finally {
        client.release();
    }

});

// ----------------------------------
// Handle requests for member pt sessions
// ----------------------------------
app.get("/PTSessions/members/:mID", userAuth, memberAuth, async(req,res) => {
    console.log(`Request for user ${req.params.mID}'s PT Sessions `);
    const mID = req.params.mID

    const client = await pool.connect();   

    try {
        //getting basic info
        const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID)

        //getting list of trainers
        const result = await client.query(
            `
            SELECT trainer_id, fname || ' ' || lname AS trainer_name, shift_start, shift_end
            FROM Trainer
            ORDER BY trainer_id
            `
        )

        const trainers = result.rows.length === 0 ? null : result.rows;

        if(!trainers){ //if theres no trainers in databse theres an issue
            throw new Error()
        }

        res.render("PTSession", {personalInfo, classHistory, trainers});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing users sessions");
    } finally {
        client.release();  //returning connection to pool
    }    

});


// ----------------------------------
// Handle requests to book pt sessions
// ----------------------------------
app.post("/PTSessions/members/:mID", userAuth, memberAuth, async(req,res) =>{
    console.log("Booking PT Session for user " + req.params.mID)
    const mID = req.params.mID;

    const client = await pool.connect(); 
    const {trainer, description, status, begin_at, end_at} = req.body;

    console.log(trainer)

    try{
        const result = await client.query(
            `
            INSERT into PTSession(member_id, trainer_id, begin_at, end_at, description, status)
            VALUES ($1, $2, $5, $6, $3, $4)
            RETURNING session_id`, [mID, trainer, description, status, begin_at, end_at]
        );

        if(result.rows[0].session_id){ //if id is returned insert was sucessful
            console.log("PT Session Booked successfully");
            res.redirect(`/PTSessions/members/${req.session.userId}`);
        }else{
            throw new Error();
        }
        
    }catch(err){
        console.log(err);

        const message = sessionErrorMessage(err); 

        if(message){    
            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID);

            //getting list of trainers
            const result = await client.query(
                `
                SELECT trainer_id, fname || ' ' || lname AS trainer_name, shift_start, shift_end
                FROM Trainer
                ORDER BY trainer_id
                `
            );

            const trainers = result.rows.length === 0 ? null : result.rows;

            if(!trainers){
                throw new Error()
            }

            return res.render("PTSession", {personalInfo, classHistory, trainers, error: message});
        }
            
        //if message null, its a real server error
        res.status(500).send("Error booking session");

    } finally {
        client.release();
    }    
});


// ----------------------------------
// Handle requests to update room booking 
// ----------------------------------
app.post("/PTSessions/:sID/room", userAuth, adminAuth, async(req,res) =>{
    console.log(`Request to rescedhule PT Session ${req.params.sID} to room ${req.body.room}`);
    const sID = req.params.sID
    const room = req.body.room;

    const client = await pool.connect(); 


    try{
        const result = await client.query(
            //inserts if theres no row, update if it exists 
            `INSERT INTO scheduled_in (session_id, room_id)
            VALUES ($2, $1)
            ON CONFLICT (session_id) DO UPDATE SET room_id = EXCLUDED.room_id`, [room, sID]
        );

        if(result.rowCount){ //checking if goal was updated
            console.log("Room booking updated successfully")
            return res.redirect(`/admin/${req.session.userId}`);
        }else{
            throw new Error()
        }
        
    }catch(err){
        console.log(err);

        const message = sessionErrorMessage(err); 
        console.log(message);

        if(message){    
            //refresh page with error message added
            const {personalInfo, classes, equipment, rooms} = await getAdminInfo(req, res, client);

            return res.render("adminDashboard", {personalInfo, equipment, classes, rooms, bookingError: message});
        }
            
        //if message null, its a real server error
        res.status(500).send("Error updating room booking session");

    } finally {
        client.release();
    }

});

// ----------------------------------
// Handle requests to reschedule/cancel pt sessions
// ----------------------------------
app.post("/PTSessions/:sID", userAuth, memberAuth, async(req,res) =>{
    console.log(`Request to rescedhule PT Session ${req.params.sID} for user ${req.session.userId}`);
    const sID = req.params.sID;
    const mID = req.session.userId;
    const client = await pool.connect(); 

    const {status, begin_at, end_at} = req.body;

    try{
        const result = await client.query(
            `
            UPDATE PTSession
            SET status = $1,
            begin_at = $2,
            end_at = $3
            WHERE session_id = $4`, [status, begin_at, end_at, sID]
        );

        if(result.rowCount){ //checking if goal was updated
            console.log("PTSession updated successfully")
            res.redirect(`/PTSessions/members/${req.session.userId}`);
        }else{
            throw new Error()
        }
        
    }catch(err){
        console.log(err);

        const message = sessionErrorMessage(err); 

        if(message){    
            //refresh page with error message added
            const {personalInfo, goalHistory, classHistory } = await getMemberInfo(req, res, client, mID);

            //getting list of trainers
            const result = await client.query(
                `
                SELECT trainer_id, fname || ' ' || lname AS trainer_name, shift_start, shift_end
                FROM Trainer
                ORDER BY trainer_id
                `
            );

            const trainers = result.rows.length === 0 ? null : result.rows;

            if(!trainers){
                throw new Error()
            }

            return res.render("PTSession", {personalInfo, classHistory, trainers, error: message});
        }
            
        //if message null, its a real server error
        res.status(500).send("Error booking session");

    } finally {
        client.release();
    }

});


// ----------------------------------
// Handle requests for a trainer profile
// ----------------------------------
app.get("/trainers/:tID", userAuth, trainerAuth, async(req, res) => {
    console.log("Request for profile of trainer " + req.params.tID);
    const tID = req.params.tID;

    const client = await pool.connect();   

    try {
        const nameResult = await client.query(
            `SELECT fname, lname
            FROM Trainer
            WHERE trainer_id = $1`, [tID]
        );

        const name = nameResult.rows.length === 0 ? null : nameResult.rows[0];

        if (!name) {
            return res.status(404).json({ error: "Trainer not found" });
        }

        //getting all scheduled sessions for trainer 
        result = await client.query(
            `
            SELECT p.begin_at,
                p.end_at,
                p.description,
                p.status,
                t.fname,
                t.lname,
                r.room_name,
                m.fname || ' ' || m.lname AS member_name
            FROM PTSession p
            INNER JOIN Trainer t      ON t.trainer_id = p.trainer_id
            INNER JOIN Member m       ON m.member_id  = p.member_id
            LEFT JOIN  Scheduled_in s ON s.session_id = p.session_id
            LEFT JOIN  Room r         ON r.room_id    = s.room_id
            WHERE p.trainer_id = $1
            AND p.status = 'scheduled'
            ORDER BY p.begin_at`, [tID]
        );

        const schedule = result.rows.length === 0 ? null : result.rows;


        res.render("trainerDashboard", {schedule, name, searching: false});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing trainers account");
    } finally {
        client.release();  //returning connection to pool
    }
    
});


// ----------------------------------
// Handle requests for admin profile
// ----------------------------------
app.get("/admin/:aID", userAuth, adminAuth, async(req, res) => {
    console.log("Request for profile of admin " + req.params.aID);

    const client = await pool.connect();   

    try {
        const {personalInfo, classes, equipment, rooms} = await getAdminInfo(req, res, client)

        res.render("adminDashboard", {personalInfo, equipment, classes, rooms});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing users account");
    } finally {
        client.release();  //returning connection to pool
    }
    
});


// ----------------------------------
// Handle requests for maintenance page
// ----------------------------------
app.get("/maintenance", userAuth, adminAuth, async(req, res) => {
    console.log("Request for maintenance request page");

    const client = await pool.connect();   

    try {
        const {personalInfo, classes, equipment, rooms} = await getAdminInfo(req, res, client)

        //get list of all requests
        const reqResult = await client.query(
            `SELECT request_id,
                    Equipment.name || ' (' || room_name || ')' AS name,
                    issue,
                    adminStaff.fname || ' ' || adminStaff.lname AS req_by,
                    repair_status,
                    requested_at AS req_at,
                    resolved_at AS res_at
            FROM maintenanceRequest NATURAL INNER JOIN Equipment
            NATURAL INNER JOIN adminStaff
            NATURAL INNER JOIN Room`
        );


        const requests = reqResult.rows.length === 0 ? null : reqResult.rows;

        res.render("maintenanceRequest", {personalInfo, equipment, requests});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing maintenance reqs");
    } finally {
        client.release();  //returning connection to pool
    }
    
});

// ----------------------------------
// Handle to open maintenance request
// ----------------------------------
app.post("/maintenance/:aID", userAuth, adminAuth, async(req, res) => {
    console.log("Opening new maintenance request");

    const client = await pool.connect(); 
    const aID = req.params.aID;
    const {equipment, issue} = req.body  

    try {
        const result = await client.query(
            `
            INSERT into maintenanceRequest(admin_id, equipment_id, issue)
            VALUES ($1, $2, $3)
            RETURNING request_id`, [aID, equipment, issue]
        );

        if(result.rows[0].request_id){ //if id is returned insert was sucessful
            console.log("Request Opened successfully");
            res.redirect(`/Maintenance`);
        }else{
            throw new Error();
        }



    } catch (err) {
        console.log(err);

        let message = null;

        //foreign keys
        if (err.code === "23503") {
            if (err.constraint === "maintenancerequest_admin_id_fkey") {
                message = "The admin logging this request does not exist";
            }
            if (err.constraint === "maintenancerequest_equipment_id_fkey") {
                message = "The selected equipment does not exist";
            }
        }

        if(message){    
            //refresh page with error message added
            const {personalInfo, classes, equipment, rooms} = await getAdminInfo(req, res, client)

            //get list of all requests
            const reqResult = await client.query(
                `SELECT request_id,
                        Equipment.name || ' (' || room_name || ')' AS name,
                        issue,
                        adminStaff.fname || ' ' || adminStaff.lname AS req_by,
                        repair_status,
                        requested_at AS req_at,
                        resolved_at AS res_at
                FROM maintenanceRequest NATURAL INNER JOIN Equipment
                NATURAL INNER JOIN adminStaff
                NATURAL INNER JOIN Room`
            );

            const requests = reqResult.rows.length === 0 ? null : reqResult.rows;

            return res.render("maintenanceRequest", {personalInfo, equipment, requests, error: message});
        }
            
        //if message null, its a real server error
        res.status(500).send("Error opening request");

    } finally {
        client.release();  //returning connection to pool
    }
    
});

// --------------------------------
// Handle anything else as an error
// --------------------------------
app.use((req, res) => {
    res.status(404).send("Not Found");
});


// Start server
async function main(){
    app.listen(PORT);
    
    //testing db connection
    pool.query("SELECT 1")
        .then(() => console.log("Connected to the database"))
        .catch(err => console.error("Database connection failed:", err.message));

    console.log(`Server running on http://localhost:${PORT}`);
}


main();

