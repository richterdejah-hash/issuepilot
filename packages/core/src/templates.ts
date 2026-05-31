export function renderTemplate(template: string, variables: Record<string, string | number | boolean | undefined>): string {
  return template.replaceAll(/{{\s*([\w.-]+)\s*}}/g, (_match, key: string) => {
    const value = variables[key];
    return value === undefined ? "" : String(value);
  });
}
