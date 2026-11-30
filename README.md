# Business Fraternity Resume Database

A web application for managing and searching through a collection of member resumes for a business fraternity.

## Features

- **Brothers and Pledges**: Search resumes by name, major, companies, or keywords, split into brothers and pledges
- **Filtering**: Filter resumes by major, company, and graduation year
- **PDF Viewing**: View and download resumes directly in the browser
- **Profiles**: Members upload and manage their own resume; admins can manage anyone's from the People page
- **Authentication**: Basic authentication to protect the admin area

## Tech Stack

- **Frontend**: Next.js with JavaScript and Tailwind CSS
- **Backend**: Node.js with Express
- **Database**: MongoDB (Mongoose + GridFS for PDFs)
- **Auth**: JWT, with pledge, brother and admin roles
- **Deployment**: Vercel (frontend), backend TBD

## Getting Started

**First time on the project?** See **[SETUP.md](./docs/SETUP.md)** for full instructions: env files, API keys, MongoDB, and how to run frontend + backend. Copy `.env.example` to `.env.local` and `backend/.env.example` to `backend/.env`. The local files are gitignored; the examples can be shared.

### Quick start (after env is set up)

1. **Backend:** `cd backend && npm install && npm run dev`
2. **Frontend:** from project root, `npm install && npm run dev`
3. Open [http://localhost:3000](http://localhost:3000)

## Usage

### User Access

- Open Brothers or Pledges to browse the resume book
- Use the search bar to find specific resumes
- Apply filters to narrow down results
- Click "View PDF" to view a resume directly in the browser

### Admin Access

- Admins sign in on the same page as everyone else. An existing admin can make you one on the People page; see [SETUP.md](./docs/SETUP.md) for the first admin.
- Once signed in as an admin, you can manage the roster and anyone's resume from the People page.
