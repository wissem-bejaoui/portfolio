const sectionRoutes = {"atelier": "experience", "parcours": "experience", "huawei": "experience", "distri": "experience", "flash": "experience", "libya": "experience", "indep": "experience", "projects": "projects", "n8n": "projects", "flow-booking": "projects", "flow-tech": "projects", "competences": "skills", "contact": "contact"};
const section = sectionRoutes[location.hash.slice(1)];
if (typeof section === "string") location.replace(section + "-" + document.documentElement.lang + ".html" + location.search + location.hash);
