// Preserve bookmarks to the former demos on the projects overview.
const projectAnchor = location.hash.slice(1);
if (['n8n', 'flow-booking', 'flow-tech', 'cnc'].includes(projectAnchor)) {
  const page = projectAnchor === 'cnc' ? 'cnc' : 'n8n';
  location.replace(page + '-' + document.documentElement.lang + '.html' + location.search + location.hash);
}
