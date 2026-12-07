# LifeLine – Smart Blood Donation & Emergency Blood Management Platform

> **"Every Drop Counts. Every Life Matters."**

LifeLine is a full-stack healthcare web application connecting voluntary blood donors, patients/requesters in urgent need, and authorized blood bank staff through a centralized SQLite-backed platform.

---

## Key Features Implemented

### 1. Public Portal & Project Documentation
- **Modern Landing Page**: Live database metrics (Registered Donors, Emergency Requests, Successful Donations, Blood Banks), How It Works, Why Choose LifeLine, Interactive Blood Group Compatibility Explorer, 90-Day Eligibility Awareness, Sample Testimonials (clearly labeled as demo), and FAQ Accordion.
- **About LifeLine**: Dedicated project overview, problem statement, proposed solution, 7 core objectives, technology stack, and an explicit separation between currently implemented capabilities and proposed future enhancements.

### 2. Three Distinct Authentication Flows
- **Donor / User Login (`#/login`)**: Email/password, show/hide password, Remember Me (`localStorage` vs `sessionStorage`), Forgot Password recovery dialog, and quick-fill demo credentials.
- **Staff / Blood Bank Login (`#/staff-login`)**: Separate portal with backend role verification (`POST /api/staff/login` enforces `role === 'bank'`).
- **Donor Registration (`#/register`)**: Full validation across name, email, phone, password/confirm password, blood group, age (18–65), optional gender, city, optional address, optional last donation date, availability, and optional GPS coordinates. Public registration strictly creates `user` accounts.

### 3. Donor / User Dashboard
- **Dashboard Overview**: Personalized Blood Group ID Card, quick availability toggle, 90-day donation eligibility progress tracker, KPI cards, live SVG charts, nearby emergency requests, nearby blood banks, and recent notifications.
- **Find Blood Donors**: Compatible or exact blood group search, city filter, Haversine GPS distance search (default 25 km / 50 km / all), 90-day eligibility enforcement, and medical disclaimer.
- **Emergency Blood Requests**: Submit requests (`Normal`, `Urgent`, `Critical`) with automatic donor matching & alerts; browse live requests, respond as a donor (`I Can Donate`), view responding donor details, and update/fulfil requests.
- **Blood Banks & My Donations**: Search blood bank stock across 8 blood groups, log donations, and view donation history.
- **Notifications, Profile, Settings & Light/Dark Theme**: Real-time unread badges, filterable inbox, password update, and theme toggle.

### 4. Blood Bank Staff Dashboard
- **Overview & Analytics**: Assigned blood bank summary, low-stock alert banners, blood group-wise bar chart, inventory health donut chart, and CSV report export.
- **Blood Inventory Management**: Interactive table (`Blood Group | Available Units | Stock Status | Last Updated | Action`), quick `+1`/`-1` adjustments, full stock modal (`Set` / `Add` / `Issue` with reason), and full `inventory_history` audit log. Staff can only modify their own assigned blood bank.
- **Emergency Requests & Donor Directory**: Prioritize Critical requests, update fulfilment status, and search eligible donors.

---

## Medical & Informational Matching Disclaimer

> Donor matching and blood compatibility indicators on LifeLine are **informational only** and do not replace clinical blood typing, infectious disease screening, or hospital blood bank crossmatching. Eligibility follows the 90-day whole-blood recovery guideline, subject to medical screening at the donation center.

---

## Implemented vs. Proposed Future Enhancements

- **Operational Today**: SQLite persistence (`better-sqlite3`), JWT + `bcryptjs` authentication, role-based access control, 8-group blood compatibility matching, 90-day eligibility tracking, Haversine distance search, emergency request broadcasting, in-app notifications, staff inventory management & CSV reports.
- **Proposed Future Enhancements (Not Yet Operational)**: AI-powered blood demand prediction, ML donor recommendation, native mobile apps, hospital HMS integration, automated SMS/SMTP notifications, QR donor IDs, and cloud deployment.

---

## Setup & Installation

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**

### Steps
```bash
npm install
npm start
```

Open **http://localhost:3000** in your browser.

---

## Demo Login Credentials

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Donor / User** | `donor@demo.com` | `donor123` | Donor Login (`#/login`) |
| **Blood Bank Staff (Delhi)** | `bank@demo.com` | `bank123` | Staff Login (`#/staff-login`) |
| **Blood Bank Staff (Mumbai)** | `staff.mumbai@lifeline.org` | `staff123` | Staff Login (`#/staff-login`) |

---

## Folder Structure

```text
LifeLine/
├── database/
│   └── db.js                 # SQLite schema initialization & demo seed data
├── middleware/
│   ├── auth.js               # JWT signing, verification & RBAC guards
│   └── errorHandler.js       # Centralized API error handling
├── routes/
│   ├── auth.js               # Register, donor login, staff login, profile, password
│   ├── banks.js              # Blood banks, staff inventory & audit history
│   ├── donors.js             # Compatible donor search & donation history
│   ├── notifications.js      # Notification center & read receipts
│   ├── requests.js           # Emergency request lifecycle & donor responses
│   └── stats.js              # Public platform stats & dashboard analytics
├── services/
│   ├── bloodService.js       # Blood compatibility, 90-day rule & Haversine matching
│   └── notificationService.js# Notification creation & low-stock triggers
├── public/
│   ├── css/                  # variables.css, main.css, dashboard.css
│   ├── js/                   # api.js, ui.js, app.js & pages/
│   └── index.html            # SPA entry shell
├── .env.example
├── package.json
└── server.js
```
