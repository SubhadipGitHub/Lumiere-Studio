// MUST be the first module evaluated (it is the first import in main.js and has no imports).
// Module scripts run after parsing and before any other app code touches the DOM, so this is the
// untouched built page: the template for editable copies (see io/project.js buildEditableHtml).
export const PRISTINE_HTML = document.documentElement.outerHTML;
