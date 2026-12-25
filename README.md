# SMARTLACT AI
4-Class Lactation Stage Predictor from Udder Sonograms (MERN + JWT + Redis/Celery)

## Tech Stack
- **Frontend**: React 18, Tailwind CSS v4, React Router DOM, Axios, React Hot Toast
- **Backend**: Node.js, Express, Multer, Mongoose, JWT, Celery
- **Database**: MongoDB
- **Security**: JWT, HTTP-only Cookies
- **Analytics**: Real-time Prediction Dashboard
- **Infra**: Docker & Docker Compose

## Features
- JWT based HTTP-only secure Cookie Authentication
- 4-Class Mock AI Prediction logic using Celery Background Workers
- Drag-and-Drop Image Uploader integrated with Cloudinary
- Beautiful Tailwind UI matching `#10B981` (emerald) and `#1E40AF` (blue) design palette

## Prerequisites
- Node.js (v18+)
- MongoDB running locally or MongoDB Atlas URL
- Redis Server running
- Cloudinary Account (for image uploads)

## Environment Variables (.env)
Create a `.env` in the `backend/` directory:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/dairysonogram
JWT_SECRET=supersecret12345
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Running Locally

1. **Backend**:
   ```bash
   cd backend
   npm install
   # Ensure MongoDB & Redis are running
   npm run start
   ```

2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`

## Running via Docker Compose

Configure your `.env` variables or export them, then run from the root directory:
```bash
docker-compose up -d --build
```
This will spin up:
- MongoDB (port 27017)
- Redis (port 6379)
- Backend (port 5000)
- Frontend (port 5173 mapping to nginx 80)

Access the app at `http://localhost:5173`.
