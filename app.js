const menu = document.querySelector("#menu");
const nav = document.querySelector("#nav");
menu?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
});
nav?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("open")));

const buttons = document.querySelectorAll(".filter");
const cards = document.querySelectorAll(".article");
const empty = document.querySelector("#empty");
function filterArticles(category) {
  let count = 0;
  cards.forEach(card => {
    const show = category === "全部" || card.dataset.category === category;
    card.classList.toggle("hidden", !show);
    if (show) count++;
  });
  empty?.classList.toggle("hidden", count > 0);
  buttons.forEach(button => button.classList.toggle("active", button.dataset.filter === category));
}
buttons.forEach(button => button.addEventListener("click", () => filterArticles(button.dataset.filter)));
document.querySelectorAll(".cat").forEach(card => card.addEventListener("click", () => filterArticles(card.dataset.cat)));
