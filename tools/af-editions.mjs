import { escapeHtml as h, pagePath, region, renderPage } from "./site-layout.mjs";
import { listReports } from "./research-layout.mjs";

const article = (slug, title, summary) => [title, summary, `/article-${slug}`, "Lees artikel (Engels)"];
const product = (slug, title, summary) => [title, summary, `/store-${slug}`, "Bekyk produk (Engels)"];

const editions = {
  about: {
    title: "Oor Cyber Sec",
    description: "Ons oudit kode, verhard stelsels en toets die platforms waarop organisasies staatmaak. Stephan Botes het die praktyk in Suid-Afrika gestig.",
    groups: [
      ["praktyk", "Die praktyk", [
        ["Van ingenieurswerk na ’n praktyk", "Stephan Botes het Cyber Sec gestig nadat hy honderde oopbronprojekte in onder meer Rust, Go, Python en C gepubliseer het. Ons werk met spanne in finansies, gesondheidsorg, energie en kritieke infrastruktuur.", "/about#team-h", "Ontmoet die span (Engels)"],
        ["Tegniese diepte", "Die ingenieurs wat die omvang met jou vasstel, doen ook die werk. Hulle toets die werklike stelsels en lees die kode waarop jou organisasie staatmaak.", "/af/services", "Verken ons dienste"],
        ["Deursigtige opdragte", "Ons stem vooraf saam oor die omvang, prys, tydlyn en aflewerings. Bevindings sluit herhaalbare bewyse en konkrete herstelstappe in."],
      ]],
      ["metode", "Hoe ’n opdrag verloop", [
        ["Omvang en magtiging", "Ons dokumenteer die toetsgrense en verkry skriftelike toestemming voor ons begin."],
        ["Assessering en verslag", "Ons toets handmatig met doelgemaakte gereedskap en rangskik bevindings volgens hul impak op jou organisasie."],
        ["Hertoetsing", "Nadat jou span die herstelwerk gedoen het, toets ons weer en bevestig watter kwesbaarhede opgelos is.", "/about#quals-h", "Sien ons sertifisering (Engels)"],
      ]],
    ],
  },
  store: {
    title: "Cyber Sec-winkel",
    description: "Blaai deur gereedskap, veldgidse en ingenieursdienste. Die produkbladsye bevat Engelse dokumentasie en pryse in Amerikaanse dollar.",
    jump: true,
    groups: [
      ["offensive", "Gereedskap vir gemagtigde toetsing", [
        product("rustsploit", "Rustsploit", "’n Modulêre Rust-raamwerk vir gemagtigde sekuriteitstoetse."),
        product("openhack", "OpenHack", "’n KI-ondersteunde assesseringsprojek waarvan die werk aan skriftelike toetsreëls gebind is."),
        product("arcticfox-c3", "Arcticfox C3", "Navorsingsprogrammatuur vir die assessering van netwerkopsporing."),
        product("rustforce", "Rustforce", "’n Hulpmiddel vir gemagtigde assessering van netwerkdienste."),
      ]],
      ["defense", "Opsporing en reaksie", [
        product("wazuh-installer", "Wazuh Installer", "Herhaalbare installasie en opstelling van Wazuh met Docker."),
        product("elastacat", "Elastacat", "Gereedskap waarmee sekuriteitspanne met Elasticsearch-data kan werk."),
        product("cau", "CAU", "’n Enjin om wanware op te spoor en lêers te ontleed."),
        product("p2soc", "p2soc", "’n Vertoonpaneel vir ’n sekuriteitsbedryfsentrum."),
      ]],
      ["recon", "Assessering en verwysings", [
        product("recon-toolkit", "Recon Toolkit", "’n Stel hulpmiddels om blootgestelde dienste tydens ’n gemagtigde opdrag in kaart te bring."),
        product("advanced-shodan", "Advanced Shodan Queries", "’n Engelse verwysingsgids vir die ondersoek van openbare netwerkblootstelling."),
        product("cardsz", "Cardsz", "Verwysingsmateriaal vir gemagtigde RFID- en NFC-assesserings."),
        product("hardening-guides", "Verhardings- en veldgidse", "Praktiese notas vir stelselverharding en sekuriteitstoetsing."),
      ]],
      ["ai", "KI en outomatisering", [
        product("peregrine", "Peregrine", "Infrastruktuur vir die uitvoering van plaaslike taalmodelle."),
        product("onlyoffice-mcp", "OnlyOffice MCP Server", "’n Integrasie vir die outomatisering van dokumenttake in OnlyOffice."),
      ]],
      ["engagements", "Betaalde opdragte", [
        ["Implementering en onderhoud", "Ons kan gereedskap ontplooi, dit vir jou omgewing verhard en ondersteuning of pasgemaakte modules lewer.", "/store#engagements", "Bekyk pryse en omvang (Engels)"],
        ["Sekuriteitsassesserings", "Vra oor ’n webtoets met ’n vaste omvang, ’n kode-oudit, ’n verskafferbeoordeling of ’n opsporingsprojek met oorhandiging.", "/af/contact", "Bespreek ’n opdrag"],
      ]],
    ],
  },
  tools: {
    title: "Cyber Sec se gereedskap",
    description: "Blaai deur ons oopbronprojekte vir gemagtigde assessering, opsporing, verharding en integrasie. Projekdokumentasie is in Engels.",
    jump: true,
    groups: [
      ["assessment", "Gemagtigde assessering", [
        ["Quicmap", "’n Netwerkhulpmiddel vir gemagtigde diensontdekking.", "/tools#offensive-h", "Bekyk dokumentasie (Engels)"],
        ["Rustsploit, Rustforce en OpenHack", "Oopbronprojekte vir sekuriteitsassessering binne ’n ooreengekome omvang.", "/tools#offensive-h", "Bekyk projekte (Engels)"],
        ["ArcticFox-C3", "Navorsingsinfrastruktuur waarmee opsporingspanne netwerkgedrag kan bestudeer.", "/tools#c2-h", "Bekyk die projek (Engels)"],
      ]],
      ["blue", "Opsporing, verharding en monitering", [
        ["CAU en Elastacat", "Gereedskap vir wanware-opsporing en die ontleding van Elasticsearch-data.", "/tools#blue-h", "Bekyk projekte (Engels)"],
        ["Wazuh Installer en p2soc", "Hulpmiddels om monitering te ontplooi en sekuriteitsgebeure in ’n bedryfsentrum te vertoon.", "/tools#blue-h", "Bekyk projekte (Engels)"],
        ["Windows-verharding", "Notas en hulpmiddels om die blootstelling van Windows-stelsels te beperk.", "/tools#blue-h", "Bekyk die projek (Engels)"],
      ]],
      ["infra", "Werkverrigting en integrasie", [
        ["Peregrine en OnlyOffice MCP Server", "Ons projekte vir plaaslike modeluitvoering en dokumentintegrasie.", "/tools#infra-h", "Bekyk projekte (Engels)"],
        ["Assessering en veldgidse", "Verwysings oor RFID, NFC en openbare netwerkblootstelling.", "/tools#ref-h", "Bekyk verwysings (Engels)"],
      ]],
    ],
  },
  resources: {
    title: "Insigte en hulpbronne",
    description: "Afrikaanse opsommings van ons artikels oor assessering, opsporing, insidentreaksie en sekuriteitsnavorsing. Die volledige artikels is in Engels.",
    groups: [
      ["featured", "Uitgesoekte artikels", [
        article("2026-security-landscape", "Die ondernemingsekuriteitslandskap in 2026", "Waar sekuriteitspanne hul aandag kan vestig wanneer hul stelsels, verskaffers en ontwikkelingsprosesse saam verander."),
        article("beyond-the-scanner", "Wat ’n skandeerder miskyk", "Waarom handmatige toetsing nodig bly om foute in toepassingslogika en die samestelling van stelsels raak te sien."),
        article("compliance-to-security", "Van nakoming na werkende sekuriteit", "Hoe om nakomingsvereistes aan praktiese kontroles en toetsbare bewyse te koppel."),
      ]],
      ["library", "Artikelbiblioteek", [
        article("detection-engineering-program", "Bou ’n opsporingsprogram", "Van ’n dreigingsmodel en bruikbare logdata tot reëls wat ’n span kan toets en onderhou."),
        article("supply-chain-assessment", "Beoordeel die verskaffingsketting", "Hoe om afhanklikhede, bouprosesse en verskafferrisiko in een assessering te ondersoek."),
        article("ir-tabletop-exercises", "Tafelbladoefeninge vir insidentreaksie", "Oefensessies waarmee spanne kommunikasie, besluitneming en verantwoordelikhede kan toets."),
        article("passwordless-double-totp", "Kan twee tydgebonde kodes ’n wagwoord vervang?", "Wat die Dubbel-TOTP-studie bevind het oor tydsberekening, rekeningbeskerming en moontlike gebruik."),
        article("reverse-engineering-vpn", "Sekuriteitsnavorsing oor ’n ondernemings-VPN", "’n Oorsig van die navorsingsmetode en die proses vir verantwoordelike bekendmaking."),
        article("rust-offensive-tooling", "Geheueveilige sekuriteitsgereedskap in Rust", "Waarom die span Rust vir sekuriteitsprogrammatuur gebruik en wat dit vir onderhoud beteken."),
        article("red-team-playbook", "Beplan ’n gemagtigde rooispanoefening", "Hoe omvang, kommunikasie en ’n duidelike verslag ’n oefening bruikbaar maak."),
      ]],
      ["advisories", "Dreigings en reaksie", [
        article("ransomware-healthcare", "Losprysware in gesondheidsorg", "Waarom die sektor geteiken word en watter kontroles ’n span kan help om voor te berei."),
        article("critical-cve-triage", "Prioritiseer ’n kritieke kwesbaarheid", "Gebruik werklike blootstelling en besigheidsimpak om dringende herstelwerk te bepaal."),
        article("apt-threat-actor-patterns", "Patrone by staatsgesteunde dreigingsgroepe", "Gedragspatrone wat verdedigers kan gebruik om hul monitering en opsporing te verbeter."),
      ]],
    ],
  },
  research: {
    title: "Navorsing en tegniese verslae",
    description: "Lees ons navorsingsopsommings en kry toegang tot die oorspronklike verslae, PDF’s en bronkode. Die volledige verslae is in Engels.",
    groups: [
      ["reports", "Alle verslae", [
        ["Dynamic Context Runtime", "Hoe ’n taalmodel uit ’n lang geskiedenis ’n kleiner, toepaslike werkstel kan saamstel. Die verslag bevat ’n Rust-implementering, herhaalbare metings en ’n bespreking van die beperkings.", "/research-dcr-bounded-attention", "Lees verslag (Engels)", "/papers/dcr-bounded-attention.pdf"],
        ["Wagwoordlose aanmelding met Dubbel-TOTP", "’n Uitvoerbaarheidstudie oor twee onafhanklike, tydgebonde kodes. Dit ondersoek hoeveel beskerming die tweede kode bied en hoe klokafwyking die resultate beïnvloed.", "/research-double-totp-passwordless", "Lees verslag (Engels)", "/papers/double-totp-passwordless.pdf"],
      ]],
      ["standards", "Hoe ons navorsing publiseer", [
        ["Herhaalbare resultate", "Die verslae beskryf die data en eksperimente agter die tabelle en figure, sodat lesers die resultate kan nagaan."],
        ["Toegang tot die bronkode", "Die implementering word saam met die navorsing beskikbaar gestel waar dit van toepassing is."],
        ["Beperkings en negatiewe resultate", "Ons meld ook waar ’n metode nie gehelp het nie en onder watter omstandighede die bevindings getoets is."],
      ]],
    ],
  },
  learning: {
    title: "Leer oor kubersekuriteit",
    description: "Opleiding en verwysings om jou kennis van netwerke, bedryfstelsels en kubersekuriteit uit te bou. Die bronne is in Engels.",
    groups: [
      ["start", "Begin met die grondbeginsels", [
        ["Professor Messer", "Gratis videolesse vir CompTIA A+, Network+ en Security+. Bou eers ’n stewige begrip van rekenaars, netwerke en risikobestuur.", "https://www.youtube.com/@professormesser", "Besoek die kanaal (Engels)"],
      ]],
      ["deeper", "Bou verder op jou kennis", [
        ["Veldgidse", "Vind verwysings oor sekuriteitstoetsmetodes en die monitering van ingeboude stelselnutsprogramme.", "/learning#deeper-h", "Sien die hulpbronne (Engels)"],
        ["Toegepaste leer", "Ons artikels verduidelik hoe om opsporing te ontwerp, ’n insidentreaksieplan te oefen en verskafferrisiko te beoordeel.", "/af/resources", "Blaai deur artikels"],
      ]],
      ["ai", "KI-navorsing", [
        ["Unifur verduidelik", "’n Video oor Unifur, ons oopbronprojek in Rust wat neurale netwerke blok vir blok oplei.", "/learning-ai-research", "Kyk na die video (Engels)"],
      ]],
    ],
  },
  facts: {
    title: "Probleme in kubersekuriteit",
    description: "Praktiese probleme wat sekuriteitspanne raak, van nakomingsoudits tot aanstellings en die gebruik van outomatiese gereedskap.",
    groups: [
      ["struggles", "Wat spanne ervaar", [
        ["Nakoming en werklike sekuriteit", "’n Oudit kan bewys dat dokumentasie bestaan. Toets ook wat op die netwerk loop en wat gebeur as ’n kontrole faal."],
        ["Sertifikate en vaardigheid", "’n Sertifikaat is een aanduiding van kennis. Gee kandidate ook die kans om hul werk in kode of ’n praktiese oefening te wys."],
        ["Toegang tot beginsposte", "Wanneer ’n junior pos jare se senior ervaring vereis, kry bekwame nuwe mense selde die kans om te begin."],
        ["Aanstellingsprosesse", "Sleutelwoordfilters en vasvrae kan praktiese vaardighede miskyk. ’n Kort taak wat by die pos pas, gee ’n beter voorbeeld van die werk."],
        ["Afhanklikheid van skandeerders", "Skandeerders help om groot oppervlaktes te dek, maar mis dikwels toepassingslogika en probleme wat eers in kombinasie saak maak."],
        ["Bewese werk word misgekyk", "Gepubliseerde navorsing, werkende projekte en bevindings uit die praktyk is ook bewyse van wat iemand kan doen."],
      ]],
    ],
  },
};

