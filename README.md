# E-Commerce Application

A full-stack e-commerce application built with Node.js, Express, and React.

## Project Structure

- **Backend**: Node.js/Express API server
- **Frontend**: React application with Vite

## Features

- User authentication and authorization
- Product catalog and management
- Shopping cart functionality
- Order management
- Admin dashboard
- Cash-on-delivery checkout
- Product reviews

## Getting Started

### Prerequisites

- Node.js 22.12 or higher
- MongoDB
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd Ecommerce
```

2. Install Backend dependencies:
```bash
cd Backend
npm install
```

3. Install Frontend dependencies:
```bash
cd fronted
npm install
```

### Configuration

1. Create a `.env` file in the Backend directory with the following variables:
```
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=5000
```

### Running the Application

1. Start the Backend server:
```bash
cd Backend
npm start
```

2. Start the Frontend development server:
```bash
cd frontedpm 
npm run dev
```

### Add products to MongoDB

Connecting the backend to MongoDB does not automatically create product
documents. To add the sample products once, run:

```bash
cd Backend
npm run seed:products
```

The seed command is safe to repeat and skips insertion when products already
exist. To import all products from `fronted/product.json` instead, use
`npm run import:products`.

### Administrator access

All public signups receive the `user` role, including the first account. Login
uses the role stored in MongoDB; there is no selectable admin role, default admin
password, or public role-change endpoint. Every admin API request reads the
current database role, so changing the frontend or token role cannot grant access.

To authorize an administrator, find that person's existing account in the `users`
collection using MongoDB Compass and change only its `role` field to `admin`.
Set it back to `user` to revoke access. Make this change only through your trusted
database account. Existing database roles are not changed by this code update.

### Validation

Run `npm test` in `Backend`, and `npm run lint` and `npm run build` in `fronted`.
Backend tests use transactional test doubles and do not change the application database.

The optional Atlas integration suite creates and removes a randomly named temporary
`crafio_qa_...` database. It tests signup, login, COD orders, authoritative prices,
stock rollback, concurrent purchases, and reviews. It requires an Atlas database
user allowed to create and drop that separate database. In PowerShell, run:

```powershell
cd Backend
$env:RUN_ATLAS_TESTS = '1'
node --test tests/atlas-checkout.test.js
Remove-Item Env:RUN_ATLAS_TESTS
```

### Deployment configuration

Build `fronted` with `npm run build` and serve `fronted/dist` with an SPA fallback
to `index.html` for client routes. By default the browser requests `/api` and
`/uploads` on the website's origin; route both prefixes to the backend. If the
backend has a separate HTTPS origin, set `VITE_API_BASE` before building; see
`fronted/.env.example`. Never include database credentials or JWT secrets in
frontend environment variables.

Set `MONGO_URI`, `MONGO_DB_NAME`, `JWT_SECRET`, and `PORT` on the backend host.

Admin product creation and editing save the gallery, original price, material, size options,
unavailable sizes, size guide, key features and care instructions alongside the basic listing.
Size options are comma separated in the form; features use one line per feature. Customer
ratings are calculated from reviews. These details are returned by the product API and shown
in the product page and admin preview.

To initialize missing fields on existing products, run `npm run migrate:product-details`
from `Backend` to preview the counts, then `npm run migrate:product-details -- --apply`.
The script uses `MONGO_DB_NAME` (default `orion_crafts`) and only fills absent fields;
it preserves existing product values, prices, stock, reviews and images.
Use MongoDB Atlas or a replica set: checkout uses transactions so orders and
stock updates commit together. The backend waits for MongoDB before listening.
Configure the Atlas network allowlist for the backend host and use HTTPS.
Store `Backend/uploads` on persistent storage so product uploads survive deploys.

The storefront supports cash on delivery only. No online payment gateway or
payment credentials are needed. Placeholder newsletter forms have been removed;
email subscription and delivery require a mailing integration before reintroducing them.

## Technologies Used

### Backend
- Node.js
- Express.js
- MongoDB
- JWT Authentication

### Frontend
- React
- Vite
- Tailwind CSS
- Context API for state management

## License

This project is licensed under the MIT License.
