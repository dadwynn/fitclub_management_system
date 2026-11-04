const path = require("path");
const pug = require("pug");
const express = require("express");
const session = require("express-session");
const pool = require("./pgDB")

const app = express();
const PORT = 3000;

// mapping roles to their table names, PK collumn and home page
const ROLES = {
    member:  { table: "Member",     pkCol: "member_id",  home: "/userDashboard/:uid" },
    trainer: { table: "Trainer",    pkCol: "trainer_id", home: "/TBD" },
    admin:   { table: "adminStaff", pkCol: "admin_id",   home: "/TBD" },
};

// Configure Express to handle PUG and point it to the PUG pages
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "pages"));

//use express-session 
app.use(session({
    secret: 'f93^A7z!9uBv#2QpX0kLm@4sWrT8&dEe', // 
    //cookie: {maxAge:50000}, // Expire in 50 seconds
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





// //Authentification function checking if user is logged in
// function userAuth(req,res,next){
//     if(!req.session.username){
//         res.status(401).send("Unauthorized");
//         return;
//     }

//     next();
// }

// //Authentification function checking if user isnt logged in
// function nonUserAuth(req,res,next){
//     if(req.session.username){
//         res.status(401).send("Unauthorized");
//         return;
//     }

//     next();
// }

// //Authentification function checking if user is an admin
// function adminAuth(req,res,next){
//     if(!req.session.admin){
//         res.status(403).send("Forbidden");
//         return;
//     }

//     next();
// }




// ----------------------------------
// Handle requests for to logout 
// ----------------------------------
app.get("/logout", /*userAuth,*/ (req, res) => {
    req.session.destroy(err => {
        res.redirect("/");
    });
});

// ----------------------------------
// Handle requests for the login page
// ----------------------------------
app.get("/", /*nonUserAuth,*/ async (req, res) => {
    res.render("login", {error: null});
});


// ----------------------------------
// Handle requests to login
// ----------------------------------
app.post("/login", /*nonUserAuth,*/ async (req, res) => {
    const { email, password, role } = req.body;
    const userMapping = ROLES[role];

    if(!userMapping){
        res.render("login", {success: false, error: "Invalid credentials" });
    }
    // converting role to table
    const client = await pool.connect();   

    
    try {
        // Check that account exits
        const memberResult = await client.query(
            `SELECT ${userMapping.pkCol} FROM ${userMapping.table}
            WHERE ${userMapping.pkCol} = $1 AND LOWER(email) = LOWER($2)`,
            [password, email]
        );
        const memberId = memberResult.rows[0].member_id;

        if (!memberId) {
            throw new Error("Member doesnt exist");
        }
    
    // log the new member in
    req.session.userId = memberId;
    req.session.role   = role;
    req.session.email   = email;

    res.redirect(`/userDashboard/${req.session.userId}`);

    } catch (err) {
        console.log(err)
        res.render("login", {success: false, error: "Invalid credentials" });
    } finally {
        client.release();  //returning connection to pool
    }

});


// ----------------------------------
// Handle requests for the registration page
// ----------------------------------
app.get("/register", /*nonUserAuth,*/ async (req, res) => {
    res.render("register", {error: null});
});


// ----------------------------------
// Handle requests to register (new account)
// ----------------------------------
app.post("/register", /*nonUserAuth,*/ async (req, res) => {
    const { fname, lname, dob, email, phone, EXP, Gender, height, weight } = req.body;

    const client = await pool.connect();   

    try {
        await client.query("BEGIN");

        // insert member and get the new member_id back
        const memberResult = await client.query(
            `INSERT INTO Member (fname, lname, dob, email, phone, lifting_experience, gender)
             VALUES ($1,$2, $3, LOWER($4), $5, $6,$7)
             RETURNING member_id`,
            [fname, lname, dob, email, phone, EXP, Gender]
        );
        const memberId = memberResult.rows[0].member_id;

        // insert metric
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

        res.redirect(`/userDashboard/${req.session.userId}`);

    } catch (err) {
        await client.query("ROLLBACK");

        let message = "Error registering account";
        res.render("register", { error: message, values: req.body });

    } finally {
        client.release();  //returning connection to pool
    }

});


// ----------------------------------
// Handle requests for user profile
// ----------------------------------
app.get("/userDashboard/:uID", /*userAuth,*/ async(req, res) => {
    console.log("Request for profile of user " + req.params.uID);

    const client = await pool.connect();   

    try {
        //get user personalInfo
        const memberResult = await client.query(
            `SELECT * FROM member_dashboard
            WHERE member_id = $1`,
            [req.session.userId]
        );
        const personalInfo = memberResult.rows[0];

        if (!personalInfo) {
            return res.status(404).json({ error: "User not found" });
        }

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
                END ASC`, [req.session.userId]
        );

        if (goalResult.rows.length === 0){
            goalHistory = null;
        }else{
            goalHistory = goalResult.rows;
        }

        //get classHistory ordered by trainer, status, begin at
        const classResult = await client.query(
            `SELECT p.session_id,
                p.begin_at,
                p.end_at,
                p.description,
                p.status,
                t.fname || ' ' || t.lname AS trainer_name
            FROM PTSession p
            INNER JOIN Trainer t ON t.trainer_id = p.trainer_id
            WHERE p.member_id = $1
            ORDER BY
                CASE p.status
                    WHEN 'scheduled' THEN 1
                    WHEN 'completed' THEN 2
                    WHEN 'cancelled' THEN 3
                END,
                trainer_name, p.begin_at`, [req.session.userId]
        );

        if (classResult.rows.length === 0){
            classHistory = null;
        }else{
            classHistory = classResult.rows;
        }

        console.log(classHistory);


        res.render("userDashboard", {personalInfo, goalHistory, classHistory, role: req.session.role});

    } catch (err) {
        console.log(err)
        res.status(500).send("Error accessing users account");
    } finally {
        client.release();  //returning connection to pool
    }





    //get user active goals, groupedBy status

    //get classHistory grouped by status

    
});

// // ----------------------------------
// // Handle requests to update user profile
// // ----------------------------------
// app.put("/users/:uID", userAuth, async(req, res) => {
//     console.log("Request to update user" + req.params.uID);
//     const uID = new ObjectId(req.params.uID); //_id isnt plain string in mongodb so we need to change it to right type

//     //get user
//     const user = await db.collection("users").findOne({_id: uID})
//     if (!user) 
//         return res.status(404).json({ error: "User not found" });


//     let result = await db.collection("users").updateOne({_id: uID}, {$set: req.body});

//     if(result.matchedCount === 0 || result.modifiedCount===0) return res.status(500).json({ error: "Error updating user info" });


//     res.json({success: true})
// });

// // ----------------------------------
// // Handle requests for the stats page
// // ----------------------------------
// app.get("/stats", userAuth, async (req, res) => {
//     // Form a JSON object with this format
//     // { service1Name: { name: ..., totalOrdered: ..., totalSales: ..., avgCost: ..., mostPopular: ... }, 
//     //   service2Name: { name: ..., totalOrdered: ..., totalSales: ..., avgCost: ..., mostPopular: ... }, 
//     //   service3Name: { name: ..., totalOrdered: ..., totalSales: ..., avgCost: ..., mostPopular: ... } }

//     // Go through the orderHistory and calculate the required information
//     const statsData = { };

//     const streamingServices = await getServices();
//     for (const service of streamingServices) {
//         statsData[service.name] = {
//             name: service.name,
//             totalOrdered: await calcTotalMovies(service.name),
//             totalSales: await calcTotalSales(service.name),
//             avgCost: await calcAvgOrder(service.name),
//             mostPopular: await findMostPopular(service.name)
//         }    
//     }
//     res.render("stats", { statsData, admin: req.session.admin, profileId: req.session.userId });
// });


// // ----------------------------------------------------------
// // Handle an API request for the streaming-services JSON data
// // ----------------------------------------------------------
// app.get("/services", userAuth, adminAuth, async (req, res) => {
//     console.log("Request for services data");
//     const streamingServices= await getServices();

//     let basicServicesList = { "count": streamingServices.length, "services": [] };
//     streamingServices.forEach(s => 
//         basicServicesList.services.push({
//             "id": s.id,
//             "name": s.name
//         })
//     );
//     // Examine the accept header
//     const accept = req.headers.accept || "";

//     // If the client wants JSON, send it. Otherwise render the services page
//     if (accept.includes("application/json"))
//         res.json(basicServicesList);
//     else
//         res.render("services", { services: basicServicesList.services, admin: req.session.admin, profileId: req.session.userId });
// });


// // ---------------------------------------------------------------------------------------------
// // Handle an order submission. Store the order in the history
// // ---------------------------------------------------------------------------------------------
// app.post("/submit-order", userAuth, async(req, res) => {
//     try {
//         // Get the order and add it to the order history
//         const order = req.body;
//         order["user"]=req.session.userId;

//         let result = await db.collection("orders").insertOne(order);
       
//         if(!(result.insertedId)) return res.status(500).json({ error: "Error submitting order" });

//         res.send("Order received");
//     } catch (err) {
//         console.error(err);
//         res.status(400).send("Invalid order data");
//     }    
// });


// // ---------------------------------------------------------
// // Handle an API request for a streaming-service's JSON data
// // ---------------------------------------------------------
// app.get("/services/:id", userAuth, async (req, res) => {
//     console.log("Request for service " + req.params.id);
//     const service = await getService(parseInt(req.params.id));
//     if (!service) 
//         return res.status(404).send("Service not found");

//     // Examine the accept header
//     const accept = req.headers.accept || "";

//     // If the client wants JSON, send it. Otherwise render the serviceInfo page
//     if (accept.includes("application/json")) 
//         res.json(service);
//     else 
//         res.render("serviceInfo", { service, admin: req.session.admin, profileId: req.session.userId });
// });





// // ---------------------------------------------------------------------------------
// // Handle the updating of a service's Name, Service Fee or Minimum Order information
// // ---------------------------------------------------------------------------------
// app.put("/services/:sID/info", userAuth, adminAuth, async (req, res) => {
//     console.log("Request for service info for service " + req.params.sID);
//     const sID = parseInt(req.params.sID);
//     // const service = streamingServices.find(s => s.id === sID);

//     // Remove blank fields
//     for(const field in req.body){
//         if(!(req.body[field])){
//             delete req.body[field];
//         }
//     }

//     const result = await updateService(sID, req.body);

//     // If anything went wrong while updating service Info
//     if (!result) 
//         return res.status(404).json({ error: "Error updating service" });


//     const service= await getService(sID);
//     // Reply with the JSON response containing a success flag and the entire service data
//     res.json({ success: true, service });
// });


// // ----------------------------------------------------------------
// // Handle adding a movie to a service, which is passed in as a JSON 
// //{ "genre": "Action", "movie": {
// //        "title": "New Adventure",
// //        "description": "Epic mission in outer space.",
// //        "price": 5.99,
// //        "year": 2025 }}
// // ----------------------------------------------------------------
// app.post("/services/:sID/movies", userAuth, adminAuth, async (req, res) => {
//     console.log("Request for adding movie to " + req.params.sID);
//     const sID = parseInt(req.params.sID);
//     let service = await getService(sID);

//     // Make sure the service ID is valid
//     if (!service) 
//         return res.status(404).json({ error: "Service not found" });

//     // Get the genre and the movie from the body
//     const { genre, movie } = req.body;

//     // Handle the case where the genre or movie data is missing
//     if (!genre || !movie) 
//         return res.status(400).json({ error: "Genre and movie required" });

//     // Handle the case where the genre is invalid
//     if (!service.genres[genre]) 
//         return res.status(400).json({ error: "Genre does not exist" });

//     // Find a unique movie ID and set it for the movie object
//     const allMovies = Object.values(service.genres).flat();
//     const maxID = allMovies.reduce((max, m) => Math.max(max, m.id), 0);
//     movie.id = maxID + 1;

//     //adding new movie into list
//     let movieList =  service.genres[genre] //movies in selected genre
//     movieList.push(movie);
    
//     const toUpdate = {
//         ["genres." + genre] : movieList
//     }
        
//     const result = await updateService(sID, toUpdate);

//     // If anything went wrong while updating service Info
//     if (!result) 
//         return res.status(404).json({ error: "Error updating service" });

//     // Reply with the JSON response containing a success flag and the entire service data
//     service = await getService(sID);
//     res.json({ success: true, service });
// });



// // --------------------------------------------------------------------------------------
// // Handle adding a genre to a service, which is passed in as a JSON { "genre": "Sci-Fi" }
// // --------------------------------------------------------------------------------------
// app.post("/services/:sID/genres", userAuth, adminAuth, async(req, res) => {
//     console.log("Request for adding genre to " + req.params.sID);
//     const sID = parseInt(req.params.sID);
//     let service = await getService(sID);

//     // Make sure the service ID is valid
//     if (!service) 
//         return res.status(404).json({ error: "Service not found" });

//     // Make sure the name is not empty
//     const genreName = req.body.genre?.trim();
//     if (!genreName) 
//         return res.status(400).json({ error: "Genre name required" });

//     // Make sure thet genre is not already there
//     if (service.genres[genreName]) 
//         return res.status(400).json({ error: "Genre already exists" });

//     // Add the genre with an empty array of movies
//     const toUpdate = {
//         ["genres." + genreName] : []
//     }

//     const result = await updateService(sID, toUpdate);

//     // If anything went wrong while updating service Info
//     if (!result) 
//         return res.status(404).json({ error: "Error updating service" });

//     // Reply with the JSON response containing a success flag and the entire service data
//     service = await getService(sID);
//     res.json({ success: true, service });
// });


// // -----------------------------------------------------
// // Handle the deleting of a movie with the given movieID
// // -----------------------------------------------------
// app.delete("/services/:sID/movies/:movieID", userAuth, adminAuth, async(req, res) => {
//     console.log("Request for deleting movie " + req.params.movieID + " from service" + req.params.sID);
//     const sID = parseInt(req.params.sID);
//     const movieID = parseInt(req.params.movieID);

//     // Make sure the service ID is valid
//     let service = await getService(sID);
//     if (!service) 
//         return res.status(404).json({ error: "Service not found" });

//     let deleted = false;

//     // Go through each genre to find the movie
//     let movieList = service.genres; //every movie for service

//     for (const genre in movieList) {
//         // Go through the movies in the array for that genre and keep all that do not have this movie ID
//         const originalLength = movieList[genre].length;
//         movieList[genre] = movieList[genre].filter(m => m.id !== movieID);

//         // If a movie was removed, it must have matched that ID, flag as having been deleted
//         if (movieList[genre].length < originalLength) 
//             deleted = true;
//     }

//     // If the movie ID was not found, return an error
//     if (!deleted) 
//         return res.status(404).json({ error: "Movie not found" });


    
//     const toUpdate = {
//         "genres" : movieList
//     }
        
//     const result = await updateService(sID, toUpdate);

//     // If anything went wrong while updating service Info
//     if (!result) 
//         return res.status(404).json({ error: "Error updating service" });

//     // Reply with the JSON response containing a success flag and the entire service data
//     service = await getService(sID);
//     res.json({ success: true, service });

// });


// // ---------------------------------------------------
// // Handle the deleting of a service with the given sID
// // ---------------------------------------------------
// app.delete("/services/:sID", userAuth, adminAuth, async(req, res) => {
//     console.log("Request for deleting service " + req.params.sID);
//     const sID = parseInt(req.params.sID);

//     // Make sure the service ID is valid
//     const service = getService(sID);
//     if (!service) 
//         return res.status(404).json({ error: "Service not found" });

//     // Remove the service
//     let result = await db.collection("services").deleteOne({id: sID});

   
//     if(result.deletedCount===0) return res.status(404).json({ error: "Error removing  service" });
//     // Reply with the JSON response containing a success flag

//     res.json({ success: true });
// });


// // ----------------------------------
// // Handle the adding of a new service
// // ----------------------------------
// app.post("/services", userAuth, adminAuth, async(req, res) => {
//     console.log("Request adding a service " + req.body.name);

//     // Make sure that a name was provided
//     const { name } = req.body;
//     if (!name) 
//         return res.status(400).json({ error: "Service name required" });

//     // Find the max existing ID
//     const lastService = await db.collection("services").findOne({}, {sort: {id: -1}});

//     //increment id
//     const nextId = lastService ? lastService.id + 1: 1;


//     // Create a new service object
//     const newService = {
//         id: nextId,
//         name: name,
//         minOrder: 0,
//         serviceFee: 0,
//         genres: {}
//     };

//     // Add the streaming service
//     let result = await db.collection("services").insertOne(newService);

   
//     if(!(result.insertedId)) return res.status(500).json({ error: "Error adding service" });

//     // Reply with the JSON response containing a success flag and the new service data
//     res.json({ success: true, service: newService });
// });


// --------------------------------
// Handle anything else as an error
// --------------------------------
app.use((req, res) => {
    res.status(404).send("Not Found");
});

// Start server

async function main(){
    app.listen(PORT);
    console.log(`Server running on http://localhost:${PORT}`);
}


main();

