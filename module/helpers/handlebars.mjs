export function registerHandlebarsHelpers() {
  Handlebars.registerHelper("btEq", (a, b) => a === b);
  Handlebars.registerHelper("btNeq", (a, b) => a !== b);
  Handlebars.registerHelper("btGt", (a, b) => Number(a) > Number(b));
  Handlebars.registerHelper("btGte", (a, b) => Number(a) >= Number(b));
  Handlebars.registerHelper("btAnd", (a, b) => Boolean(a && b));
  Handlebars.registerHelper("btOr", (a, b) => Boolean(a || b));
  Handlebars.registerHelper("btAdd", (a, b) => Number(a) + Number(b));
  Handlebars.registerHelper("btStripHtml", (html) => {
    if (!html) return "";
    return String(html).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  });
}
