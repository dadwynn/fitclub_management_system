//handle user dashboard page
const addGoalBtn = document.getElementById("addGoal");

//unhides 
addGoalBtn.addEventListener("click", () => {
    const newGoalRow = document.getElementById("newGoal");
    newGoalRow.classList.toggle("hidden")
    addGoalBtn.classList.toggle("hidden");

});
