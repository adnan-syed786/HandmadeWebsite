import React, { useMemo, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useCart } from '../context/useCart';
import { useAuth } from '../context/useAuth';
import { apiUrl } from '../config/api';
import { Navigate } from 'react-router-dom';

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user, token } = useAuth();

  const [step, setStep] = useState(1);
  const [shipping, setShipping] = useState(() => ({
    name: user?.name || '',
    address: user?.address || '',
    city: user?.city || '',
    zipCode: user?.zipCode || '',
    phoneNumber: user?.phoneNumber || '',
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [placedTotal, setPlacedTotal] = useState(0);

  const orderItems = useMemo(() => items.map(({product, quantity, size}) => ({ product: product._id, size, quantity })), [items]);

  async function placeOrder() {
    const res = await fetch(apiUrl('/api/orders'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', authToken: token },
      body: JSON.stringify({ 
        products: orderItems, 
        shippingAddress: shipping, 
        paymentMethod: 'cod',
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.errors?.[0]?.msg || 'Failed to create order');
    return data;
  }

  async function pay(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // Only Cash on Delivery - no payment processing needed
      const order = await placeOrder();
      setPlacedTotal(order.totalAmount);
      clearCart();
      setSuccess('Order placed successfully! Pay cash on delivery.');
      setStep(3);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!items.length && step !== 3) return <Navigate to="/cart" replace />;

  return (
    <div>
      <Header />
      <section className="p-6 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Checkout</h1>
        {step === 1 && (
          <form className="space-y-4" onSubmit={event => { event.preventDefault(); setError(''); setStep(2); }}>
            <h2 className="text-xl font-semibold">Shipping Address</h2>
            {['name','address','city','zipCode','phoneNumber'].map((k) => (
              <div key={k}>
                <label htmlFor={`shipping-${k}`} className="block text-sm font-medium mb-1">{{ name: 'Full name', address: 'House number and street', city: 'City', zipCode: 'PIN code', phoneNumber: 'Mobile number' }[k]}</label>
                <input id={`shipping-${k}`} name={k} required
                  type={k === 'phoneNumber' ? 'tel' : 'text'}
                  minLength={k === 'address' ? 5 : ['name', 'city'].includes(k) ? 2 : undefined}
                  maxLength={k === 'address' ? 300 : 100}
                  pattern={k === 'zipCode' ? '[1-9][0-9]{5}' : k === 'phoneNumber' ? '(\\+?91[\\s\\-]?)?[6-9][0-9]{9}' : k === 'address' ? '.*\\S.*\\S.*\\S.*\\S.*\\S.*' : '.*\\S.*\\S.*'}
                  title={k === 'zipCode' ? 'Enter a valid 6-digit PIN code.' : k === 'phoneNumber' ? 'Enter a valid mobile number.' : 'Enter a valid shipping detail.'}
                  autoComplete={{ name: 'name', address: 'street-address', city: 'address-level2', zipCode: 'postal-code', phoneNumber: 'tel' }[k]}
                  className="w-full p-2 border rounded" value={shipping[k]||''} onChange={(e)=>setShipping(s=>({...s,[k]:e.target.value}))} />
              </div>
            ))}
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">Continue to Payment</button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={pay} className="space-y-4">
            <h2 className="text-xl font-semibold">Payment Method</h2>
            <button type="button" onClick={() => setStep(1)} disabled={loading} className="text-blue-600 underline">Edit shipping address</button>
            <p className="text-sm text-gray-600">Prices and stock are confirmed when you place your order.</p>
            
            <div className="p-4 bg-blue-50 border border-blue-200 rounded">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl">💵</span>
                <h3 className="font-semibold text-lg">Cash on Delivery</h3>
              </div>
              <p className="text-gray-700">
                You will pay <strong className="text-blue-600">₹{subtotal.toFixed(2)}</strong> in cash when your order is delivered to your doorstep.
              </p>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold mb-2">Order Summary</h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-lg border-t pt-2">
                  <span>Total to Pay on Delivery:</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {error && <div className="text-red-600 p-3 bg-red-50 rounded">{error}</div>}
            <button 
              disabled={loading} 
              className="w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-60 font-semibold"
            >
              {loading ? 'Processing...' : 'Place Order'}
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="text-center py-8">
            <div className="mb-4 text-6xl">✅</div>
            <div className="p-6 border rounded-lg bg-green-50 text-green-700">
              <h2 className="text-2xl font-bold mb-2">Order Placed Successfully!</h2>
              <p className="text-lg">{success}</p>
              <p className="mt-2 font-semibold">Order total: ₹{placedTotal.toFixed(2)}</p>
              <p className="mt-4 text-gray-600">Thank you for your order. We'll contact you shortly to confirm delivery details.</p>
              <button 
                onClick={() => window.location.href = '/'} 
                className="mt-6 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </section>
      <Footer />
    </div>
  );
}
