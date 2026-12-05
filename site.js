const R = window.RELEASE, $ = id => document.getElementById(id);
if (R) {
  $("ver").textContent = R.version;
  $("size").textContent = (R.bytes / 1048576).toFixed(1) + " MB";
  $("sha").textContent = R.sha256;
}
if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
  $("phone").hidden = false;
  $("get").parentElement.hidden = true;
  $("copy").onclick = () => navigator.clipboard.writeText(location.href).then(() => $("copy").textContent = "Nusxalandi");
}
$("get").addEventListener("click", () => {
  $("label").textContent = "Yuklanmoqda";
  setTimeout(() => $("label").textContent = "Download", 3000);
});

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const header = document.querySelector("header"), shot = document.querySelector(".shot");
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("bar").style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  header.classList.toggle("solid", scrollY > 40);
  if (!calm) {
    const top = shot.getBoundingClientRect().top / innerHeight;
    shot.style.setProperty("--tilt", Math.max(0, Math.min(1, top - .15)) * 18 + "deg");
  }
}
addEventListener("scroll", onScroll, {passive: true});
addEventListener("resize", onScroll);
onScroll();

for (const card of document.querySelectorAll("article, .contact"))
  card.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--x", e.clientX - r.left + "px");
    card.style.setProperty("--y", e.clientY - r.top + "px");
  });

if (!calm && "IntersectionObserver" in window) {
  const seen = new IntersectionObserver(list => list.forEach(x => {
    if (x.isIntersecting) { x.target.classList.add("in"); seen.unobserve(x.target); }
  }), {threshold: .08});
  document.querySelectorAll("#info h2, #info article, #info ul, #info details, #info h2 + p, .shot, #download .card, #aloqa h2, .contact").forEach((el, i) => {
    el.classList.add("rv");
    el.style.transitionDelay = el.matches("article, .contact") ? (i % 3) * 90 + "ms" : "0ms";
    seen.observe(el);
  });
  // uchqunlar: faqat bosh ekran ko'rinib turganda chiziladi
  const c = $("embers"), g = c.getContext("2d");
  let w, h, on = true, sparks = [];
  const born = any => ({x: Math.random() * w, y: any ? Math.random() * h : h + 8, r: Math.random() * 1.8 + .5,
                        v: Math.random() * .6 + .25, p: Math.random() * 6.3});
  function size() { w = c.width = c.clientWidth; h = c.height = c.clientHeight; sparks = Array.from({length: w < 700 ? 28 : 70}, () => born(true)); }
  function draw() {
    if (!on) return;
    g.clearRect(0, 0, w, h);
    sparks.forEach((s, i) => {
      s.y -= s.v; s.p += .02; s.x += Math.sin(s.p) * .35;
      g.fillStyle = `rgba(255,${140 + (i % 5) * 18},70,${Math.max(0, Math.min(.85, s.y / h))})`;
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
      if (s.y < -8) sparks[i] = born(false);
    });
    requestAnimationFrame(draw);
  }
  addEventListener("resize", size); size(); draw();
  new IntersectionObserver(([x]) => { const was = on; on = x.isIntersecting; if (on && !was) draw(); }).observe($("home"));
}
