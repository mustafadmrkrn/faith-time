// "About this religion" dialog. Texts live in public/religions/<lang>.json (built from content/religions/*.txt).
const BOLUM = ["o", "b", "p", "t"];
const onbellek = {};
const yukle = kod => onbellek[kod] ||= fetch(`religions/${kod}.json`)
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .catch(e => { delete onbellek[kod]; throw e; });

export function initReligions({ $, t, getLang, dinAdi, RENK }) {
  const dg = $("dinDg");
  let acik = null;
  const el = (ad, metin) => { const e = document.createElement(ad); e.textContent = metin; return e; };

  async function ciz() {
    const din = acik, dil = getLang();
    if (!din) return;
    $("dinBar").style.setProperty("--r", RENK[din]);
    $("dinBaslik").textContent = dinAdi(din);
    const govde = $("dinGovde");
    govde.replaceChildren(el("p", "…"));
    let veri, kod = dil;
    try { veri = await yukle(dil); }
    catch {
      try { veri = await yukle("en"); kod = "en"; }
      catch { govde.replaceChildren(el("p", t("yuklenemedi"))); return; }
    }
    if (acik !== din || getLang() !== dil) return;
    const d = veri.religions[din], parcalar = [];
    govde.lang = kod;
    govde.dir = ["ar", "ur"].includes(kod) ? "rtl" : "ltr";
    BOLUM.forEach((k, i) => parcalar.push(el("h3", veri.head[i]), el("p", d[k])));
    parcalar.push(el("h3", veri.head[4]));
    const ul = document.createElement("ul");
    for (const [, ad, aciklama] of d.branches) {
      const li = document.createElement("li");
      li.append(el("strong", ad), el("span", aciklama));
      ul.append(li);
    }
    const not = el("p", veri.head[5]);
    not.className = "soluk";
    govde.replaceChildren(...parcalar, ul, not);
    dg.scrollTop = 0;
  }

  $("dinKapat").onclick = () => dg.close();
  dg.addEventListener("click", e => { if (e.target === dg) dg.close(); });
  return {
    ac(din) { acik = din; dg.showModal(); ciz(); },
    onLanguage() { if (dg.open) ciz(); },
  };
}
