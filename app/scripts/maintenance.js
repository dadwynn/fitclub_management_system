//handle pt sessions page
const newBtn = document.getElementById("newReqBtn");
const cancel = document.getElementById("cancel")

//when clicking new request button, a form appears to open maintenance request  
newBtn.addEventListener("click", () => {
    const reqForm = document.getElementById("newReq");
    reqForm.classList.toggle("hidden")
    newBtn.classList.toggle("hidden");

});

//hides form upon clicking cancel
cancel.addEventListener("click", () => {
    const reqForm = document.getElementById("newReq");
    reqForm.classList.toggle("hidden")
    newBtn.classList.toggle("hidden");

});