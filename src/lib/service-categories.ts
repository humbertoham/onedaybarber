export function serviceCategoryKey(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("es-MX");
}

export function serviceCategories(services: { category?: string | null }[]) {
  const labels = new Map<string, string>();
  for (const { category } of services) {
    const key = category ? serviceCategoryKey(category) : "";
    if (key && category && !labels.has(key)) labels.set(key, category);
  }
  return [...labels].map(([key, label]) => ({ key, label }));
}
