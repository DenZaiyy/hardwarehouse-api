[![CircleCI](https://dl.circleci.com/status-badge/img/circleci/VGbp6eJGiqeE2nbyjZyTf6/SJneyybsELCQSCGKiWBwTs/tree/main.svg?style=svg)](https://dl.circleci.com/status-badge/redirect/circleci/VGbp6eJGiqeE2nbyjZyTf6/SJneyybsELCQSCGKiWBwTs/tree/main)
# HardwareHouse Admin API

A Next.js 15 admin-only application providing API endpoints and management interface for hardware inventory. Designed to serve as the backend for a Symfony frontend application.

## 📋 Project Overview

HardwareHouse Admin API is a comprehensive hardware inventory management system that provides:
- **Admin Dashboard**: Complete inventory management interface for authorized administrators
- **REST API**: Endpoints for external Symfony application integration
- **Authentication**: Clerk-based admin authentication and authorization
- **Database Management**: MongoDB with Prisma ORM for reliable data persistence

This application is **not a public store** - it's an internal management system that serves API data to an external Symfony application.

## 🏗️ System Architecture

```
┌─────────────────────┐    HTTP API     ┌──────────────────────┐
│   Symfony Frontend  │ ◄──────────────► │  HardwareHouse API   │
│   (Public Store)    │    REST Calls   │   (Admin Backend)    │
└─────────────────────┘                 └──────────────────────┘
                                                    │
                                                    ▼
                                         ┌──────────────────────┐
                                         │     MongoDB          │
                                         │   (Database)         │
                                         └──────────────────────┘
```

## 🚀 Tech Stack

### Core Framework
- **Next.js 16.4.6** - React framework with App Router for admin interface and API routes
- **React 19.2.3** - UI library for admin dashboard
- **TypeScript 5** - Type-safe development

### Database & ORM
- **MongoDB** - NoSQL database for inventory data
- **Prisma 6.19** - Database ORM and query builder

### Authentication & Authorization
- **Clerk** - Admin-only authentication system
  - `@clerk/nextjs`: ^7.0.5
  - `@clerk/localizations`: ^3.34.0

### Admin UI Components
- **Tailwind CSS 4** - Utility-first CSS framework
- **Radix UI** - Accessible admin interface components
- **Lucide React 0.545.0** - Consistent iconography
- **TanStack Table 8.21.3** - Advanced data table management

### API & Data Management
- **React Hook Form 7.64.0 + Zod 4.6.7** - Form handling and validation in admin
- **SWR** - Data fetching and caching

## 📁 Project Structure

```
hardwarehouse-api/
├── app/
│   ├── (admin)/                    # Admin dashboard routes (protected)
│   │   ├── admin/
│   │   │   ├── brands/            # Brand management pages
│   │   │   ├── categories/        # Category management pages  
│   │   │   ├── products/          # Product management pages
│   │   │   ├── discounts/         # Discount management system
│   │   │   ├── stocks/            # Stock management pages
│   │   │   ├── purchase-orders/   # Purchase order management
│   │   │   ├── transactions/      # Transaction tracking
│   │   │   └── users/             # User management
│   │   └── (site)/                # Public auth pages
│   ├── api/health/                # Health probe used by the deployment
│   └── api/v1/                    # Versioned REST API endpoints
│       ├── brands/                # Brand API routes
│       ├── categories/            # Category API routes
│       ├── products/              # Product API routes
│       ├── discounts/             # Discount API routes
│       ├── stocks/                # Stock API routes
│       ├── transactions/          # Transaction API routes
│       ├── users/                 # User API routes
│       ├── upload/                # File upload endpoints
│       └── stats/                 # Analytics endpoints
├── components/
│   ├── admin/                     # Admin dashboard components
│   │   ├── discounts/            # Discount management components
│   │   └── ...                   # Other admin components
│   └── ui/                       # Reusable UI components
├── lib/
│   ├── api/                      # API utilities & error handling
│   ├── discounts/                # Discount business logic
│   ├── validators/               # Zod schema validators
│   └── ...                      # Other utilities
├── services/                     # Service layer for API calls
│   ├── discount.service.ts       # Discount service
│   └── ...                      # Other services
├── scripts/                      # Background and one-off data scripts
│   ├── curate-catalogue.mjs     # Keeps the 15 products per category of catalogue-selection.json active
│   └── import-catalogue-images.ts # Official product images of catalogue-images.json (see deploy/README.md)
├── prisma/                      # Database schema and seeds
├── deploy/                      # VPS deployment script, its tests and runbook
├── ecosystem.config.js          # PM2 configuration of the production server (VPS)
└── middleware.ts               # Clerk auth middleware
```

## 🔐 Admin Access Control

### Authentication Flow
1. **Admin Login**: Only authorized users (configured in Clerk) can access the system
2. **Protected Routes**: All admin routes require authentication
3. **API Access**: External API calls from Symfony app (may require API key authentication)

### Authorization model

Clerk sign-ups are **invite-only** and the app has no sign-up page: accounts are created by an
administrator, who sets their `publicMetadata.role` to `employee` or `admin`. The guards never rely
on that alone: a signed-in account without one of these roles is refused everywhere (403).

| Level | Guard | Scope |
|---|---|---|
| Public | none | catalogue reads consumed by the Symfony storefront |
| Staff (`employee` or `admin`) | `requireStaff()` | brands, categories, products and discounts (deletions included), stocks, uploads, analytics |
| Admin (`admin`) | `requireAdmin()` | everything staff can do, plus users, stock movements and purchase orders |
| Storefront (server to server) | `requireShop()` | stock exits of paid orders (`POST /api/v1/stock-exits`) |

The roles live in `lib/auth/roles.ts`. `proxy.ts` applies the same rule to the pages: `/admin`
needs a staff role, and `/admin/users`, `/admin/transactions` and `/admin/purchase-orders` need
`admin`. `__tests__/unit/auth/routeGuards.test.ts` checks every route handler against this matrix,
so a new route fails the tests until its guard is decided.

Writing a stock movement (`POST /api/v1/transactions`) requires the `admin` role, like the
history it feeds — otherwise a direct API call would bypass the UI restriction.

This contract is covered end to end by `cypress/e2e/10-authorization-model.cy.ts`.

### Stock exits of paid orders

The Symfony storefront records the stock exit of each paid order with
`POST /api/v1/stock-exits` (`orderReference` and one line per product). The call is
authenticated by a token shared by both applications, `SHOP_API_TOKEN`, sent as
`Authorization: Bearer` and compared in constant time; without it configured, every call is
refused. The stock and its movements are written in a single transaction, a quantity never goes
below zero (the whole exit is refused with 409 and the storefront alerts an administrator), and
the exit is idempotent: a `StockExits` document with a unique `orderReference` records each order
once, so retries after an outage are safe. The unique index is created by `npm run db:push`.

When an order is refunded, the storefront gives its products back with `POST /api/v1/stock-returns`,
on the same data and with the same token. The API only accepts what left the stock for that order
(the exit movements carry its reference), so a return cannot inflate a stock: anything else is refused
with 422 (`NOTHING_TO_RETURN`) and the storefront alerts an administrator. A 409 remains a passing write conflict,
which the storefront retries. The stock and its entry movements are written in a
single transaction, and a `StockReturns` document with a unique `orderReference` makes the return
idempotent. Its unique index is created by `npm run db:push` as well.

The movement history cannot be deleted through the API: a wrong movement is corrected by an
opposite one.

### Admin Permissions
- Create, read, update, delete brands
- Manage product categories and hierarchies
- Full product catalog management
- Real-time stock level management
- View analytics and reports

## 🌐 API Endpoints for Symfony Integration

### Brands API
```
GET    /api/v1/brands           # List all brands
POST   /api/v1/brands           # Create new brand  
GET    /api/v1/brands/[slug]    # Get brand details
PATCH  /api/v1/brands/[slug]    # Update brand
DELETE /api/v1/brands/[slug]    # Delete brand
GET    /api/v1/brands/[slug]/products  # Get brand products
```

### Categories API
```
GET    /api/v1/categories           # List all categories
POST   /api/v1/categories           # Create new category
GET    /api/v1/categories/[slug]    # Get category details
PATCH  /api/v1/categories/[slug]    # Update category
DELETE /api/v1/categories/[slug]    # Delete category
GET    /api/v1/categories/[slug]/products    # Get category products
GET    /api/v1/categories/[slug]/attributes  # Get category attributes
```

### Products API
```
GET    /api/v1/products         # List all products
POST   /api/v1/products         # Create new product
GET    /api/v1/products/[slug]  # Get product details
PATCH  /api/v1/products/[slug]  # Update product
DELETE /api/v1/products/[slug]  # Delete product
```

### Attribute filters and batch read (PC configurator)

`GET /api/v1/products` and `GET /api/v1/categories/[slug]/products` accept generic attribute filters, keyed by the
stable attribute `code` (`prisma/attribute-codes.js`), never by its label, which the back-office can change:

| Parameter | Keeps the products whose attribute… | Field |
|---|---|---|
| `attr[code]=v1,v2` | value is one of the list | `value` |
| `attrHas[code]=v1,v2` | multi-value list contains every value | `values` |
| `attrMin[code]=n` | number is at least `n` | `numericValue` |
| `attrMax[code]=n` | number is at most `n` | `numericValue` |

A malformed or unknown code answers **400**: a filter ignored in silence would list incompatible products as
compatible. A product without the attribute is never kept.

`GET /api/v1/products?ids=<id1>,<id2>&include=attributes` reads up to 20 products in one call, without pagination,
with their stock and their attributes indexed by code (`{"socket": {"value": "AM5"}, "tdp": {"value": "120", "numericValue": 120}}`).

### Discounts API
```
GET    /api/v1/discounts                    # List all discounts
POST   /api/v1/discounts                    # Create new discount
GET    /api/v1/discounts/[id]              # Get discount details
PATCH  /api/v1/discounts/[id]              # Update discount
DELETE /api/v1/discounts/[id]              # Delete discount
GET    /api/v1/discounts/product/[slug]    # Get product discounts
GET    /api/v1/discounts/category/[slug]   # Get category discounts
```

### Stock Management API
```
GET    /api/v1/stocks         # List all stock levels
POST   /api/v1/stocks         # Create new stock entry
GET    /api/v1/stocks/[id]    # Get stock details
PATCH  /api/v1/stocks/[id]    # Update stock levels
DELETE /api/v1/stocks/[id]    # Remove stock entry
```

### Transactions API
```
GET    /api/v1/transactions                  # List all transactions
POST   /api/v1/transactions                  # Create new transaction
GET    /api/v1/transactions/[id]            # Get transaction details
DELETE /api/v1/transactions/[id]            # Delete transaction
GET    /api/v1/transactions/product/[slug]  # Get product transactions
```

### Users API
```
GET    /api/v1/users                    # List all users
POST   /api/v1/users                    # Create new user
GET    /api/v1/users/[id]              # Get user details
PATCH  /api/v1/users/[id]              # Update user
DELETE /api/v1/users/[id]              # Delete user
GET    /api/v1/users/[id]/orders       # Get user orders
GET    /api/v1/users/[id]/transactions # Get user transactions
```

### Analytics API
```
GET    /api/v1/stats/product       # Product statistics
GET    /api/v1/stats/product/[id]  # Stock history of a product, one level per day (back-office product page)
GET    /api/v1/stats/stock         # Dashboard: stock value, restocking alerts, stock per category, 30-day movements
```

### Upload API
```
POST   /api/v1/upload/brands/[slug]         # Upload brand images
POST   /api/v1/upload/categories/[slug]     # Upload category images
POST   /api/v1/upload/products/[slug]       # Upload product images
GET    /api/v1/upload/products/[slug]/[filename]  # Get product image
```

## ⚙️ Installation & Setup

### Prerequisites
- Node.js 20+
- MongoDB instance
- Clerk account with admin users configured

### 1. Clone and Install
```bash
git clone <repository-url>
cd hardwarehouse-api
npm install
```

### 2. Environment Configuration
```bash
cp .env.example .env.local
```

Configure these variables:
```env
NODE_ENV="development"
DATABASE_URL="mongodb+srv://user:pass@host/dbname"

# Clerk Admin Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

# API Configuration for Symfony integration
NEXT_PUBLIC_API_URL=http://localhost:3000/api
API_KEY=your_secure_api_key_for_symfony
```

### 3. Database Setup
```bash
npm run db:generate    # Generate Prisma client
npm run db:push       # Create database schema
npm run db:seed       # Populate with initial data
```

### 4. Configure Clerk Admin Users
1. Go to your Clerk dashboard
2. Add authorized admin email addresses
3. Configure authentication settings
4. Set up admin role permissions

### 5. Start the Application
```bash
npm run dev
```

- **Admin Dashboard**: [http://localhost:3000](http://localhost:3000)
- **API Base URL**: [http://localhost:3000/api](http://localhost:3000/api)

## 📜 Development Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run lint` | Code quality checks |
| `npm run test` | Run unit tests (Jest) |
| `npm run cypress:open` | Open the Cypress runner |
| `npm run cypress:run` | Run the end-to-end suite headlessly |
| `npm run test:e2e` | Alias of `cypress:run`, for CI |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Update database schema |
| `npm run db:studio` | Open database GUI |
| `npm run db:seed` | Populate test data |
| `npm run db:reset` | Reset database completely |

## 🧪 Testing

### Unit tests

Jest covers the Zod validators under `__tests__/unit/`. They need no database and no
network access:

```bash
npm run test
```

### End-to-end tests

Cypress drives the admin back-office and the `/api/v1` contract. The suite expects the
application to be running, a seeded database, and the two dedicated Clerk test accounts:

```bash
npm run dev          # in one terminal
npm run cypress:run  # in another
```

Credentials live in `cypress.env.json`, which is git-ignored. In CI, provide them as
`CYPRESS_`-prefixed environment variables together with `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
and `CLERK_SECRET_KEY`, which `clerkSetup()` uses to fetch a Clerk Testing Token.

Write endpoints share an in-memory limit of 10 requests per minute per IP (`lib/rate-limit.ts`):
no external service is needed, but a run that sends more than ten writes within a minute gets 429 responses.

See [`cypress/README.md`](cypress/README.md) for the account setup, the sign-in flow
(this Clerk instance requires an `email_code` second factor) and the known limitations.

## 🔄 Background Processing

### Discount Sync
The discounted price is copied onto each product (`discountPrice`, `discountAmount`, `promote`) and recomputed when
a discount is created, changed or deleted. A period that starts or ends needs no action from anyone, so the API
recomputes the affected products by itself:

- **Where it runs**: inside the API process. `instrumentation.ts` starts it when the Next.js server starts
  (Node.js runtime only, never during `next build`), so PM2 restarts it with the API and nothing else runs on the VPS
- **When**: once at startup, which catches up with periods that started or ended while the API was down, then every
  5 minutes, in line with the shop's 300 s cache. A run never overlaps the previous one, and an error is logged
  without stopping the next runs
- **What**: the products shown as promoted, whose discount may have ended, and those covered by an active discount in
  progress, which may have started (`lib/discounts/sync-discounted-prices.ts`). A product already up to date is not
  rewritten
- **What it never does**: switch a discount on or off. `active` belongs to the back-office, and a period only frames
  an active discount: a discount switched off by hand stays off, even during its period
- **Logs**: `pm2 logs next-api` shows `[DISCOUNT SYNC] lancée` at startup, then a line only when prices changed

## 🐳 Production Deployment

### VPS deployment (CircleCI)
Production runs on the OVH VPS, under PM2, behind Nginx. On `main`, CircleCI runs the same checks as on `dev`
(lint, types, tests, audit), builds the app with Node.js 24.13.0 (`output: "standalone"`: the Node server and only
the dependencies it uses), runs `prisma db push`, then sends the archive to the VPS over SSH. The server compiles
and installs nothing:

1. `deploy/receive-release.sh`, the only command the CI key may run, unpacks the release into
   `~/hardwarehouse-api/releases/` and links the shared `.env.local` and uploaded images;
2. it starts the release on a spare port and waits for `GET /api/health`;
3. it switches the `current` symlink, reloads PM2 and checks `/api/health` again;
4. it falls back to the previous release if the new one does not answer, and keeps the last three.

One-time server setup, manual rollback and script tests: **[deploy/README.md](deploy/README.md)**.

### Quick Start with Docker
```bash
# Build and run the application
docker compose up --build
```

The application will be available at **http://localhost:3333**

### Docker Deployment Options

**Option 1: Docker Compose (Recommended)**
```bash
docker compose up --build
```

**Option 2: Manual Docker Build**
```bash
# Build the image
docker build -t hardwarehouse-admin .

# Run the container
docker run -p 3333:3333 hardwarehouse-admin
```

**Option 3: Multi-platform Build (for cloud deployment)**
```bash
# Build for different CPU architecture (e.g., Mac M1 to amd64 cloud)
docker build --platform=linux/amd64 -t hardwarehouse-admin .

# Push to registry
docker push myregistry.com/hardwarehouse-admin
```

### Environment Variables for Production
```env
NODE_ENV="production"
DATABASE_URL="your_production_mongodb_url"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="prod_clerk_key"
CLERK_SECRET_KEY="prod_clerk_secret"
API_KEY="secure_production_api_key"
```

> 📋 **For detailed Docker instructions and cloud deployment guide, see [README.Docker.md](README.Docker.md)**

## 🔗 Symfony Integration Guide

### API Authentication
Include the API key in your Symfony HTTP requests:
```php
// In your Symfony service
$response = $this->httpClient->request('GET', 'http://your-admin-api.com/api/products', [
    'headers' => [
        'Authorization' => 'Bearer ' . $this->apiKey,
        'Content-Type' => 'application/json'
    ]
]);
```

### Sample API Response Format
```json
{
  "success": true,
  "data": [
    {
      "id": "product_id",
      "name": "Product Name",
      "slug": "product-slug",
      "brand": "Brand Name",
      "category": "Category Name", 
      "price": 99.99,
      "discountedPrice": 79.99,
      "stock": 50,
      "sku": "SKU12345",
      "mpn": "MPN67890", 
      "ean13": "1234567890123",
      "promote": true,
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

## 📊 Database Schema

### Core Entities
- **Brands**: Manufacturer information
- **Categories**: Product categorization (hierarchical)
- **Products**: Complete product catalog with SKU/MPN/EAN13
- **Discounts**: Time-based discounts for products/categories
- **Stocks**: Inventory levels and tracking
- **Transactions**: Stock movement history
- **Users**: Customer management
- **Purchase Orders**: Procurement tracking

### Relationships
```
Brands (1) ──────────── (N) Products
Categories (1) ──────── (N) Products  
Products (1) ──────────── (1) Stock
Products (1) ──────────── (N) Discounts
Categories (1) ─────────── (N) Discounts
Products (1) ──────────── (N) Transactions
Users (1) ─────────────── (N) Transactions
```

## 📈 Recent Updates

**Last Updated**: March 2026

### Major Features Added

#### Discount Management System (March 2026)
- **Complete discount infrastructure** with time-based activation/expiration
- **Product & Category discounts** - Apply discounts to individual products or entire categories
- **Automated discount sync** - Background cron job automatically activates/deactivates discounts
- **Real-time price calculation** - Products automatically show discounted prices when applicable
- **Admin interface** - Full CRUD operations with form validation and error handling

#### Enhanced Product Data (March 2026)
- **Product identification codes** - Added SKU, MPN, and EAN13 fields
- **Product promotion flags** - Mark products as promoted for featured display
- **Improved seeding** - Enhanced database seeder with realistic product data

#### Advanced API Features (March 2026)
- **API versioning** - All endpoints now use `/api/v1/` structure
- **Enhanced error handling** - Centralized error handling with proper HTTP status codes
- **File upload system** - Image upload endpoints for brands, categories, and products
- **Analytics endpoints** - Product and stock statistics API
- **User management** - Complete user CRUD with order/transaction tracking

#### Background Processing (March 2026)
- **PM2 ecosystem** - Production-ready process management configuration
- **Automated discount sync** - Cron job runs every minute to sync discount states
- **Logging system** - Proper logging for background processes with rotation

#### Developer Experience Improvements
- **TypeScript strict mode** - Enhanced type safety across the application
- **Zod validation** - Comprehensive input validation for all forms and API endpoints
- **Centralized error handling** - Consistent error responses across all API endpoints
- **Enhanced development scripts** - Improved database management and development workflow

### Breaking Changes
- API endpoints moved from `/api/` to `/api/v1/`
- All PATCH operations now use proper HTTP PATCH instead of PUT
- Enhanced validation requires specific data formats for all inputs

### Bug Fixes & Improvements
- Fixed TypeScript compilation issues in discount form components
- Improved form validation with proper error messages
- Enhanced database seeder with more realistic data
- Fixed redirect timing issues after CRUD operations
- Improved toast notification system

## 🛡️ Security Considerations

- **Admin-Only Access**: No public routes or user registration
- **API Authentication**: Secure API key validation for external calls
- **Data Validation**: Comprehensive input validation using Zod
- **CORS Configuration**: Restricted to authorized domains
- **Environment Variables**: All sensitive data in environment variables

## 🤝 Admin User Management

Admins are managed through Clerk:
1. **Add Admin**: Invite users through Clerk dashboard
2. **Role Assignment**: Configure admin permissions
3. **Access Control**: Middleware handles route protection
4. **Session Management**: Automatic session handling via Clerk

## 📄 License

[MIT License](LICENSE) - Internal use only for HardwareHouse inventory management.

---

**Note**: This application is designed specifically as an admin backend for a Symfony frontend. It does not include public-facing store functionality.