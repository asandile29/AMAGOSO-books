# AMAGOSO HOLDINGS — Digital Library Platform

> South Africa's premier digital library platform for indigenous African literature. Rooted in Knowledge. Growing Africa's Stories.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + TypeScript |
| Styling | TailwindCSS 3 (custom charcoal/gold theme) |
| Animations | Framer Motion |
| State | Zustand (persisted auth) |
| Routing | React Router v6 |
| Icons | Lucide React |
| HTTP | Axios |
| Backend | ASP.NET Core Web API (.NET 8) |
| Database | In-memory (MongoDB-ready architecture) |
| API Docs | Swagger / OpenAPI |

---

## Project Structure

```
amagoso/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/       # Navbar, Footer, Skeletons
│   │   │   ├── home/         # HeroSection, FeaturedBooks, Stats, etc.
│   │   │   ├── books/        # BookCard
│   │   │   └── dashboard/    # DashboardSidebar, StatCard
│   │   ├── pages/            # All 13 pages
│   │   ├── store/            # Zustand: authStore, booksStore
│   │   ├── services/         # Axios API service layer
│   │   ├── data/             # Seed data (20 books, authors, libraries)
│   │   └── types/            # TypeScript interfaces
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── package.json
│
└── backend/
    ├── Controllers/           # BooksController, AuthController, etc.
    ├── Services/              # Business logic layer
    ├── Repositories/          # Repository pattern (in-memory + interfaces)
    ├── Models/                # C# domain models
    ├── DTOs/                  # Request/Response DTOs
    ├── Data/                  # Seed data
    └── Program.cs             # DI, CORS, Swagger setup
```

---

## Quick Start

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Backend

```bash
cd backend
dotnet restore
dotnet run
# → http://localhost:5000
# → Swagger: http://localhost:5000/swagger
```

---

## Pages

| Route | Page | Access |
|-------|------|--------|
| `/` | Home | Public |
| `/browse` | Browse Books | Public |
| `/books/:id` | Book Details | Public |
| `/languages` | Language Collections | Public |
| `/libraries` | Partner Libraries | Public |
| `/authors` | Author Submissions | Public |
| `/about` | About AMAGOSO | Public |
| `/contact` | Contact | Public |
| `/login` | Login | Public |
| `/register` | Register | Public |
| `/dashboard/reader` | Reader Dashboard | Auth |
| `/dashboard/librarian` | Librarian Dashboard | Librarian/Admin |
| `/dashboard/admin` | Admin Dashboard | Admin only |

---

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | andisomagoso@gmail.com | demo1234 |
| Librarian | nomsa.khoza@durban.gov.za | demo1234 |
| Reader | sipho.ndlovu@student.ukzn.ac.za | demo1234 |

---

## API Endpoints

```
GET    /api/books                    # Paginated book list (+ filters)
GET    /api/books/featured           # Featured books
GET    /api/books/{id}               # Single book
GET    /api/books/search?q=...       # Search
POST   /api/auth/login               # Login
POST   /api/auth/register            # Register
POST   /api/auth/logout              # Logout
GET    /api/libraries                # All partner libraries
GET    /api/authors                  # All authors
POST   /api/authors/submit           # Manuscript submission
GET    /api/users/me                 # Current user profile
```

---

## Design System

```css
/* Primary Colors */
--charcoal: #1a1a1a   /* Primary background */
--gold:     #d4af37   /* Accent / CTA */
--white:    #ffffff

/* Typography */
Font Display: Playfair Display (headings)
Font Body:    Source Serif 4 (body text)
Font Sans:    DM Sans (UI elements)
```

---

## Supported Languages

All 11 official South African languages:

`isiZulu` · `isiXhosa` · `Afrikaans` · `English` · `Sepedi` · `Sesotho` · `Setswana` · `siSwati` · `Tshivenda` · `Xitsonga` · `isiNdebele`

---

## Future Roadmap

- [ ] MongoDB integration (swap `InMemory*` repositories)
- [ ] JWT authentication (replace mock tokens)
- [ ] File uploads (Cloudinary or AWS S3)
- [ ] EPUB/PDF reader integration
- [ ] AI-powered book recommendations
- [ ] Audiobook support
- [ ] OCR for archive digitization
- [ ] Payment gateway (subscription billing)
- [ ] Mobile app (React Native)

---

## Contact

**AMAGOSO HOLDINGS (PTY) LTD**  
Digital Library Division  
Durban, KwaZulu-Natal, South Africa

📧 andisomagoso@gmail.com  
📞 069 982 7386

---

© 2026 AMAGOSO HOLDINGS. All rights reserved.
