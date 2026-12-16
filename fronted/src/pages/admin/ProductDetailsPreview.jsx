import React from 'react';

export default function ProductDetailsPreview({ form }) {
  const features = form.features.split(/\r?\n/).map(item => item.trim()).filter(Boolean);
  return <div>
    <p><strong>{Number(form.price || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</strong>
      {Number(form.originalPrice) > Number(form.price) && <> <del>₹{Number(form.originalPrice).toLocaleString('en-IN')}</del></>}
    </p>
    <p>{form.description}</p>
    {features.length > 0 && <ul>{features.map((feature, index) => <li key={index}>{feature}</li>)}</ul>}
    <dl>
      {[
        ['Material', form.material], ['Sizes', form.sizes], ['Unavailable sizes', form.unavailableSizes],
        ['Size guide', form.sizeGuide], ['Care', form.careInstructions],
      ].filter(([, value]) => value).map(([label, value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}
    </dl>
    <p>{Number(form.stock) > 0 ? `${form.stock} in stock` : 'Out of stock'}</p>
    <small>Customer ratings appear after reviews are submitted.</small>
  </div>;
}
