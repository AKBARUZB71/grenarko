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