function card([title, description, href, label, pdf]) {
  const link = href ? `<a class="res-link" href="${h(href)}"${label.includes("(Engels)") ? ' hreflang="en"' : ""}>${h(label)} <span aria-hidden="true">&rarr;</span></a>` : "";
  return `        <article class="card resource-card reveal">
          <h3>${h(title)}</h3>
          <p>${h(description)}</p>${link ? `
          <div class="report-links">${link}${pdf ? `
            <a class="res-link" href="${h(pdf)}" download>Laai PDF af (Engels) <span aria-hidden="true">&darr;</span></a>` : ""}</div>` : ""}
        </article>`;
}

const factsForm = `  <section class="section section-alt" id="share" aria-labelledby="share-h">
    <div class="wrap share-grid">
      <div class="share-copy reveal">
        <h2 id="share-h">Deel ’n probleem uit jou eie werk</h2>
        <p class="section-sub">Vertel ons van ’n oudit, aanstellingsproses of sekuriteitsmaatreël wat in die praktyk misluk het. Ons kan ’n bydrae anoniem publiseer, tensy jy anders aandui.</p>
      </div>
      <form class="contact-form card reveal" data-mailto="stephan@cybersec.org.za" data-subject="Kubersekuriteitsprobleem" data-endpoint="https://api.web3forms.com/submit">
        <input type="hidden" name="access_key" value="e7f25432-ae50-4919-8d1b-d451c5df7eb6" />
        <input type="hidden" name="subject" value="Kubersekuriteitsprobleem (AF)" />
        <input type="hidden" name="from_name" value="Cyber Sec Website" />
        <div class="field"><label for="s-name">Naam (opsioneel)</label><input id="s-name" name="name" autocomplete="name" /></div>
        <div class="field"><label for="s-email">E-pos (opsioneel)</label><input id="s-email" name="email" type="email" autocomplete="email" /></div>
        <div class="field"><label for="s-msg">Jou ervaring</label><textarea id="s-msg" name="message" rows="7" required></textarea></div>
        <button class="btn btn-primary btn-block" type="submit">Stuur bydrae</button>
        <p class="form-status" role="status"></p>
      </form>
    </div>
  </section>`;

