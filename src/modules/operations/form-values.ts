export const textField = (form: FormData, key: string) =>
  String(form.get(key) ?? '').trim();
