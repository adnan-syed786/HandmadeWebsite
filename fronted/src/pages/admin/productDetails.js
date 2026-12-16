export const emptyProductDetails = {
  originalPrice: '', material: '', careInstructions: '', sizeGuide: '',
  sizes: '', unavailableSizes: '', features: '',
};

export function detailsFromProduct(product) {
  return Object.fromEntries(Object.keys(emptyProductDetails).map(key => [key,
    Array.isArray(product[key]) ? product[key].join(key === 'features' ? '\n' : ', ') : product[key] ?? '',
  ]));
}

export function appendProductDetails(formData, form) {
  for (const key of Object.keys(emptyProductDetails)) {
    const value = form[key];
    formData.set(key, ['sizes', 'unavailableSizes', 'features'].includes(key)
      ? JSON.stringify([...new Set(value.split(key === 'features' ? /\r?\n/ : ',').map(item => item.trim()).filter(Boolean))])
      : String(value).trim());
  }
}
