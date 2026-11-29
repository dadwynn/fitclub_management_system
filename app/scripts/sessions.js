//handle pt sessions page
const bookSeshBtn = document.getElementById("bookSession");
const cancel = document.getElementById("cancelAdd");


//when clicking book session button, a form row appears to add new session details   
bookSeshBtn.addEventListener("click", () => {
    const newSeshRow = document.getElementById("newSession");
    newSeshRow.classList.toggle("hidden")
    bookSeshBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden")

});

//hides new row upon clicking cancel
cancel.addEventListener("click", () => {
    const newSeshRow = document.getElementById("newSession");
    newSeshRow.classList.toggle("hidden")
    bookSeshBtn.classList.toggle("hidden");
    cancel.classList.toggle("hidden")

});
