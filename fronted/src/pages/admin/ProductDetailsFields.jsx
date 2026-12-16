import React from 'react';

export default function ProductDetailsFields({ form, update, prefix }) {
  return <>
    <div className="admin-field">
      <label htmlFor={`${prefix}-originalPrice`}>Original price (₹)</label>
      <input id={`${prefix}-originalPrice`} type="number" min={form.price || '0.01'} step="0.01" value={form.originalPrice} onChange={update('originalPrice')} placeholder="Optional price before discount" />
    </div>
    <div className="admin-field">
      <label htmlFor={`${prefix}-material`}>Material</label>
      <input id={`${prefix}-material`} value={form.material} onChange={update('material')} placeholder="e.g. Cotton, Clay or Wood" />
    </div>
    <div className="admin-field">
      <label htmlFor={`${prefix}-sizes`}>Available size options</label>
      <input id={`${prefix}-sizes`} value={form.sizes} onChange={update('sizes')} placeholder="e.g. Small, Medium, Large" />
      <small>Separate size options with commas. Leave blank for products without sizes.</small>
    </div>
    <div className="admin-field">
      <label htmlFor={`${prefix}-unavailableSizes`}>Unavailable sizes</label>
      <input id={`${prefix}-unavailableSizes`} value={form.unavailableSizes} onChange={update('unavailableSizes')} placeholder="e.g. Large" />
      <small>Use names from the size options above, separated by commas.</small>
    </div>
    {[
      ['sizeGuide', 'Size guide / dimensions', 'Measurements and guidance for choosing a size'],
      ['features', 'Key features', 'Enter one feature per line'],
      ['careInstructions', 'Care instructions', 'How to clean, store and care for this product'],
    ].map(([key, label, placeholder]) => <div className="admin-field full" key={key}>
      <label htmlFor={`${prefix}-${key}`}>{label}</label>
      <textarea id={`${prefix}-${key}`} value={form[key]} onChange={update(key)} placeholder={placeholder} />
    </div>)}
  </>;
}
