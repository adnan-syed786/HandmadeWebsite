import { Link } from 'react-router-dom';
import './Reviews.css';

const reviews = [
  { name: 'Sufiya Ansari', image: 'p1.jpeg', age: '2 weeks ago', quote: 'The craftsmanship, ease of ordering, and customer experience on Crafio are beautiful. Everything feels authentic, lovingly made, and built to last.' },
  { name: 'Priya Sharma', image: 'p3.jpg', age: '3 weeks ago', quote: 'A warm, one-of-a-kind online shopping experience. You can see the care in every little detail of Crafio’s service, curation, and community.' },
  { name: 'Aditya', image: 'p2.jpg', age: '1 month ago', quote: 'The website is so easy to navigate, ordering was completely seamless, and everything arrived beautifully packed. I love the care and attention to details.' },
];

export default function Reviews() {
  return (
    <section className="craft-reviews" aria-labelledby="reviews-heading">
      <div className="cr-overview">
        <div>
          <p className="cr-kicker">Kind words from thoughtful homes</p>
          <h2 id="reviews-heading">What Our<br />Customers Say</h2>
          <span className="cr-badge"><i className="bx bx-leaf" aria-hidden="true" /> Crafio Reviews</span>
        </div>
        <div>
          <div className="cr-score"><strong>4.9</strong><div><span className="cr-stars" aria-hidden="true">★★★★★</span><br />4.9 out of 5 · 100 Verified Reviews</div></div>
          <div className="cr-bars">{[92, 6, 1, 1, 0].map((count, i) => (
            <div className="cr-row" key={i}><span>{5 - i} {i === 4 ? 'Star' : 'Stars'}</span><span className="cr-track"><span style={{ width: count + '%' }} /></span><span><b>{count}%</b> ({count})</span></div>
          ))}</div>
          <Link className="cr-action" to="/shop" title="Choose a product to review"><i className="bx bxs-pencil" aria-hidden="true" /> Write a Review</Link>
          <small>Verified buyer reviews · Certified handmade authenticity</small>
        </div>
      </div>
      <div className="cr-list">{reviews.map(({ name, image, age, quote }) => (
        <article key={name}>
          <div className="cr-person">
            <img src={'/Images/' + image} alt="" />
            <div><h3>{name}</h3><span>✔ Verified purchase · {age}</span></div>
            <span className="cr-stars" role="img" aria-label="5 out of 5 stars">★★★★★</span>
          </div>
          <p>{quote}</p>
        </article>
      ))}</div>
    </section>
  );
}
