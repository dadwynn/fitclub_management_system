//handle pt sessions page
const newBtn = document.getElementById("newReqBtn");
const cancel = document.getElementById("cancel")
const clo = document.getElementById("closeReqBtn")
const cancelClose = document.getElementById("cancelClose")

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


//when clicking close request button, form appears
clo.addEventListener("click", () => {
    const closeForm = document.getElementById("close");
    closeForm.classList.toggle("hidden")
    clo.classList.toggle("hidden");

});

//hides form upon clicking cancel
cancelClose.addEventListener("click", () => {
    const closeForm = document.getElementById("close");
    closeForm.classList.toggle("hidden")
    clo.classList.toggle("hidden");

});