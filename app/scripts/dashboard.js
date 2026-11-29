//handle user dashboard page
const addGoalBtn = document.getElementById("addGoal");
const cancel = document.getElementById("cancelAdd");

//when clicking the add goal button, a new form row appears
addGoalBtn.addEventListener("click", () => {
    const newGoalRow = document.getElementById("newGoal");
    
    newGoalRow.classList.toggle("hidden")
    addGoalBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden");

});


//hides new row upon clicking cancel
cancel.addEventListener("click", () => {
    const newGoalRow = document.getElementById("newGoal");
    
    newGoalRow.classList.toggle("hidden")
    addGoalBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden");

});