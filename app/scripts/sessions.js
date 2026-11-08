//handle pt sessions page
const bookSeshBtn = document.getElementById("bookSession");

//unhides 
bookSeshBtn.addEventListener("click", () => {
    const newSeshRow = document.getElementById("newSession");
    newSeshRow.classList.toggle("hidden")
    bookSeshBtn.classList.toggle("hidden");

});