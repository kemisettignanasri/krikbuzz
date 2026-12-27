# Krikbuzz Live – System Architecture

## 1. Architecture Overview

Krikbuzz Live follows a client-server architecture with a React frontend, Node.js and Express backend, MongoDB database, WebSocket communication and Gemini AI integration.

The frontend communicates with the backend through REST APIs and WebSocket connections.

The backend processes user requests, manages match operations, performs prediction calculations, handles chat moderation and communicates with MongoDB and the Gemini API.

## 2. High-Level Architecture

```text
                 FAN / ADMIN USER
                        |
                        v
              REACT FRONTEND (Vite)
                        |
             -----------------------
             |                     |
             v                     v
          REST APIs            WebSocket
             |                     |
             ----------- -----------
                        |
                        v
              NODE.JS / EXPRESS
                        |
       -----------------------------------
       |          |          |           |
       v          v          v           v
   AUTH       MATCH       PREDICTION    CHAT
  MODULE      MODULE       MODULE      MODULE
       |          |          |           |
       |          |          |           |
       -----------------------------------
                        |
              ------------------
              |                |
              v                v
        MONGODB ATLAS      GEMINI API
              |                |
              v                v
       USERS, MATCHES,     AI COMMENTARY,
       BALLS, PREDICTIONS  MODERATION AND
       AND CHAT            MATCH Q&A
```

## 3. Frontend Architecture

**Technology:** React.js and Vite.

The frontend provides the user interface for fans and administrators.

Main functional sections:

- Live: Displays the live match scoreboard and commentary.
- Predictions: Allows fans to predict the next over's runs.
- Leaderboard: Displays fan rankings and accumulated points.
- Chat: Allows fans to communicate during a match.
- AI Assistant: Answers match-related questions.
- Account: Provides user account and authentication functionality.

The frontend communicates with backend REST APIs for data operations and uses WebSocket for live match updates.

## 4. Backend Architecture

**Technology:** Node.js and Express.js.

The backend contains routes, controllers or route-level business logic, models, middleware, services and WebSocket handling.

Main backend modules:

### Authentication Module

- Handles signup and login.
- Hashes passwords using bcryptjs.
- Generates JWT tokens.
- Provides protected routes.
- Supports fan and admin roles.

### Match Module

- Manages match information.
- Records ball-by-ball events.
- Calculates match score information.
- Supports match simulation.
- Broadcasts new ball events.

### Prediction Module

- Accepts fan predictions.
- Validates prediction buckets.
- Prevents duplicate predictions for the same over.
- Locks predictions after an over starts.
- Calculates points after an over is completed.
- Generates leaderboard information.

### Chat Module

- Handles fan messages.
- Applies message rate limiting.
- Uses AI moderation before saving messages.
- Rejects inappropriate messages.

### AI Module

- Integrates with Google's Gemini API.
- Generates cricket-related commentary.
- Answers match-related questions.
- Supports AI-based chat moderation.

## 5. Database Architecture

**Database:** MongoDB Atlas  
**ODM:** Mongoose

MongoDB stores the application's persistent data.

Main collections:

### Users

Stores:
- User name.
- Email.
- Hashed password.
- User role.

### Matches

Stores:
- Match information.
- Participating teams.
- Match status.
- Current innings.
- Overs configuration.
- Simulator configuration.

### Balls

Stores:
- Match ID.
- Innings number.
- Sequence number.
- Over number and ball number.
- Runs and extras.
- Wickets.
- Commentary.
- Delivery information.

### Predictions

Stores:
- Match ID.
- User ID.
- Innings.
- Over number.
- Selected prediction bucket.
- Awarded points.

### Chat Messages

Stores match-related user messages and their moderation status.

## 6. Real-Time WebSocket Architecture

The application uses the `ws` library for real-time communication.

**WebSocket endpoint:**

```text
/ws?matchId=demo&since=5
```

### Workflow

1. The frontend establishes a WebSocket connection.
2. The backend identifies the requested match.
3. The backend checks the supplied sequence number.
4. Previously missed ball events with higher sequence numbers are retrieved.
5. Missed events are sent to the connected client in ascending sequence order.
6. When a new ball is recorded, the backend broadcasts the ball event.
7. The frontend updates the scoreboard and commentary.
8. If the connection is interrupted, the frontend reconnects using the last received sequence number.

This provides replay support and helps prevent missed live updates during temporary disconnections.

## 7. Match Simulation Workflow

1. An administrator starts the match simulator.
2. The backend generates a ball delivery.
3. The ball information is stored in MongoDB.
4. The match score and statistics are updated.
5. The new ball event is broadcast through WebSocket.
6. Connected frontend clients receive the update.
7. The simulator continues generating deliveries while enabled and the match remains live.

The simulator uses scheduled asynchronous execution to generate successive deliveries.

## 8. Prediction and Scoring Workflow

1. A fan selects a prediction bucket for the upcoming over.
2. The backend validates the user and match.
3. The backend checks whether the over has already started.
4. The prediction is saved in MongoDB.
5. After the sixth legal delivery, the prediction settlement function is triggered.
6. The backend calculates the total runs scored in that over.
7. The actual result is classified into one of three buckets.
8. Points are awarded to each prediction.

### Scoring Rules

| Prediction result | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Farthest bucket | 0 |

### Prediction Buckets

- 0–5 runs
- 6–10 runs
- 11+ runs

The leaderboard aggregates the points earned by each user and ranks fans based on total points.

## 9. Chat and AI Moderation Workflow

1. An authenticated fan submits a message.
2. The backend applies rate limiting.
3. The message is sent to the AI moderation service.
4. The moderation service evaluates the message.
5. If inappropriate, the backend returns HTTP 422 and does not save the message.
6. If approved, the message is saved in MongoDB.
7. The approved message is broadcast to connected users.

The chat rate limit is five messages per ten seconds per user.

## 10. AI Assistant Workflow

1. The fan submits a match-related question.
2. The frontend sends the question to the backend.
3. The backend validates the request and identifies the match.
4. Match and ball information are retrieved from MongoDB.
5. Current match information is passed to the Gemini API.
6. Gemini generates a relevant response.
7. The backend returns the answer to the frontend.

## 11. Deployment Architecture

The application is deployed using the following services:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| AI Service | Google Gemini API |
| Source Code | GitHub |

### Deployment URLs

- Frontend: https://krikbuzz-green.vercel.app/
- Backend: https://krikbuzz-69nc.onrender.com
- GitHub: https://github.com/kemisettignanasri/krikbuzz

## 12. Security and Validation

The application uses:

- JWT authentication for protected endpoints.
- bcryptjs for password hashing.
- Role-based authorization for administrative operations.
- Request validation.
- Prediction uniqueness restrictions.
- Chat rate limiting.
- AI-based content moderation.
- Environment variables for sensitive configuration.

## 13. Conclusion

Krikbuzz Live combines full-stack web development, database management, real-time communication and artificial intelligence to provide an interactive cricket match experience.

Its modular architecture separates authentication, match management, predictions, chat, AI integration and real-time communication, making the application easier to maintain and extend.

The project demonstrates the integration of React, Node.js, Express, MongoDB, WebSockets and Gemini AI in a real-time web application.