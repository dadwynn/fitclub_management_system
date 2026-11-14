//handle user dashboard page
const addGoalBtn = document.getElementById("addGoal");
const cancel = document.getElementById("cancelAdd");

//unhides 
addGoalBtn.addEventListener("click", () => {
    const newGoalRow = document.getElementById("newGoal");
    
    newGoalRow.classList.toggle("hidden")
    addGoalBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden");

});


//hides
cancel.addEventListener("click", () => {
    const newGoalRow = document.getElementById("newGoal");
    
    newGoalRow.classList.toggle("hidden")
    addGoalBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden");

});