export function renderEditions(reports, stamps) {
  return Object.entries(editions).map(([page, { title, description, groups, jump }]) => {
    const sections = groups.map(([id, heading, cards], index) => {
      const afReports = page === "research" && id === "reports" ? `\n        ${region("published-research", listReports(reports, "af")).replaceAll("\n", "\n        ")}` : "";
      return `  <section class="section${index % 2 ? " section-alt" : ""}" id="${id}" aria-labelledby="${id}-h">
    <div class="wrap">
      <header class="section-head reveal"><h2 id="${id}-h">${h(heading)}</h2></header>
      <div class="resource-grid">${afReports}
${cards.map(card).join("\n")}
      </div>
    </div>
  </section>`;
    });
    const jumps = groups.map(([id, heading]) => `<a href="#${id}">${h(heading)}</a>`).join("\n          ");
    const main = `  <section class="page-hero">
    <div class="wrap">
      <h1>${h(title)}</h1>
      <p class="page-sub">${h(description)}</p>${jump ? `
      <nav class="cat-nav" aria-label="Afdelings">${jumps}</nav>` : ""}
    </div>
  </section>
${sections.join("\n")}${page === "facts" ? `\n${factsForm}` : ""}
  <section class="page-cta" aria-labelledby="contact-h">
    <div class="wrap">
      <h2 id="contact-h">Praat met Cyber Sec</h2>
      <a class="btn btn-primary" href="${pagePath("contact", "af")}">Kom in kontak <span aria-hidden="true">&rarr;</span></a>
    </div>
  </section>`;
    return [page, renderPage({ page, lang: "af", title, description, main, stamps })];
  });
}
