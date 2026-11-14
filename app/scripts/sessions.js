//handle pt sessions page
const bookSeshBtn = document.getElementById("bookSession");
const cancel = document.getElementById("cancelAdd");


//unhides 
bookSeshBtn.addEventListener("click", () => {
    const newSeshRow = document.getElementById("newSession");
    newSeshRow.classList.toggle("hidden")
    bookSeshBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden")

});


cancel.addEventListener("click", () => {
    const newSeshRow = document.getElementById("newSession");
    newSeshRow.classList.toggle("hidden")
    bookSeshBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden")

});
