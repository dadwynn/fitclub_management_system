//handle pt sessions page
const newBtn = document.getElementById("newReqBtn");
const cancel = document.getElementById("cancel")

//unhides 
newBtn.addEventListener("click", () => {
    const reqForm = document.getElementById("newReq");
    reqForm.classList.toggle("hidden")
    newBtn.classList.toggle("hidden");

});

//unhides 
cancel.addEventListener("click", () => {
    const reqForm = document.getElementById("newReq");
    reqForm.classList.toggle("hidden")
    newBtn.classList.toggle("hidden");

});