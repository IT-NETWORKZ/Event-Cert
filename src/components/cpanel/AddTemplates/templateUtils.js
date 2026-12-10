// Finds the template id in an API row, whatever the field is called
export const getTemplateId = (t) => {
  if (!t || typeof t !== 'object') return undefined;
  const keys = Object.keys(t);
  const norm = (k) => k.toLowerCase().replace(/_/g, '');

  const exact = keys.find((k) => ['templateid', 'id'].includes(norm(k)));
  if (exact) return t[exact];

  const fuzzy = keys.find(
    (k) => norm(k).endsWith('id') && norm(k).includes('template') && !norm(k).includes('admin')
  );
  if (fuzzy) return t[fuzzy];

  const any = keys.find(
    (k) => norm(k).endsWith('id') && !norm(k).includes('admin') && !norm(k).includes('user')
  );
  return any ? t[any] : undefined;
};

// case-insensitive field lookup: pickField(row, 'templateName', 'name')
export const pickField = (obj, ...keys) => {
  const map = {};
  Object.keys(obj || {}).forEach((k) => {
    map[k.toLowerCase().replace(/_/g, '')] = obj[k];
  });
  for (const k of keys) {
    const v = map[k.toLowerCase().replace(/_/g, '')];
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
};

export const isTrue = (v) => [true, 1, '1', 'true', 'True', 'TRUE'].includes(v);