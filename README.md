# Krikbuzz Live – Live Cricket Match Centre with AI

## Project Description

Krikbuzz Live is a full-stack web application that provides real-time cricket scores, ball-by-ball commentary and match updates.

It allows cricket fans to predict runs scored in the next over, participate in live match discussions and compete through a points-based leaderboard.

The application also integrates AI-powered cricket commentary, chat moderation and an AI assistant for answering match-related questions.

## Live Application

- **Frontend:** https://krikbuzz-green.vercel.app/
- **Backend:** https://krikbuzz-69nc.onrender.com
- **GitHub Repository:** https://github.com/kemisettignanasri/krikbuzz
- **Health Check:** https://krikbuzz-69nc.onrender.com/api/health

## Features

### 1. User Authentication
- Fan and admin user roles.
- User registration and login.
- Password hashing using bcryptjs.
- JWT-based authentication.
- Protected API routes and role-based access.

### 2. Live Cricket Match Centre
- Live match scoreboard.
- Ball-by-ball updates.
- Runs, wickets, overs and run-rate information.
- Live commentary.
- Match and ball information stored in MongoDB.

### 3. Real-Time Updates
- WebSocket-based communication.
- Automatic delivery of new ball events.
- Reconnection support.
- Replay of missed ball events using sequence numbers.

### 4. Over Predictions
- Fans predict the total runs scored in the next over.
- Three prediction categories:
  - 0–5 runs
  - 6–10 runs
  - 11+ runs
- One prediction per fan per over.
- Predictions are locked once the over starts.
- Points are awarded after the over is completed:
  - Exact prediction: 10 points.
  - Adjacent prediction: 3 points.
  - Farthest prediction: 0 points.

### 5. Leaderboard
- Displays fan rankings.
- Calculates total predictions and points.
- Ranks users based on their accumulated prediction scores.

### 6. Live Fan Chat
- Authenticated fans can participate in match discussions.
- Rate limiting of five messages per ten seconds per user.
- AI-based message moderation.
- Inappropriate messages are rejected with HTTP 422.

### 7. AI Assistant
- Answers questions about the current match.
- Provides match-related information and summaries.
- Uses Google's Gemini API.

### 8. Match Simulator
- Admin-controlled match simulation.
- Automatically generates ball events.
- Updates scores and commentary.
- Supports continuous simulation.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Real-time communication | WebSocket (ws) |
| Authentication | JWT, bcryptjs |
| AI Integration | Google Gemini API |
| API Testing | Postman |
| Deployment | Vercel, Render |
| Version Control | Git, GitHub |

## Project Architecture

The application follows a client-server architecture.

- React provides the frontend interface.
- Express.js handles API requests and backend business logic.
- MongoDB stores users, matches, balls, predictions and chat messages.
- WebSocket provides real-time match updates.
- Gemini API supports AI-powered features.

Refer to [ARCHITECTURE.md](ARCHITECTURE.md) for the detailed architecture and workflow.

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |

### Match APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check backend health |
| GET | `/api/matches` | Retrieve matches |
| GET | `/api/matches/:id/balls?since=:seq` | Retrieve ball events after a sequence number |
| POST | `/api/matches/:id/simulate` | Control match simulation |

### Prediction APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/matches/:id/predictions` | Submit a prediction |
| GET | `/api/matches/:id/leaderboard` | Retrieve match leaderboard |

### Chat and AI APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/matches/:id/chat` | Send a chat message |
| POST | `/api/matches/:id/ask` | Ask the AI assistant a match-related question |

### WebSocket

**Endpoint:**

`wss://krikbuzz-69nc.onrender.com/ws?matchId=demo&since=5`

The WebSocket connection provides real-time ball updates and supports replay of missed events using the `since` sequence parameter.

## Installation and Setup

### Prerequisites

- Node.js
- npm
- MongoDB Atlas account
- Google Gemini API key
- Git

### 1. Clone the repository

```bash
git clone https://github.com/kemisettignanasri/krikbuzz.git
cd krikbuzz
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
FRONTEND_URL=http://localhost:5173
DEMO_MATCH_ID=your_demo_match_object_id
```

Start the backend:

```bash
npm start
```

### 3. Install frontend dependencies

Open another terminal:

```bash
cd frontend
npm install
```

Configure the frontend environment variables in `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

Start the frontend:

```bash
npm run dev
```

Open the local application at:

`http://localhost:5173`

## Testing

The backend APIs were tested using Postman.

Testing covered:
- User signup and login.
- Authenticated and protected routes.
- Match and ball data.
- Live WebSocket events and replay.
- Prediction submission and scoring.
- Leaderboard calculation.
- Chat rate limiting.
- AI chat moderation.
- AI match-related questions.
- Match simulation.

## Deployment

- Frontend deployed using Vercel.
- Backend deployed using Render.
- MongoDB Atlas used for cloud database storage.
- Environment variables configured separately for frontend and backend.

## Author

**Kemisetti Gnana Sri**

This project was developed by me. I understand its architecture, technologies, implementation and working flow, and I can explain the major components and functionality of the application.

## Future Enhancements

- Support for multiple simultaneous matches.
- More detailed player statistics and match analytics.
- Improved AI-generated cricket insights.
- Enhanced fan engagement features.

---

**Krikbuzz Live – Follow Every Ball, Predict Every Over!**