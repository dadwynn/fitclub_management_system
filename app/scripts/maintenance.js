//handle pt sessions page
const newBtn = document.getElementById("newReqBtn");

//unhides 
newBtn.addEventListener("click", () => {
    const reqForm = document.getElementById("newReq");
    reqForm.classList.toggle("hidden")
    newBtn.classList.toggle("hidden");

});